import { metric } from "@vercel/functions";
import { NextResponse } from "next/server";
import { isAuthSessionMissingError } from "@supabase/supabase-js";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { hasTrustedOrigin } from "@/lib/server/origin";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const deletionGracePeriodMs = 30 * 24 * 60 * 60 * 1000;

export async function DELETE(request: Request) {
  const startedAt = performance.now();

  try {
    if (!hasTrustedOrigin(request)) {
      metric("account.deletion.requested", 1, {
        outcome: "rejected_origin",
      });
      return NextResponse.json(
        { error: "PERMINTAAN_TIDAK_VALID" },
        { status: 403, headers: { "Cache-Control": "no-store" } },
      );
    }

    const supabase = await createSupabaseServerClient();
    const {
      data: { user },
      error: userError,
    } = await supabase.auth.getUser();

    if (userError && !isAuthSessionMissingError(userError)) {
      metric("account.deletion.requested", 1, {
        outcome: "auth_error",
      });
      return NextResponse.json(
        { error: "SESI_TIDAK_VALID" },
        { status: 401, headers: { "Cache-Control": "no-store" } },
      );
    }
    if (!user) {
      metric("account.deletion.requested", 1, {
        outcome: "unauthenticated",
      });
      return NextResponse.json(
        { error: "SESI_TIDAK_VALID" },
        { status: 401, headers: { "Cache-Control": "no-store" } },
      );
    }

    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select("dihapus_pada")
      .eq("user_id", user.id)
      .maybeSingle();

    if (profileError) throw profileError;
    if (!profile) {
      return NextResponse.json(
        { error: "PROFIL_TIDAK_DITEMUKAN" },
        { status: 404, headers: { "Cache-Control": "no-store" } },
      );
    }
    if (profile.dihapus_pada) {
      metric("account.deletion.requested", 1, {
        outcome: "already_scheduled",
      });
      return NextResponse.json(
        { error: "PENGHAPUSAN_SUDAH_DIJADWALKAN" },
        { status: 409, headers: { "Cache-Control": "no-store" } },
      );
    }

    const admin = createSupabaseAdminClient();
    const scheduledAt = new Date(Date.now() + deletionGracePeriodMs);
    const { error: updateError } = await supabase
      .from("profiles")
      .update({ dihapus_pada: scheduledAt.toISOString() })
      .eq("user_id", user.id);
    if (updateError) throw updateError;

    const { error: banError } = await admin.auth.admin.updateUserById(user.id, {
      ban_duration: "876000h",
    });

    if (banError) {
      const { error: rollbackError } = await supabase
        .from("profiles")
        .update({ dihapus_pada: null })
        .eq("user_id", user.id);
      if (rollbackError) {
        console.error(
          "Could not roll back account deletion request",
          rollbackError,
        );
      }
      throw banError;
    }

    const { error: signOutError } = await supabase.auth.signOut({
      scope: "global",
    });
    if (signOutError) throw signOutError;

    metric("account.deletion.requested", 1, { outcome: "success" });
    return NextResponse.json(
      { scheduledAt: scheduledAt.toISOString() },
      { status: 202, headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    console.error("Account deletion request failed", error);
    metric("account.deletion.requested", 1, { outcome: "error" });
    return NextResponse.json(
      { error: "PENGHAPUSAN_TIDAK_DAPAT_DIJADWALKAN" },
      { status: 500, headers: { "Cache-Control": "no-store" } },
    );
  } finally {
    metric("account.deletion.duration_ms", performance.now() - startedAt);
  }
}
