import { metric } from "@vercel/functions";
import { NextResponse } from "next/server";
import { getAppOrigin, hasTrustedOrigin } from "@/lib/server/origin";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function POST(request: Request) {
  const startedAt = performance.now();
  const appOrigin = getAppOrigin();

  if (!hasTrustedOrigin(request)) {
    metric("auth.signout", 1, { outcome: "rejected_origin" });
    metric("auth.signout.duration_ms", performance.now() - startedAt);
    return NextResponse.json(
      { error: "PERMINTAAN_TIDAK_VALID" },
      { status: 403, headers: { "Cache-Control": "no-store" } },
    );
  }

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.signOut();
  metric("auth.signout", 1, { outcome: error ? "error" : "success" });
  metric("auth.signout.duration_ms", performance.now() - startedAt);

  if (error) {
    return NextResponse.redirect(
      new URL("/masuk?error=signout", appOrigin),
      303,
    );
  }

  return NextResponse.redirect(new URL("/masuk", appOrigin), 303);
}
