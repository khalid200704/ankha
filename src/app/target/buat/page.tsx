import Link from "next/link";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { isAuthSessionMissingError } from "@supabase/supabase-js";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { GoalForm } from "../GoalForm";

export default function BuatTargetPage() {
  return (
    <Suspense
      fallback={
        <main className="mx-auto max-w-lg p-6">
          <p>Memuat formulir...</p>
        </main>
      }
    >
      <FormBuatTarget />
    </Suspense>
  );
}

async function FormBuatTarget() {
  await connection();
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();
  if (error && !isAuthSessionMissingError(error)) {
    throw new Error("Status login tidak dapat dimuat.");
  }
  if (!user) redirect("/masuk");

  return (
    <main className="mx-auto min-h-screen max-w-lg p-4 sm:p-6">
      <section className="rounded-[20px] border border-border bg-card p-5 sm:p-6">
        <Link
          href="/target"
          className="text-sm font-medium text-muted-foreground hover:underline"
        >
          Kembali ke target
        </Link>
        <h1 className="mt-3 text-[26px] font-bold">Buat target</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Progres dihitung dari catatan setoran, bukan saldo uang.
        </p>
        <GoalForm />
      </section>
    </main>
  );
}
