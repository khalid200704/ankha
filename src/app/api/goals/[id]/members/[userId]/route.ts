import { metric } from "@vercel/functions";
import { NextResponse } from "next/server";
import { z } from "zod";
import { hasTrustedOrigin } from "@/lib/server/origin";
import { createSupabaseServerClient } from "@/lib/supabase/server";

type RouteContext = { params: Promise<{ id: string; userId: string }> };

export async function DELETE(request: Request, { params }: RouteContext) {
  const startedAt = performance.now();
  const respond = (body: object, status: number) => {
    metric("goals.members_removed", 1, {
      outcome: status === 200 ? "success" : "rejected",
    });
    metric("goals.member_update_duration_ms", performance.now() - startedAt);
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
  const { id, userId } = await params;
  if (
    !z.string().uuid().safeParse(id).success ||
    !z.string().uuid().safeParse(userId).success
  ) {
    return respond({ error: "DATA_TIDAK_VALID" }, 400);
  }
  const { error } = await supabase.rpc("leave_or_remove_goal_member", {
    p_goal_id: id,
    p_user_id: userId,
  });
  if (error) {
    console.error("Goal member update failed", error);
    return respond({ error: "ANGGOTA_BELUM_DIPERBARUI" }, 409);
  }
  return respond({ berhasil: true }, 200);
}
