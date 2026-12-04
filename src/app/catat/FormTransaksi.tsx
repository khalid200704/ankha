"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { formatRupiah, parseRupiah } from "@/lib/format/format-rupiah";
import type { Tables } from "@/types/database";

type Category = Pick<Tables<"categories">, "id" | "nama">;
type Transaction = Pick<
  Tables<"transactions">,
  "id" | "tipe" | "nominal" | "kategori_id" | "tanggal" | "catatan"
>;

function tanggalHariIni(): string {
  const date = new Date();
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function formatInputNominal(value: string): string {
  const nominal = parseRupiah(value);
  return nominal === null ? "" : formatRupiah(nominal);
}

export function FormTransaksi({
  categories: initialCategories,
  transaction,
}: {
  categories: Category[];
  transaction?: Transaction;
}) {
  const router = useRouter();
  const [categories, setCategories] = useState(initialCategories);
  const [tipe, setTipe] = useState(transaction?.tipe ?? "keluar");
  const [nominalInput, setNominalInput] = useState(
    transaction ? formatRupiah(transaction.nominal) : "",
  );
  const [kategoriId, setKategoriId] = useState(transaction?.kategori_id ?? "");
  const [tanggal, setTanggal] = useState(transaction?.tanggal ?? "");
  const [catatan, setCatatan] = useState(transaction?.catatan ?? "");
  const [pesan, setPesan] = useState("");
  const [galat, setGalat] = useState("");
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (transaction) return;

    const frame = window.requestAnimationFrame(() => {
      setTanggal(tanggalHariIni());
    });

    return () => window.cancelAnimationFrame(frame);
  }, [transaction]);

  async function simpan(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setGalat("");
    setPesan("");

    const nominal = parseRupiah(nominalInput);
    if (nominal === null || nominal <= 0) {
      setGalat("Masukkan nominal rupiah yang lebih besar dari nol.");
      return;
    }

    setIsSaving(true);
    try {
      const response = await fetch(
        transaction
          ? `/api/transactions/${transaction.id}`
          : "/api/transactions",
        {
          method: transaction ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            tipe,
            nominal,
            kategori_id: kategoriId || null,
            tanggal,
            catatan: catatan.trim(),
          }),
        },
      );

      if (!response.ok) {
        setGalat(
          response.status === 401
            ? "Sesi berakhir. Masuk kembali untuk menyimpan."
            : "Transaksi belum tersimpan. Periksa isian dan coba lagi.",
        );
        return;
      }

      router.push(transaction ? `/transaksi/${transaction.id}` : "/transaksi");
      router.refresh();
    } catch {
      setGalat("Koneksi gagal. Isian Anda masih tersedia, coba lagi.");
    } finally {
      setIsSaving(false);
    }
  }

  async function tambahKategori() {
    const nama = window.prompt("Nama kategori baru");
    if (nama === null) return;

    setGalat("");
    try {
      const response = await fetch("/api/categories", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ nama }),
      });

      if (response.status === 409) {
        setGalat("Nama kategori ini sudah ada.");
        return;
      }
      if (!response.ok) {
        setGalat("Kategori belum tersimpan. Silakan coba lagi.");
        return;
      }

      const category = (await response.json()) as Category;
      setCategories((current) =>
        [...current, category].sort((a, b) => a.nama.localeCompare(b.nama)),
      );
      setKategoriId(category.id);
      setPesan("Kategori ditambahkan.");
    } catch {
      setGalat("Koneksi gagal. Kategori belum tersimpan.");
    }
  }

  return (
    <form onSubmit={simpan} className="mt-6 space-y-4">
      <div>
        <label htmlFor="tipe" className="mb-2 block text-[14px] font-medium">
          Jenis transaksi
        </label>
        <select
          id="tipe"
          value={tipe}
          onChange={(event) => setTipe(event.target.value)}
          className="min-h-11 w-full rounded-[12px] border border-input bg-card px-4 text-[16px] focus-visible:outline-2 focus-visible:outline-ring"
        >
          <option value="keluar">Pengeluaran</option>
          <option value="masuk">Pemasukan</option>
        </select>
      </div>
      <div>
        <label htmlFor="nominal" className="mb-2 block text-[14px] font-medium">
          Nominal
        </label>
        <input
          id="nominal"
          type="text"
          inputMode="numeric"
          autoComplete="off"
          required
          value={nominalInput}
          onChange={(event) =>
            setNominalInput(formatInputNominal(event.target.value))
          }
          className="min-h-11 w-full rounded-[12px] border border-input bg-card px-4 text-[16px] tabular-nums focus-visible:outline-2 focus-visible:outline-ring"
          aria-describedby="nominal-bantuan"
        />
        <p
          id="nominal-bantuan"
          className="mt-1 text-[12px] text-muted-foreground"
        >
          Masukkan angka rupiah, misalnya 25000.
        </p>
      </div>
      <div>
        <label
          htmlFor="kategori"
          className="mb-2 block text-[14px] font-medium"
        >
          Kategori
        </label>
        <div className="flex gap-2">
          <select
            id="kategori"
            value={kategoriId}
            onChange={(event) => setKategoriId(event.target.value)}
            className="min-h-11 min-w-0 flex-1 rounded-[12px] border border-input bg-card px-4 text-[16px] focus-visible:outline-2 focus-visible:outline-ring"
          >
            <option value="">Tanpa kategori</option>
            {categories.map((category) => (
              <option key={category.id} value={category.id}>
                {category.nama}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={tambahKategori}
            className="min-h-11 rounded-[12px] border border-input px-3 text-[14px] font-medium text-muted-foreground"
          >
            Tambah
          </button>
        </div>
      </div>
      <div>
        <label htmlFor="tanggal" className="mb-2 block text-[14px] font-medium">
          Tanggal
        </label>
        <input
          id="tanggal"
          type="date"
          required
          value={tanggal}
          onChange={(event) => setTanggal(event.target.value)}
          className="min-h-11 w-full rounded-[12px] border border-input bg-card px-4 text-[16px] focus-visible:outline-2 focus-visible:outline-ring"
        />
      </div>
      <div>
        <label htmlFor="catatan" className="mb-2 block text-[14px] font-medium">
          Catatan (opsional)
        </label>
        <input
          id="catatan"
          type="text"
          maxLength={280}
          value={catatan}
          onChange={(event) => setCatatan(event.target.value)}
          className="min-h-11 w-full rounded-[12px] border border-input bg-card px-4 text-[16px] focus-visible:outline-2 focus-visible:outline-ring"
        />
      </div>
      {galat ? (
        <p role="alert" className="text-[14px] text-red-700">
          {galat}
        </p>
      ) : null}
      {pesan ? (
        <p role="status" className="text-[14px] text-primary">
          {pesan}
        </p>
      ) : null}
      <button
        type="submit"
        disabled={isSaving || !tanggal}
        className="min-h-11 w-full rounded-[9999px] bg-primary px-6 text-[16px] font-semibold text-primary-foreground hover:bg-primary/90 disabled:cursor-wait disabled:opacity-60"
      >
        {isSaving
          ? "Menyimpan..."
          : transaction
            ? "Simpan perubahan"
            : "Simpan transaksi"}
      </button>
    </form>
  );
}
