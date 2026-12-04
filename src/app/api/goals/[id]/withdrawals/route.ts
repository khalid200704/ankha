import { metric } from "@vercel/functions";
import { NextResponse } from "next/server";
import { z } from "zod";
import { hasTrustedOrigin } from "@/lib/server/origin";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { withdrawalInputSchema } from "@/lib/goals/schema";

type RouteContext = { params: Promise<{ id: string }> };

export async function POST(request: Request, { params }: RouteContext) {
  const startedAt = performance.now();
  const respond = (body: object, status: number) => {
    metric("goals.withdrawals_requested", 1, {
      outcome: status === 201 ? "success" : "rejected",
    });
    metric(
      "goals.withdrawal_request_duration_ms",
      performance.now() - startedAt,
    );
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
    return respond({ error: "TARGET_TIDAK_VALID" }, 400);
  }
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return respond({ error: "DATA_TIDAK_VALID" }, 400);
  }
  const parsed = withdrawalInputSchema.safeParse(body);
  if (!parsed.success) {
    return respond({ error: "DATA_TIDAK_VALID" }, 400);
  }
  const { data: withdrawalId, error } = await supabase.rpc(
    "request_goal_withdrawal",
    {
      p_goal_id: id,
      p_nominal: parsed.data.nominal,
      p_alasan: parsed.data.alasan,
    },
  );
  if (error || !withdrawalId) {
    console.error("Goal withdrawal request failed", error);
    return respond({ error: "PENARIKAN_BELUM_DIAJUKAN" }, 500);
  }
  return respond({ id: withdrawalId }, 201);
}
