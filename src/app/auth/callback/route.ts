import { metric } from "@vercel/functions";
import { connection, NextResponse } from "next/server";
import {
  getSafeAuthReturnPath,
  withAuthReturnPath,
} from "@/lib/auth/return-path";
import { getAppOrigin } from "@/lib/server/origin";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function GET(request: Request) {
  await connection();
  const startedAt = performance.now();
  const appOrigin = getAppOrigin();
  const callbackUrl = new URL(request.url);
  const code = callbackUrl.searchParams.get("code");
  const next = getSafeAuthReturnPath(callbackUrl.searchParams.get("next"));

  if (!code) {
    metric("auth.google.oauth_callback", 1, { outcome: "missing_code" });
    metric(
      "auth.google.oauth_callback_duration_ms",
      performance.now() - startedAt,
    );
    return NextResponse.redirect(
      new URL("/masuk?error=oauth_callback", appOrigin),
    );
  }

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.exchangeCodeForSession(code);

  if (error) {
    metric("auth.google.oauth_callback", 1, { outcome: "error" });
    metric(
      "auth.google.oauth_callback_duration_ms",
      performance.now() - startedAt,
    );
    return NextResponse.redirect(
      new URL("/masuk?error=oauth_callback", appOrigin),
    );
  }

  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError || !user) {
    metric("auth.google.oauth_callback", 1, {
      outcome: "user_verification_error",
    });
    metric(
      "auth.google.oauth_callback_duration_ms",
      performance.now() - startedAt,
    );
    return NextResponse.redirect(
      new URL("/masuk?error=oauth_callback", appOrigin),
    );
  }

  const { error: profileError } = await supabase
    .from("profiles")
    .upsert(
      { user_id: user.id },
      { onConflict: "user_id", ignoreDuplicates: true },
    );

  if (profileError) {
    metric("auth.google.oauth_callback", 1, { outcome: "profile_error" });
    metric(
      "auth.google.oauth_callback_duration_ms",
      performance.now() - startedAt,
    );
    return NextResponse.redirect(new URL("/masuk?error=profile", appOrigin));
  }

  const { data: profile, error: profileReadError } = await supabase
    .from("profiles")
    .select("display_name")
    .eq("user_id", user.id)
    .maybeSingle();

  if (profileReadError || !profile) {
    metric("auth.google.oauth_callback", 1, {
      outcome: "profile_read_error",
    });
    metric(
      "auth.google.oauth_callback_duration_ms",
      performance.now() - startedAt,
    );
    return NextResponse.redirect(new URL("/masuk?error=profile", appOrigin));
  }

  metric("auth.google.oauth_callback", 1, { outcome: "success" });
  metric(
    "auth.google.oauth_callback_duration_ms",
    performance.now() - startedAt,
  );
  return NextResponse.redirect(
    new URL(
      profile.display_name
        ? (next ?? "/")
        : withAuthReturnPath("/onboarding", next),
      appOrigin,
    ),
  );
}
