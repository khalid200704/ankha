import { metric } from "@vercel/functions";
import { NextResponse } from "next/server";
import { z } from "zod";
import { hasTrustedOrigin } from "@/lib/server/origin";
import { createSupabaseServerClient } from "@/lib/supabase/server";

type RouteContext = { params: Promise<{ id: string }> };

export async function POST(request: Request, { params }: RouteContext) {
  const startedAt = performance.now();
  const respond = (body: object, status: number) => {
    metric("goals.deletion_requests", 1, {
      outcome: status === 201 ? "success" : "rejected",
    });
    metric("goals.deletion_request_duration_ms", performance.now() - startedAt);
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
  const { data: requestId, error } = await supabase.rpc(
    "request_goal_deletion",
    { p_goal_id: id },
  );
  if (error || !requestId) {
    console.error("Goal deletion request failed", error);
    return respond({ error: "PENGHAPUSAN_BELUM_DIAJUKAN" }, 409);
  }
  return respond({ id: requestId }, 201);
}
