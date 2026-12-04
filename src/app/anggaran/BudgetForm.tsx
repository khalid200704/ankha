"use client";

import { useState } from "react";
import { formatRupiah, parseRupiah } from "@/lib/format/format-rupiah";

type Props = {
  kategoriId: string;
  nama: string;
  batasAwal: number | null;
  terpakai: number;
};

type Status =
  | { tahap: "idle" }
  | { tahap: "menyimpan" }
  | { tahap: "berhasil"; pesan: string }
  | { tahap: "galat"; pesan: string };

export function BudgetForm({ kategoriId, nama, batasAwal, terpakai }: Props) {
  const [batas, setBatas] = useState(
    batasAwal === null ? "" : String(batasAwal),
  );
  const [status, setStatus] = useState<Status>({ tahap: "idle" });
  const percentage =
    batasAwal && batasAwal > 0 ? Math.round((terpakai / batasAwal) * 100) : 0;
  const statusAnggaran =
    percentage >= 100
      ? "Melewati batas"
      : percentage >= 80
        ? "Mendekati batas"
        : "Dalam batas";

  async function simpan(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const nominal = batas.trim() === "" ? null : parseRupiah(batas);
    if (batas.trim() !== "" && (!nominal || nominal <= 0)) {
      setStatus({ tahap: "galat", pesan: "Masukkan batas rupiah yang valid." });
      return;
    }

    setStatus({ tahap: "menyimpan" });
    try {
      const response = await fetch(`/api/budgets/${kategoriId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ batas_bulanan: nominal }),
      });
      if (!response.ok) {
        setStatus({
          tahap: "galat",
          pesan:
            response.status === 401
              ? "Sesi berakhir. Masuk kembali untuk menyimpan anggaran."
              : "Anggaran belum tersimpan. Periksa koneksi lalu coba lagi.",
        });
        return;
      }
      setStatus({
        tahap: "berhasil",
        pesan: nominal === null ? "Anggaran dihapus." : "Anggaran tersimpan.",
      });
    } catch {
      setStatus({
        tahap: "galat",
        pesan: "Koneksi terputus. Isian tetap ada, silakan coba lagi.",
      });
    }
  }

  return (
    <form
      onSubmit={simpan}
      className="rounded-[20px] border border-border bg-card p-5"
    >
      <label
        htmlFor={`budget-${kategoriId}`}
        className="block text-base font-semibold"
      >
        {nama}
      </label>
      <p className="mt-1 text-sm text-muted-foreground">
        Terpakai bulan ini: {formatRupiah(terpakai)}
        {batasAwal ? ` · ${statusAnggaran}` : ""}
      </p>
      <div className="mt-4 flex flex-wrap items-end gap-3">
        <div className="min-w-40 flex-1">
          <span className="mb-1 block text-sm font-medium">
            Batas per bulan
          </span>
          <input
            id={`budget-${kategoriId}`}
            type="text"
            inputMode="numeric"
            autoComplete="off"
            value={batas}
            onChange={(event) => {
              setBatas(event.target.value.replace(/[^\d]/g, ""));
              setStatus({ tahap: "idle" });
            }}
            placeholder="Misal: 1.000.000"
            className="min-h-12 w-full rounded-xl border border-input bg-card px-3 text-base"
          />
        </div>
        <button
          type="submit"
          disabled={status.tahap === "menyimpan"}
          className="inline-flex min-h-11 items-center justify-center rounded-full bg-primary px-5 text-sm font-semibold text-primary-foreground disabled:opacity-50"
        >
          {status.tahap === "menyimpan" ? "Menyimpan..." : "Simpan"}
        </button>
      </div>
      {status.tahap === "galat" ? (
        <p role="alert" className="mt-3 text-sm text-destructive">
          {status.pesan}
        </p>
      ) : null}
      {status.tahap === "berhasil" ? (
        <p role="status" className="mt-3 text-sm text-primary">
          {status.pesan}
        </p>
      ) : null}
      {batasAwal !== null ? (
        <button
          type="button"
          onClick={() => {
            setBatas("");
            setStatus({ tahap: "idle" });
          }}
          className="mt-3 min-h-10 text-sm text-muted-foreground underline"
        >
          Kosongkan batas
        </button>
      ) : null}
    </form>
  );
}
