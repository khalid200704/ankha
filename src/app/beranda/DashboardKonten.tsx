import Link from "next/link";
import { formatRupiah } from "@/lib/format/format-rupiah";
import type { DashboardData, DashboardPeriod } from "@/lib/dashboard/schema";

const PERIODE = [
  { id: "bulan-ini", label: "Bulan ini" },
  { id: "bulan-lalu", label: "Bulan lalu" },
  { id: "tiga-bulan-terakhir", label: "3 bulan terakhir" },
] as const satisfies ReadonlyArray<{ id: DashboardPeriod; label: string }>;

type Props = {
  data: DashboardData;
  period: DashboardPeriod;
};

export function DashboardKonten({ data, period }: Props) {
  const persentaseAnggaran =
    data.anggaran_total > 0
      ? Math.round((data.anggaran_terpakai / data.anggaran_total) * 100)
      : 0;

  return (
    <main className="mx-auto min-h-screen w-full max-w-5xl p-4 pb-10 sm:p-6">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-[26px] font-bold">Beranda</h1>
          <p className="mt-1 text-[14px] text-muted-foreground">
            Ringkasan pemasukan dan pengeluaran Anda.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            href="/catat"
            className="inline-flex min-h-11 items-center justify-center rounded-[9999px] bg-primary px-5 text-[14px] font-semibold text-primary-foreground"
          >
            Catat transaksi
          </Link>
          <Link
            href="/anggaran"
            className="inline-flex min-h-11 items-center justify-center rounded-[9999px] border border-input px-5 text-[14px] font-semibold text-muted-foreground"
          >
            Atur anggaran
          </Link>
        </div>
      </header>

      <nav aria-label="Periode ringkasan" className="mt-5 flex flex-wrap gap-2">
        {PERIODE.map((option) => (
          <Link
            key={option.id}
            href={`/beranda?periode=${option.id}`}
            aria-current={period === option.id ? "page" : undefined}
            className={`inline-flex min-h-10 items-center rounded-full border px-4 text-sm ${
              period === option.id
                ? "border-foreground bg-foreground font-semibold text-primary-foreground"
                : "border-border bg-card text-foreground"
            }`}
          >
            {option.label}
          </Link>
        ))}
      </nav>

      <section
        aria-label="Ringkasan pengeluaran"
        className="mt-5 grid gap-4 sm:grid-cols-2"
      >
        <article className="rounded-[20px] border border-border bg-card p-5 shadow-[0_4px_12px_rgba(0,0,0,0.05)]">
          <h2 className="text-sm font-medium text-muted-foreground">
            Total pengeluaran
          </h2>
          <p className="mt-2 text-2xl font-bold tabular-nums">
            {formatRupiah(data.total_keluar)}
          </p>
          <p className="mt-2 text-sm text-muted-foreground">
            Pemasukan {formatRupiah(data.total_masuk)}
          </p>
        </article>
        <article className="rounded-[20px] border border-border bg-card p-5 shadow-[0_4px_12px_rgba(0,0,0,0.05)]">
          <h2 className="text-sm font-medium text-muted-foreground">
            Penggunaan anggaran bulanan
          </h2>
          {data.anggaran_total > 0 ? (
            <>
              <p className="mt-2 text-xl font-bold tabular-nums">
                {formatRupiah(data.anggaran_terpakai)} dari{" "}
                {formatRupiah(data.anggaran_total)}
              </p>
              <progress
                className="mt-3 h-2 w-full accent-secondary"
                max={100}
                value={Math.min(persentaseAnggaran, 100)}
                aria-label={`Anggaran terpakai ${persentaseAnggaran} persen`}
              />
              <p className="mt-1 text-sm text-muted-foreground">
                {persentaseAnggaran}% terpakai
                {persentaseAnggaran >= 100
                  ? " — melewati batas"
                  : persentaseAnggaran >= 80
                    ? " — mendekati batas"
                    : ""}
              </p>
            </>
          ) : (
            <p className="mt-2 text-sm text-muted-foreground">
              Belum ada anggaran.{" "}
              <Link
                className="font-medium text-muted-foreground underline"
                href="/anggaran"
              >
                Atur batas kategori
              </Link>
              .
            </p>
          )}
        </article>
      </section>

      <section className="mt-6 grid gap-6 lg:grid-cols-2">
        <article className="rounded-[20px] border border-border bg-card p-5">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-lg font-semibold">Kategori terbesar</h2>
            <span className="text-xs text-muted-foreground">Pengeluaran</span>
          </div>
          {data.kategori_teratas.length === 0 ? (
            <p className="mt-4 text-sm text-muted-foreground">
              Belum ada pengeluaran pada periode ini.
            </p>
          ) : (
            <ul className="mt-3 divide-y divide-border">
              {data.kategori_teratas.map((category) => {
                const share =
                  data.total_keluar > 0
                    ? Math.round((category.nominal / data.total_keluar) * 100)
                    : 0;
                return (
                  <li
                    key={`${category.kategori_id ?? "lainnya"}-${category.nama}`}
                    className="py-3"
                  >
                    <div className="flex justify-between gap-4 text-sm">
                      <span className="font-medium">{category.nama}</span>
                      <span className="shrink-0 tabular-nums">
                        {formatRupiah(category.nominal)} · {share}%
                      </span>
                    </div>
                    <progress
                      className="mt-2 h-2 w-full accent-secondary"
                      max={100}
                      value={share}
                      aria-label={`${category.nama}: ${share} persen dari pengeluaran`}
                    />
                  </li>
                );
              })}
            </ul>
          )}
        </article>

        <article className="rounded-[20px] border border-border bg-card p-5">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-lg font-semibold">Transaksi terbaru</h2>
            <Link
              href="/transaksi"
              className="text-sm font-medium text-muted-foreground hover:underline"
            >
              Lihat semua
            </Link>
          </div>
          {data.transaksi_terbaru.length === 0 ? (
            <p className="mt-4 text-sm text-muted-foreground">
              Belum ada transaksi pada periode ini.
            </p>
          ) : (
            <ul className="mt-3 divide-y divide-border">
              {data.transaksi_terbaru.map((transaction) => (
                <li key={transaction.id}>
                  <Link
                    href={`/transaksi/${transaction.id}`}
                    className="flex min-h-16 items-center justify-between gap-3 py-3"
                  >
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-medium">
                        {transaction.catatan ||
                          transaction.kategori_nama ||
                          (transaction.tipe === "keluar"
                            ? "Pengeluaran"
                            : "Pemasukan")}
                      </span>
                      <span className="mt-1 block text-xs text-muted-foreground">
                        {transaction.tanggal}
                      </span>
                    </span>
                    <span
                      className={`shrink-0 text-sm font-semibold tabular-nums ${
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
        </article>
      </section>

      <section className="mt-6 rounded-[20px] border border-border bg-card p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-semibold">Status anggaran kategori</h2>
          <Link
            href="/anggaran"
            className="text-sm font-medium text-muted-foreground hover:underline"
          >
            Kelola anggaran
          </Link>
        </div>
        {data.anggaran.length === 0 ? (
          <p className="mt-3 text-sm text-muted-foreground">
            Atur batas bulanan untuk memantau pengeluaran per kategori.
          </p>
        ) : (
          <ul className="mt-3 grid gap-3 sm:grid-cols-2">
            {data.anggaran.map((budget) => {
              const percentage = Math.round(
                (budget.terpakai / budget.batas_bulanan) * 100,
              );
              const status =
                percentage >= 100
                  ? "Melewati batas"
                  : percentage >= 80
                    ? "Mendekati batas"
                    : "Dalam batas";
              return (
                <li
                  key={budget.kategori_id}
                  className="rounded-xl border border-border p-4"
                >
                  <div className="flex items-start justify-between gap-3">
                    <span className="font-medium">{budget.nama}</span>
                    <span className="text-sm text-muted-foreground">
                      {status}
                    </span>
                  </div>
                  <p className="mt-2 text-sm tabular-nums">
                    {formatRupiah(budget.terpakai)} dari{" "}
                    {formatRupiah(budget.batas_bulanan)}
                  </p>
                  <progress
                    className="mt-2 h-2 w-full accent-secondary"
                    max={100}
                    value={Math.min(percentage, 100)}
                    aria-label={`${budget.nama}: ${percentage} persen anggaran terpakai`}
                  />
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section className="mt-6 rounded-[20px] border border-border bg-card p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-semibold">Iuran segera jatuh tempo</h2>
          <Link
            href="/target"
            className="text-sm font-medium text-muted-foreground hover:underline"
          >
            Lihat target rutin
          </Link>
        </div>
        {data.pengingat_rutin.length === 0 ? (
          <p className="mt-3 text-sm text-muted-foreground">
            Tidak ada iuran yang jatuh tempo dalam 7 hari ke depan.
          </p>
        ) : (
          <ul className="mt-3 grid gap-3 sm:grid-cols-2">
            {data.pengingat_rutin.map((reminder) => (
              <li
                key={reminder.cycle_id}
                className="rounded-xl border border-border p-4"
              >
                <Link
                  href={`/target/${reminder.goal_id}`}
                  className="font-medium text-muted-foreground hover:underline"
                >
                  {reminder.nama}
                </Link>
                <p className="mt-2 text-sm">
                  Jatuh tempo {reminder.jatuh_tempo} · terkumpul{" "}
                  {formatRupiah(reminder.terbayar)} dari{" "}
                  {formatRupiah(reminder.nominal)}
                </p>
                <p className="mt-2 text-sm text-muted-foreground">
                  {reminder.anggota_belum_setor.length > 0
                    ? `Belum setor: ${reminder.anggota_belum_setor.map((member) => member.nama).join(", ")}`
                    : "Semua anggota sudah mencatat setoran."}
                </p>
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  );
}
