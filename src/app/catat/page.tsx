import { Suspense } from "react";
import { connection } from "next/server";
import { isAuthSessionMissingError } from "@supabase/supabase-js";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { CatatTransaksiTamu } from "./CatatTransaksiTamu";
import { FormTransaksi } from "./FormTransaksi";

export default function CatatPage() {
  return (
    <Suspense
      fallback={
        <main className="mx-auto max-w-lg p-6">
          <p>Memuat formulir...</p>
        </main>
      }
    >
      <FormCatat />
    </Suspense>
  );
}

async function FormCatat() {
  await connection();
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError && !isAuthSessionMissingError(userError)) {
    throw new Error("Status login tidak dapat dimuat.");
  }
  if (!user) {
    return <CatatTransaksiTamu />;
  }

  const { data: categories, error: categoryError } = await supabase
    .from("categories")
    .select("id, nama")
    .order("nama");

  if (categoryError) {
    throw new Error("Kategori transaksi tidak dapat dimuat.");
  }

  return (
    <main className="mx-auto min-h-screen max-w-lg p-6">
      <section className="rounded-[20px] border border-border bg-card p-6 shadow-[0_4px_12px_rgba(0,0,0,0.05)]">
        <h1 className="text-[26px] font-bold">Catat transaksi</h1>
        <p className="mt-2 text-[14px] text-muted-foreground">
          Pemasukan dan pengeluaran Anda tersimpan di akun.
        </p>
        <FormTransaksi categories={categories ?? []} />
      </section>
    </main>
  );
}
