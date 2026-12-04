import { createHash, randomBytes } from "node:crypto";
import { metric } from "@vercel/functions";
import { NextResponse } from "next/server";
import { z } from "zod";
import { hasTrustedOrigin } from "@/lib/server/origin";
import { createSupabaseServerClient } from "@/lib/supabase/server";

type RouteContext = { params: Promise<{ id: string }> };

export async function POST(request: Request, { params }: RouteContext) {
  const startedAt = performance.now();
  const respond = (body: object, status: number) => {
    metric("goals.invites_created", 1, {
      outcome: status === 201 ? "success" : "rejected",
    });
    metric("goals.invite_duration_ms", performance.now() - startedAt);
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

  const token = randomBytes(32).toString("hex");
  const tokenHash = createHash("sha256").update(token).digest("hex");
  const { data: invite, error } = await supabase.rpc("create_goal_invite", {
    p_goal_id: id,
    p_token_hash: tokenHash,
  });
  if (error || !invite?.[0]) {
    console.error("Goal invite creation failed", error);
    return respond({ error: "UNDANGAN_BELUM_DIBUAT" }, 500);
  }
  return respond({ token, kedaluwarsa_at: invite[0].kedaluwarsa_at }, 201);
}
