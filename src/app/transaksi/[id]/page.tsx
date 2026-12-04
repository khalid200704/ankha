import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { connection } from "next/server";
import { isAuthSessionMissingError } from "@supabase/supabase-js";
import { formatRupiah } from "@/lib/format/format-rupiah";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { FormTransaksi } from "@/app/catat/FormTransaksi";
import { AksiTransaksi } from "@/app/catat/AksiTransaksi";

export default function DetailTransaksiPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense
      fallback={
        <main className="mx-auto max-w-lg p-6">
          <p>Memuat detail...</p>
        </main>
      }
    >
      <DetailTransaksi params={params} />
    </Suspense>
  );
}

async function DetailTransaksi({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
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

  const [
    { data: transaction, error },
    { data: categories, error: categoriesError },
  ] = await Promise.all([
    supabase
      .from("transactions")
      .select("id, tipe, nominal, kategori_id, tanggal, catatan")
      .eq("id", id)
      .maybeSingle(),
    supabase.from("categories").select("id, nama").order("nama"),
  ]);

  if (error || categoriesError) {
    throw new Error("Detail transaksi tidak dapat dimuat.");
  }
  if (!transaction) {
    notFound();
  }

  const { data: events, error: eventsError } = await supabase
    .from("events")
    .select("id, nama_event, created_at")
    .eq("transaction_id", transaction.id)
    .order("created_at", { ascending: false });

  if (eventsError) {
    throw new Error("Riwayat transaksi tidak dapat dimuat.");
  }

  return (
    <main className="mx-auto min-h-screen max-w-lg p-6">
      <Link
        href="/transaksi"
        className="text-[14px] font-medium text-muted-foreground hover:underline"
      >
        Kembali ke transaksi
      </Link>
      <section className="mt-4 rounded-[20px] border border-border bg-card p-6 shadow-[0_4px_12px_rgba(0,0,0,0.05)]">
        <h1 className="text-[26px] font-bold">Detail transaksi</h1>
        <p className="mt-2 text-[14px] text-muted-foreground">
          Saat ini: {formatRupiah(transaction.nominal)} · {transaction.tanggal}
        </p>
        <FormTransaksi
          categories={categories ?? []}
          transaction={transaction}
        />
        <section aria-labelledby="riwayat-transaksi" className="mt-8">
          <h2 id="riwayat-transaksi" className="text-[18px] font-semibold">
            Riwayat perubahan
          </h2>
          {events.length === 0 ? (
            <p className="mt-2 text-[14px] text-muted-foreground">
              Belum ada riwayat untuk transaksi ini.
            </p>
          ) : (
            <ol className="mt-3 space-y-3">
              {events.map((event) => (
                <li key={event.id} className="border-l-2 border-border pl-3">
                  <p className="text-[14px]">
                    {event.nama_event === "transaksi.dibuat"
                      ? "Transaksi dibuat"
                      : event.nama_event === "transaksi.diubah"
                        ? "Transaksi diperbarui"
                        : "Transaksi dihapus"}
                  </p>
                  <time
                    dateTime={event.created_at}
                    className="text-[12px] text-muted-foreground"
                  >
                    {new Intl.DateTimeFormat("id-ID", {
                      dateStyle: "medium",
                      timeStyle: "short",
                      timeZone: "Asia/Jakarta",
                    }).format(new Date(event.created_at))}
                  </time>
                </li>
              ))}
            </ol>
          )}
        </section>
        <AksiTransaksi id={transaction.id} />
      </section>
    </main>
  );
}
