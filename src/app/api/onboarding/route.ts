import { metric } from "@vercel/functions";
import { z } from "zod";
import { NextResponse } from "next/server";
import {
  getSafeAuthReturnPath,
  withAuthReturnPath,
} from "@/lib/auth/return-path";
import { getAppOrigin, hasTrustedOrigin } from "@/lib/server/origin";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const skemaNama = z.object({
  displayName: z.string().trim().min(1).max(40),
});

export async function POST(request: Request) {
  const startedAt = performance.now();
  const appOrigin = getAppOrigin();

  if (!hasTrustedOrigin(request)) {
    metric("onboarding.profile_saved", 1, { outcome: "rejected_origin" });
    metric(
      "onboarding.profile_save_duration_ms",
      performance.now() - startedAt,
    );
    return NextResponse.json(
      { error: "PERMINTAAN_TIDAK_VALID" },
      { status: 403, headers: { "Cache-Control": "no-store" } },
    );
  }

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    metric("onboarding.profile_saved", 1, { outcome: "invalid_input" });
    metric(
      "onboarding.profile_save_duration_ms",
      performance.now() - startedAt,
    );
    return NextResponse.redirect(
      new URL("/onboarding?error=input", appOrigin),
      303,
    );
  }

  const next = getSafeAuthReturnPath(
    typeof formData.get("next") === "string"
      ? String(formData.get("next"))
      : null,
  );
  const parsed = skemaNama.safeParse({
    displayName: formData.get("displayName"),
  });

  if (!parsed.success) {
    metric("onboarding.profile_saved", 1, { outcome: "invalid_input" });
    metric(
      "onboarding.profile_save_duration_ms",
      performance.now() - startedAt,
    );
    return NextResponse.redirect(
      new URL(withAuthReturnPath("/onboarding?error=input", next), appOrigin),
      303,
    );
  }

  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError || !user) {
    metric("onboarding.profile_saved", 1, { outcome: "unauthenticated" });
    metric(
      "onboarding.profile_save_duration_ms",
      performance.now() - startedAt,
    );
    return NextResponse.redirect(
      new URL(withAuthReturnPath("/masuk", next), appOrigin),
      303,
    );
  }

  const { error } = await supabase
    .from("profiles")
    .upsert(
      { user_id: user.id, display_name: parsed.data.displayName },
      { onConflict: "user_id" },
    );

  metric("onboarding.profile_saved", 1, {
    outcome: error ? "error" : "success",
  });
  metric("onboarding.profile_save_duration_ms", performance.now() - startedAt);

  if (error) {
    return NextResponse.redirect(
      new URL(withAuthReturnPath("/onboarding?error=save", next), appOrigin),
      303,
    );
  }

  return NextResponse.redirect(
    new URL(next ?? "/onboarding/undangan", appOrigin),
    303,
  );
}
