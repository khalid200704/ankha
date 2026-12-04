import Link from "next/link";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { isAuthSessionMissingError } from "@supabase/supabase-js";
import { formatRupiah } from "@/lib/format/format-rupiah";

export default function TransaksiPage() {
  return (
    <Suspense
      fallback={
        <main className="mx-auto max-w-3xl p-6">
          <p>Memuat transaksi...</p>
        </main>
      }
    >
      <DaftarTransaksi />
    </Suspense>
  );
}

async function DaftarTransaksi() {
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
    redirect("/masuk");
  }

  const { data: transactions, error } = await supabase
    .from("transactions")
    .select("id, tipe, nominal, kategori_id, tanggal, catatan")
    .eq("owner_id", user.id)
    .order("tanggal", { ascending: false })
    .order("created_at", { ascending: false })
    .limit(100);

  if (error) {
    throw new Error("Daftar transaksi tidak dapat dimuat.");
  }

  const categoryIds = [
    ...new Set(
      transactions
        .map((transaction) => transaction.kategori_id)
        .filter((id): id is string => id !== null),
    ),
  ];
  const { data: categories, error: categoryError } =
    categoryIds.length > 0
      ? await supabase
          .from("categories")
          .select("id, nama")
          .in("id", categoryIds)
      : { data: [], error: null };

  if (categoryError) {
    throw new Error("Kategori transaksi tidak dapat dimuat.");
  }

  const categoryNames = new Map(
    (categories ?? []).map((category) => [category.id, category.nama]),
  );

  return (
    <main className="mx-auto min-h-screen max-w-3xl p-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-[26px] font-bold">Transaksi</h1>
          <p className="mt-1 text-[14px] text-muted-foreground">
            Menampilkan hingga 100 transaksi terbaru.
          </p>
        </div>
        <Link
          href="/catat"
          className="inline-flex min-h-11 items-center justify-center rounded-[9999px] bg-primary px-5 text-[14px] font-semibold text-primary-foreground hover:bg-primary/90"
        >
          Catat transaksi
        </Link>
      </div>

      {transactions.length === 0 ? (
        <section className="mt-6 rounded-[20px] border border-border bg-card p-6">
          <h2 className="text-[18px] font-semibold">Belum ada transaksi</h2>
          <p className="mt-2 text-[14px] text-muted-foreground">
            Catat pemasukan atau pengeluaran pertama Anda.
          </p>
        </section>
      ) : (
        <ul className="mt-6 divide-y divide-border rounded-[20px] border border-border bg-card px-5">
          {transactions.map((transaction) => (
            <li key={transaction.id}>
              <Link
                href={`/transaksi/${transaction.id}`}
                className="flex min-h-16 items-center justify-between gap-4 py-3"
              >
                <span className="min-w-0">
                  <span className="block truncate font-medium">
                    {transaction.catatan ||
                      categoryNames.get(transaction.kategori_id ?? "") ||
                      (transaction.tipe === "keluar"
                        ? "Pengeluaran"
                        : "Pemasukan")}
                  </span>
                  <span className="mt-1 block text-[13px] text-muted-foreground">
                    {transaction.tanggal}
                    {transaction.kategori_id
                      ? ` · ${categoryNames.get(transaction.kategori_id) ?? "Kategori"}`
                      : ""}
                  </span>
                </span>
                <span
                  className={`shrink-0 font-semibold tabular-nums ${
                    transaction.tipe === "keluar"
                      ? "text-red-700"
                      : "text-primary"
                  }`}
                >
                  {transaction.tipe === "keluar" ? "−" : "+"}
                  {formatRupiah(transaction.nominal)}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
      <Link
        href="/"
        className="mt-6 inline-flex min-h-11 items-center text-[14px] font-medium text-muted-foreground hover:underline"
      >
        Kembali ke beranda
      </Link>
    </main>
  );
}
