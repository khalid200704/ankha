import { metric } from "@vercel/functions";
import { NextResponse } from "next/server";
import { z } from "zod";
import { hasTrustedOrigin } from "@/lib/server/origin";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { goalTargetInputSchema } from "@/lib/goals/schema";

type RouteContext = { params: Promise<{ id: string }> };

export async function PATCH(request: Request, { params }: RouteContext) {
  const startedAt = performance.now();
  const respond = (body: object, status: number) => {
    metric("goals.updated", 1, {
      outcome: status === 200 ? "success" : "rejected",
    });
    metric("goals.update_duration_ms", performance.now() - startedAt);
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
  const parsed = goalTargetInputSchema.safeParse(body);
  if (!parsed.success) {
    return respond({ error: "DATA_TIDAK_VALID" }, 400);
  }
  const { error } = await supabase.rpc("update_goal_target", {
    p_goal_id: id,
    p_nominal_target: parsed.data.nominal_target,
  });
  if (error) {
    console.error("Goal target update failed", error);
    return respond({ error: "TARGET_BELUM_DIUBAH" }, 409);
  }
  return respond({ berhasil: true }, 200);
}
