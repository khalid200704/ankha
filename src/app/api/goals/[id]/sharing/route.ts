import { metric } from "@vercel/functions";
import { NextResponse } from "next/server";
import { z } from "zod";
import { hasTrustedOrigin } from "@/lib/server/origin";
import { createSupabaseServerClient } from "@/lib/supabase/server";

type RouteContext = { params: Promise<{ id: string }> };
const shareInputSchema = z.object({
  recipient_id: z.string().uuid(),
});

function respond(body: object, status: number, startedAt: number) {
  metric("goals.private_sharing", 1, {
    outcome: status >= 200 && status < 300 ? "success" : "rejected",
  });
  metric("goals.private_sharing_duration_ms", performance.now() - startedAt);
  return NextResponse.json(body, {
    status,
    headers: { "Cache-Control": "no-store" },
  });
}

async function getAuthorizedUser() {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();
  return { supabase, user, error };
}

export async function POST(request: Request, { params }: RouteContext) {
  const startedAt = performance.now();
  if (!hasTrustedOrigin(request)) {
    return respond({ error: "PERMINTAAN_TIDAK_VALID" }, 403, startedAt);
  }
  const { supabase, user, error: userError } = await getAuthorizedUser();
  if (userError || !user) {
    return respond({ error: "SESI_TIDAK_VALID" }, 401, startedAt);
  }
  const { id } = await params;
  if (!z.string().uuid().safeParse(id).success) {
    return respond({ error: "TARGET_TIDAK_VALID" }, 400, startedAt);
  }
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return respond({ error: "DATA_TIDAK_VALID" }, 400, startedAt);
  }
  const parsed = shareInputSchema.safeParse(body);
  if (!parsed.success) {
    return respond({ error: "DATA_TIDAK_VALID" }, 400, startedAt);
  }
  const { error } = await supabase.rpc("share_private_goal", {
    p_goal_id: id,
    p_recipient_id: parsed.data.recipient_id,
  });
  if (error) {
    console.error("Private goal sharing failed", error);
    return respond({ error: "IZIN_RINGKASAN_BELUM_DISIMPAN" }, 409, startedAt);
  }
  return respond({ berhasil: true }, 200, startedAt);
}

export async function DELETE(request: Request, { params }: RouteContext) {
  const startedAt = performance.now();
  if (!hasTrustedOrigin(request)) {
    return respond({ error: "PERMINTAAN_TIDAK_VALID" }, 403, startedAt);
  }
  const { supabase, user, error: userError } = await getAuthorizedUser();
  if (userError || !user) {
    return respond({ error: "SESI_TIDAK_VALID" }, 401, startedAt);
  }
  const { id } = await params;
  if (!z.string().uuid().safeParse(id).success) {
    return respond({ error: "TARGET_TIDAK_VALID" }, 400, startedAt);
  }
  const { error } = await supabase.rpc("revoke_private_goal_share", {
    p_goal_id: id,
  });
  if (error) {
    console.error("Private goal sharing revocation failed", error);
    return respond({ error: "IZIN_RINGKASAN_BELUM_DICABUT" }, 409, startedAt);
  }
  return respond({ berhasil: true }, 200, startedAt);
}
