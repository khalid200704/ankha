import { metric } from "@vercel/functions";
import { NextResponse } from "next/server";
import { hasTrustedOrigin } from "@/lib/server/origin";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { circleInputSchema } from "@/lib/circles/schema";

export async function POST(request: Request) {
  const startedAt = performance.now();
  const respond = (body: object, status: number) => {
    metric("circles.created", 1, {
      outcome: status === 201 ? "success" : "rejected",
    });
    metric("circles.create_duration_ms", performance.now() - startedAt);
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
  const parsed = circleInputSchema.safeParse(body);
  if (!parsed.success) {
    return respond({ error: "DATA_TIDAK_VALID" }, 400);
  }
  const { data: circleId, error } = await supabase.rpc("create_circle", {
    p_nama: parsed.data.nama,
  });
  if (error || !circleId) {
    console.error("Circle creation failed", error);
    return respond({ error: "SIRKEL_BELUM_DIBUAT" }, 500);
  }
  return respond({ id: circleId }, 201);
}
