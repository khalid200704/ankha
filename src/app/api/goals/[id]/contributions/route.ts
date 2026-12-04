import { metric } from "@vercel/functions";
import { NextResponse } from "next/server";
import { z } from "zod";
import { hasTrustedOrigin } from "@/lib/server/origin";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { contributionInputSchema } from "@/lib/goals/schema";

type RouteContext = { params: Promise<{ id: string }> };

export async function POST(request: Request, { params }: RouteContext) {
  const startedAt = performance.now();
  const respond = (body: object, status: number) => {
    metric("goals.contributions", 1, {
      outcome: status === 201 ? "success" : "rejected",
    });
    metric("goals.contribution_duration_ms", performance.now() - startedAt);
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
  const parsed = contributionInputSchema.safeParse(body);
  if (!parsed.success) {
    return respond({ error: "DATA_TIDAK_VALID" }, 400);
  }

  const { data: contributionId, error } = await supabase.rpc(
    "add_goal_contribution",
    {
      p_goal_id: id,
      p_nominal: parsed.data.nominal,
      p_catatan: parsed.data.catatan ?? null,
      p_cycle_id: parsed.data.cycle_id ?? null,
    },
  );
  if (error || !contributionId) {
    console.error("Goal contribution failed", error);
    return respond({ error: "SETORAN_BELUM_TERSIMPAN" }, 500);
  }
  return respond({ id: contributionId }, 201);
}
