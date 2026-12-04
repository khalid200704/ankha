import { Suspense } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { isAuthSessionMissingError } from "@supabase/supabase-js";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getDashboardData } from "@/lib/dashboard/data";
import {
  dashboardPeriodSchema,
  type DashboardPeriod,
} from "@/lib/dashboard/schema";
import { DashboardKonten } from "./DashboardKonten";

type PageProps = {
  searchParams: Promise<{ periode?: string | string[] }>;
};

export default function BerandaPage(props: PageProps) {
  return (
    <Suspense
      fallback={
        <main className="mx-auto min-h-screen max-w-5xl p-6">
          <p>Memuat ringkasan...</p>
        </main>
      }
    >
      <Beranda {...props} />
    </Suspense>
  );
}

async function Beranda({ searchParams }: PageProps) {
  await connection();
  const params = await searchParams;
  const parsedPeriod = dashboardPeriodSchema.safeParse(params.periode);
  const period: DashboardPeriod = parsedPeriod.success
    ? parsedPeriod.data
    : "bulan-ini";

  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();
  if (userError && !isAuthSessionMissingError(userError)) {
    throw new Error("Status login tidak dapat dimuat.");
  }
  if (!user) redirect("/masuk");

  const data = await getDashboardData(supabase, period);
  return <DashboardKonten data={data} period={period} />;
}
