import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database";
import {
  dashboardDataSchema,
  type DashboardPeriod,
} from "@/lib/dashboard/schema";

type DashboardDateRange = {
  startDate: string;
  endDate: string;
  budgetStart: string;
  budgetEnd: string;
};

function getJakartaYearMonth(date: Date) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
  }).formatToParts(date);
  const year = Number(parts.find((part) => part.type === "year")?.value);
  const month = Number(parts.find((part) => part.type === "month")?.value);
  return { year, month };
}

function monthStart(year: number, month: number) {
  return new Date(Date.UTC(year, month - 1, 1)).toISOString().slice(0, 10);
}

function getDashboardDateRange(
  period: DashboardPeriod,
  now: Date,
): DashboardDateRange {
  const { year, month } = getJakartaYearMonth(now);
  const budgetMonth = period === "bulan-lalu" ? month - 1 : month;
  const budgetDate = new Date(Date.UTC(year, budgetMonth - 1, 1));
  const budgetStart = monthStart(
    budgetDate.getUTCFullYear(),
    budgetDate.getUTCMonth() + 1,
  );
  const budgetEnd = monthStart(
    budgetDate.getUTCFullYear(),
    budgetDate.getUTCMonth() + 2,
  );
  const rangeStartMonth =
    period === "bulan-lalu"
      ? month - 1
      : period === "tiga-bulan-terakhir"
        ? month - 2
        : month;
  const rangeStartDate = new Date(Date.UTC(year, rangeStartMonth - 1, 1));
  const rangeEndMonth = period === "bulan-lalu" ? month : month + 1;

  return {
    startDate: monthStart(
      rangeStartDate.getUTCFullYear(),
      rangeStartDate.getUTCMonth() + 1,
    ),
    endDate: monthStart(year, rangeEndMonth),
    budgetStart,
    budgetEnd,
  };
}

export async function getDashboardData(
  supabase: SupabaseClient<Database>,
  period: DashboardPeriod,
  now = new Date(),
) {
  const range = getDashboardDateRange(period, now);
  const [dashboardResult, remindersResult] = await Promise.all([
    supabase.rpc("get_dashboard_data", {
      p_start_date: range.startDate,
      p_end_date: range.endDate,
      p_budget_start: range.budgetStart,
      p_budget_end: range.budgetEnd,
    }),
    supabase.rpc("get_routine_reminders"),
  ]);

  if (dashboardResult.error || remindersResult.error) {
    throw new Error("Ringkasan beranda tidak dapat dimuat.", {
      cause: dashboardResult.error ?? remindersResult.error,
    });
  }
  if (
    !dashboardResult.data ||
    typeof dashboardResult.data !== "object" ||
    Array.isArray(dashboardResult.data)
  ) {
    throw new Error("Data ringkasan beranda tidak valid.");
  }

  const parsed = dashboardDataSchema.safeParse({
    ...dashboardResult.data,
    pengingat_rutin: remindersResult.data,
  });
  if (!parsed.success) {
    throw new Error("Data ringkasan beranda tidak valid.");
  }

  return parsed.data;
}
