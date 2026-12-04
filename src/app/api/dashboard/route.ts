import { metric } from "@vercel/functions";
import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { dashboardPeriodSchema } from "@/lib/dashboard/schema";
import { getDashboardData } from "@/lib/dashboard/data";

export async function GET(request: Request) {
  const startedAt = performance.now();
  const period = dashboardPeriodSchema.safeParse(
    new URL(request.url).searchParams.get("periode") ?? "bulan-ini",
  );
  if (!period.success) {
    metric("dashboard.requests", 1, { outcome: "invalid_period" });
    metric("dashboard.duration_ms", performance.now() - startedAt);
    return NextResponse.json(
      { error: "PERIODE_TIDAK_VALID" },
      { status: 400, headers: { "Cache-Control": "no-store" } },
    );
  }

  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();
  if (userError || !user) {
    metric("dashboard.requests", 1, { outcome: "unauthenticated" });
    metric("dashboard.duration_ms", performance.now() - startedAt);
    return NextResponse.json(
      { error: "SESI_TIDAK_VALID" },
      { status: 401, headers: { "Cache-Control": "no-store" } },
    );
  }

  try {
    const data = await getDashboardData(supabase, period.data);
    metric("dashboard.requests", 1, { outcome: "success" });
    metric("dashboard.duration_ms", performance.now() - startedAt);
    return NextResponse.json(data, {
      headers: { "Cache-Control": "no-store" },
    });
  } catch (error) {
    console.error("Dashboard data query failed", error);
    metric("dashboard.requests", 1, { outcome: "query_error" });
    metric("dashboard.duration_ms", performance.now() - startedAt);
    return NextResponse.json(
      { error: "BERANDA_TIDAK_DAPAT_DIMUAT" },
      { status: 500, headers: { "Cache-Control": "no-store" } },
    );
  }
}
