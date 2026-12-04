import { createHash } from "node:crypto";
import { metric } from "@vercel/functions";
import { NextResponse } from "next/server";
import { hasTrustedOrigin } from "@/lib/server/origin";
import { createSupabaseServerClient } from "@/lib/supabase/server";

type RouteContext = { params: Promise<{ token: string }> };

export async function POST(request: Request, { params }: RouteContext) {
  const startedAt = performance.now();
  const respond = (body: object, status: number) => {
    metric("goals.invites_accepted", 1, {
      outcome: status === 200 ? "success" : "rejected",
    });
    metric("goals.invite_accept_duration_ms", performance.now() - startedAt);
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
  const { token } = await params;
  if (!/^[0-9a-f]{64}$/.test(token)) {
    return respond({ error: "UNDANGAN_TIDAK_VALID" }, 400);
  }

  const tokenHash = createHash("sha256").update(token).digest("hex");
  const { data: acceptedInvites, error } = await supabase.rpc("accept_invite", {
    p_token_hash: tokenHash,
  });
  const acceptedInvite = acceptedInvites?.[0];
  if (error || !acceptedInvite) {
    console.error("Invitation acceptance failed", error);
    return respond({ error: "UNDANGAN_TIDAK_DAPAT_DITERIMA" }, 409);
  }
  return acceptedInvite.invite_type === "goal"
    ? respond({ type: "goal", goal_id: acceptedInvite.target_id }, 200)
    : respond({ type: "circle", circle_id: acceptedInvite.target_id }, 200);
}
