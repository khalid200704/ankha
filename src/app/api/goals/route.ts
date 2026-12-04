import { metric } from "@vercel/functions";
import { NextResponse } from "next/server";
import { hasTrustedOrigin } from "@/lib/server/origin";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { goalInputSchema } from "@/lib/goals/schema";

export async function POST(request: Request) {
  const startedAt = performance.now();
  const respond = (body: object, status: number) => {
    metric("goals.created", 1, {
      outcome: status === 201 ? "success" : "rejected",
    });
    metric("goals.create_duration_ms", performance.now() - startedAt);
    return NextResponse.json(body, {
      status,
      headers: { "Cache-Control": "no-store" },
    });
  };

  if (!hasTrustedOrigin(request)) {
    return respond({ error: "PERMINTAAN_TIDAK_VALID" }, 403);
  }
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();
  if (userError || !user) {
    return respond({ error: "SESI_TIDAK_VALID" }, 401);
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return respond({ error: "DATA_TIDAK_VALID" }, 400);
  }
  const parsed = goalInputSchema.safeParse(body);
  if (!parsed.success) {
    return respond({ error: "DATA_TIDAK_VALID" }, 400);
  }

  const { data: id, error } = await supabase.rpc("create_goal", {
    p_nama: parsed.data.nama,
    p_nominal_target: parsed.data.nominal_target,
    p_tanggal_target: parsed.data.tanggal_target,
    p_jenis: parsed.data.jenis,
    p_nominal_siklus: parsed.data.nominal_siklus,
    p_hari_jatuh_tempo: parsed.data.hari_jatuh_tempo,
  });
  if (error || !id) {
    console.error("Goal creation failed", error);
    return respond({ error: "TARGET_BELUM_TERSIMPAN" }, 500);
  }

  return respond({ id }, 201);
}
