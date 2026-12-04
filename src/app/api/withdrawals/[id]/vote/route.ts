import { metric } from "@vercel/functions";
import { NextResponse } from "next/server";
import { z } from "zod";
import { hasTrustedOrigin } from "@/lib/server/origin";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { voteInputSchema } from "@/lib/goals/schema";

type RouteContext = { params: Promise<{ id: string }> };

export async function POST(request: Request, { params }: RouteContext) {
  const startedAt = performance.now();
  const respond = (body: object, status: number) => {
    metric("goals.withdrawal_votes", 1, {
      outcome: status === 200 ? "success" : "rejected",
    });
    metric("goals.withdrawal_vote_duration_ms", performance.now() - startedAt);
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
  const { id } = await params;
  if (!z.string().uuid().safeParse(id).success) {
    return respond({ error: "PERMINTAAN_TIDAK_VALID" }, 400);
  }
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return respond({ error: "DATA_TIDAK_VALID" }, 400);
  }
  const parsed = voteInputSchema.safeParse(body);
  if (!parsed.success) {
    return respond({ error: "DATA_TIDAK_VALID" }, 400);
  }
  const { data: status, error } = await supabase.rpc("vote_goal_withdrawal", {
    p_withdrawal_id: id,
    p_suara: parsed.data.suara,
  });
  if (error || !status) {
    console.error("Goal withdrawal vote failed", error);
    return respond({ error: "SUARA_BELUM_TERSIMPAN" }, 409);
  }
  return respond({ status }, 200);
}
