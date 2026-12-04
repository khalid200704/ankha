"use client";

import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { formatRupiah } from "@/lib/format/format-rupiah";
import {
  guestDraftSchema,
  type GuestDraft,
} from "@/lib/transactions/guest-draft-schema";
import {
  readGuestDrafts,
  writeGuestDrafts,
} from "@/lib/transactions/guest-draft-storage";

function tanggalHariIni(): string {
  const date = new Date();
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function pesanGalat(error: unknown): string {
  return error instanceof Error
    ? error.message
    : "Catatan tidak dapat disimpan di perangkat ini.";
}

export function CatatTransaksiTamu() {
  const [drafts, setDrafts] = useState<GuestDraft[]>([]);
  const [tanggal, setTanggal] = useState("");
  const [tipe, setTipe] = useState<"masuk" | "keluar">("keluar");
  const [nominal, setNominal] = useState("");
  const [catatan, setCatatan] = useState("");
  const [pesan, setPesan] = useState("");
  const [galat, setGalat] = useState("");
  const [storageReady, setStorageReady] = useState(false);

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => {
      setTanggal(tanggalHariIni());
      try {
        setDrafts(readGuestDrafts());
        setStorageReady(true);
      } catch (error) {
        setGalat(pesanGalat(error));
      }
    });

    return () => window.cancelAnimationFrame(frame);
  }, []);

  function simpan(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPesan("");
    setGalat("");

    const hasil = guestDraftSchema.safeParse({
      id: crypto.randomUUID(),
      tipe,
      nominal: Number(nominal),
      tanggal,
      catatan: catatan.trim(),
    });

    if (!hasil.success) {
      setGalat("Periksa nominal, tanggal, dan catatan lalu coba lagi.");
      return;
    }
    if (drafts.length >= 100) {
      setGalat(
        "Maksimal 100 catatan sementara. Masuk untuk memindahkannya ke akun.",
      );
      return;
    }

    const nextDrafts = [hasil.data, ...drafts];
    try {
      writeGuestDrafts(nextDrafts);
      setDrafts(nextDrafts);
      setNominal("");
      setCatatan("");
      setPesan("Catatan disimpan sementara di perangkat ini.");
    } catch (error) {
      setGalat(pesanGalat(error));
    }
  }

  function hapus(id: string) {
    setPesan("");
    setGalat("");
    const nextDrafts = drafts.filter((draft) => draft.id !== id);
    try {
      writeGuestDrafts(nextDrafts);
      setDrafts(nextDrafts);
    } catch (error) {
      setGalat(pesanGalat(error));
    }
  }

  return (
    <main className="mx-auto min-h-screen max-w-lg p-6">
      <Link
        href="/"
        className="text-[14px] font-medium text-muted-foreground hover:underline"
      >
        Kembali
      </Link>
      <section className="mt-4 rounded-[20px] border border-border bg-card p-6 shadow-[0_4px_12px_rgba(0,0,0,0.05)]">
        <h1 className="text-[26px] font-bold">Catat transaksi</h1>
        <p className="mt-2 text-[14px] text-muted-foreground">
          Tanpa akun, catatan hanya tersimpan di browser dan perangkat ini.
          Masuk untuk memindahkannya ke akun.
        </p>

        <form onSubmit={simpan} className="mt-6 space-y-4">
          <div>
            <label
              htmlFor="tipe"
              className="mb-2 block text-[14px] font-medium"
            >
              Jenis transaksi
            </label>
            <select
              id="tipe"
              value={tipe}
              onChange={(event) =>
                setTipe(event.target.value as "masuk" | "keluar")
              }
              className="min-h-11 w-full rounded-[12px] border border-input bg-card px-4 text-[16px] focus-visible:outline-2 focus-visible:outline-ring"
            >
              <option value="keluar">Pengeluaran</option>
              <option value="masuk">Pemasukan</option>
            </select>
          </div>
          <div>
            <label
              htmlFor="nominal"
              className="mb-2 block text-[14px] font-medium"
            >
              Nominal (rupiah)
            </label>
            <input
              id="nominal"
              type="number"
              inputMode="numeric"
              min="1"
              step="1"
              required
              value={nominal}
              onChange={(event) => setNominal(event.target.value)}
              className="min-h-11 w-full rounded-[12px] border border-input bg-card px-4 text-[16px] focus-visible:outline-2 focus-visible:outline-ring"
            />
          </div>
          <div>
            <label
              htmlFor="tanggal"
              className="mb-2 block text-[14px] font-medium"
            >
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
            <label
              htmlFor="catatan"
              className="mb-2 block text-[14px] font-medium"
            >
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
            disabled={!storageReady}
            className="min-h-11 w-full rounded-[9999px] bg-primary px-6 text-[16px] font-semibold text-primary-foreground hover:bg-primary/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            Simpan di perangkat
          </button>
        </form>

        {drafts.length > 0 ? (
          <section aria-labelledby="catatan-lokal" className="mt-8">
            <h2 id="catatan-lokal" className="text-[18px] font-semibold">
              Catatan di perangkat ({drafts.length})
            </h2>
            <ul className="mt-3 divide-y divide-border">
              {drafts.map((draft) => (
                <li
                  key={draft.id}
                  className="flex items-start justify-between gap-4 py-3"
                >
                  <div>
                    <p className="font-medium">
                      {draft.tipe === "keluar" ? "Pengeluaran" : "Pemasukan"} ·{" "}
                      {formatRupiah(draft.nominal)}
                    </p>
                    <p className="text-[13px] text-muted-foreground">
                      {draft.tanggal}
                      {draft.catatan ? ` · ${draft.catatan}` : ""}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => hapus(draft.id)}
                    className="min-h-11 shrink-0 text-[14px] font-medium text-red-700 hover:underline"
                    aria-label={`Hapus catatan ${formatRupiah(draft.nominal)}`}
                  >
                    Hapus
                  </button>
                </li>
              ))}
            </ul>
            <Link
              href="/masuk"
              className="mt-4 inline-flex min-h-11 items-center justify-center rounded-[9999px] border border-primary px-5 text-[14px] font-semibold text-primary hover:bg-accent"
            >
              Masuk untuk pindahkan catatan
            </Link>
          </section>
        ) : null}
      </section>
    </main>
  );
}
