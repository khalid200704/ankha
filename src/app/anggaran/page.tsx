import Link from "next/link";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { isAuthSessionMissingError } from "@supabase/supabase-js";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getDashboardData } from "@/lib/dashboard/data";
import { BudgetForm } from "./BudgetForm";

export default function AnggaranPage() {
  return (
    <Suspense
      fallback={
        <main className="mx-auto max-w-3xl p-6">
          <p>Memuat anggaran...</p>
        </main>
      }
    >
      <DaftarAnggaran />
    </Suspense>
  );
}

async function DaftarAnggaran() {
  await connection();
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();
  if (userError && !isAuthSessionMissingError(userError)) {
    throw new Error("Status login tidak dapat dimuat.");
  }
  if (!user) redirect("/masuk");

  const [categoryResult, budgetResult, dashboard] = await Promise.all([
    supabase.from("categories").select("id, nama").order("nama"),
    supabase
      .from("budgets")
      .select("kategori_id, batas_bulanan")
      .eq("owner_id", user.id),
    getDashboardData(supabase, "bulan-ini"),
  ]);
  if (categoryResult.error) {
    throw new Error("Kategori anggaran tidak dapat dimuat.");
  }
  if (budgetResult.error) {
    throw new Error("Daftar anggaran tidak dapat dimuat.");
  }

  const budgets = new Map(
    budgetResult.data.map((budget) => [
      budget.kategori_id,
      budget.batas_bulanan,
    ]),
  );
  const spending = new Map(
    dashboard.anggaran.map((budget) => [budget.kategori_id, budget.terpakai]),
  );

  return (
    <main className="mx-auto min-h-screen w-full max-w-3xl p-4 pb-10 sm:p-6">
      <header>
        <Link
          href="/beranda"
          className="text-sm font-medium text-muted-foreground hover:underline"
        >
          Kembali ke beranda
        </Link>
        <h1 className="mt-3 text-[26px] font-bold">Anggaran bulanan</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Tetapkan batas pengeluaran per kategori. Peringatan muncul saat
          mencapai 80% atau melewati batas.
        </p>
      </header>
      <section aria-label="Anggaran kategori" className="mt-5 grid gap-4">
        {categoryResult.data.map((category) => (
          <BudgetForm
            key={category.id}
            kategoriId={category.id}
            nama={category.nama}
            batasAwal={budgets.get(category.id) ?? null}
            terpakai={spending.get(category.id) ?? 0}
          />
        ))}
      </section>
    </main>
  );
}
