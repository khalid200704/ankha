import { metric } from "@vercel/functions";
import { NextResponse } from "next/server";
import { hasTrustedOrigin } from "@/lib/server/origin";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { splitInputSchema } from "@/lib/circles/schema";

export async function POST(request: Request) {
  const startedAt = performance.now();
  const respond = (body: object, status: number) => {
    metric("splits.created", 1, {
      outcome: status === 201 ? "success" : "rejected",
    });
    metric("splits.create_duration_ms", performance.now() - startedAt);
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
  const parsed = splitInputSchema.safeParse(body);
  if (!parsed.success) {
    return respond({ error: "DATA_TIDAK_VALID" }, 400);
  }
  const { data: splitId, error } = await supabase.rpc("create_split", {
    p_circle_id: parsed.data.circle_id,
    p_transaction_id: parsed.data.transaction_id,
    p_judul: parsed.data.judul,
    p_shares: parsed.data.shares,
  });
  if (error || !splitId) {
    console.error("Split creation failed", error);
    return respond({ error: "SPLIT_BELUM_DIBUAT" }, 409);
  }
  return respond({ id: splitId }, 201);
}
