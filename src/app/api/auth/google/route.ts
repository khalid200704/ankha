import { metric } from "@vercel/functions";
import { NextResponse } from "next/server";
import { getAppOrigin, hasTrustedOrigin } from "@/lib/server/origin";
import { getSafeAuthReturnPath } from "@/lib/auth/return-path";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function POST(request: Request) {
  const startedAt = performance.now();
  const appOrigin = getAppOrigin();

  if (!hasTrustedOrigin(request)) {
    metric("auth.google.oauth_start", 1, { outcome: "rejected_origin" });
    metric(
      "auth.google.oauth_start_duration_ms",
      performance.now() - startedAt,
    );
    return NextResponse.json(
      { error: "PERMINTAAN_TIDAK_VALID" },
      { status: 403, headers: { "Cache-Control": "no-store" } },
    );
  }

  const supabase = await createSupabaseServerClient();
  const next = getSafeAuthReturnPath(
    new URL(request.url).searchParams.get("next"),
  );
  const callbackUrl = new URL("/auth/callback", appOrigin);
  if (next) callbackUrl.searchParams.set("next", next);
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: {
      redirectTo: callbackUrl.toString(),
    },
  });

  metric("auth.google.oauth_start", 1, {
    outcome: error || !data.url ? "error" : "success",
  });
  metric("auth.google.oauth_start_duration_ms", performance.now() - startedAt);

  if (error || !data.url) {
    return NextResponse.redirect(
      new URL("/masuk?error=oauth_start", appOrigin),
      303,
    );
  }

  return NextResponse.redirect(data.url, 303);
}
