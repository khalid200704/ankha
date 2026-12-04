"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, type ChangeEvent, type FormEvent } from "react";
import type { Tables } from "@/types/database";
import type { ReceiptResult } from "@/lib/scans/schema";
import { formatRupiah, parseRupiah } from "@/lib/format/format-rupiah";

type Category = Pick<Tables<"categories">, "id" | "nama">;

async function kompresGambar(file: File): Promise<File> {
  const isHeic =
    /image\/hei[cf]/i.test(file.type) || /\.(heic|heif)$/i.test(file.name);
  let source = file;
  if (isHeic) {
    const { default: heic2any } = await import("heic2any");
    const converted = await heic2any({
      blob: file,
      toType: "image/jpeg",
      quality: 0.9,
    });
    const blob = Array.isArray(converted) ? converted[0] : converted;
    if (!blob) throw new Error("KONVERSI_HEIC_GAGAL");
    source = new File([blob], file.name.replace(/\.(heic|heif)$/i, ".jpg"), {
      type: "image/jpeg",
    });
  } else if (!["image/jpeg", "image/png"].includes(file.type)) {
    throw new Error("FORMAT_GAMBAR_TIDAK_DIDUKUNG");
  }

  const bitmap = await createImageBitmap(source);
  const scale = Math.min(1600 / Math.max(bitmap.width, bitmap.height), 1);
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  const context = canvas.getContext("2d");
  if (!context) {
    bitmap.close();
    return source;
  }
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  const blob = await new Promise<Blob>((resolve, reject) =>
    canvas.toBlob(
      (value) => (value ? resolve(value) : reject(new Error("GAMBAR_GAGAL"))),
      "image/jpeg",
      0.86,
    ),
  );
  bitmap.close();
  return new File([blob], source.name.replace(/\.[^.]+$/, ".jpg"), {
    type: "image/jpeg",
  });
}

export function PindaiStruk({
  tersisa: initialTersisa,
  categories,
}: {
  tersisa: number;
  categories: Category[];
}) {
  const router = useRouter();
  const [tersisa, setTersisa] = useState(initialTersisa);
  const [preview, setPreview] = useState("");
  const [scanId, setScanId] = useState("");
  const [hasil, setHasil] = useState<ReceiptResult | null>(null);
  const [total, setTotal] = useState("");
  const [tanggal, setTanggal] = useState("");
  const [toko, setToko] = useState("");
  const [kategoriId, setKategoriId] = useState("");
  const [catatan, setCatatan] = useState("");
  const [status, setStatus] = useState<
    "siap" | "mengunggah" | "memproses" | "meninjau" | "menyimpan"
  >("siap");
  const [galat, setGalat] = useState("");

  useEffect(() => {
    return () => {
      if (preview) URL.revokeObjectURL(preview);
    };
  }, [preview]);

  async function pilihGambar(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    setGalat("");
    setPreview(URL.createObjectURL(file));

    try {
      setStatus("mengunggah");
      const gambar = await kompresGambar(file);
      setPreview(URL.createObjectURL(gambar));
      const form = new FormData();
      form.set("gambar", gambar);
      const upload = await fetch("/api/scans", {
        method: "POST",
        body: form,
      });
      const uploadData = (await upload.json()) as {
        id?: string;
        tersisa?: number;
        error?: string;
      };
      if (!upload.ok || !uploadData.id) {
        setGalat(
          uploadData.error === "KUOTA_HABIS"
            ? "Kuota pindai bulan ini sudah habis."
            : "Gambar belum dapat diunggah.",
        );
        setScanId("");
        setHasil(null);
        setStatus("meninjau");
        return;
      }
      setScanId(uploadData.id);
      setTersisa(uploadData.tersisa ?? tersisa);

      setStatus("memproses");
      const process = await fetch(`/api/scans/${uploadData.id}`, {
        method: "POST",
      });
      const data = (await process.json()) as ReceiptResult & { error?: string };
      if (!process.ok) {
        setGalat("Pembacaan struk gagal. Anda masih bisa mencatat manual.");
        setScanId("");
        setHasil(null);
        setStatus("meninjau");
        return;
      }
      setHasil(data);
      setToko(data.toko ?? "");
      setTanggal(data.tanggal ?? "");
      setTotal(data.total ? formatRupiah(data.total) : "");
      setStatus("meninjau");
    } catch {
      setGalat("Gambar belum dapat diproses. Silakan lanjutkan secara manual.");
      setScanId("");
      setHasil(null);
      setStatus("meninjau");
    }
  }

  async function simpan(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const nominal = parseRupiah(total);
    if (nominal === null || nominal <= 0) {
      setGalat("Periksa kembali total struk.");
      return;
    }
    if (!tanggal) {
      setGalat("Periksa kembali tanggal struk.");
      return;
    }
    setGalat("");
    setStatus("menyimpan");
    try {
      const response = await fetch("/api/transactions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tipe: "keluar",
          nominal,
          kategori_id: kategoriId || null,
          tanggal,
          catatan: catatan.trim() || (toko ? `Struk ${toko}` : "Struk"),
          ...(scanId ? { scan_id: scanId } : {}),
        }),
      });
      if (!response.ok) {
        setGalat("Transaksi belum tersimpan.");
        setStatus("meninjau");
        return;
      }
      router.push("/transaksi");
      router.refresh();
    } catch {
      setGalat("Koneksi gagal. Periksa isian lalu coba lagi.");
      setStatus("meninjau");
    }
  }

  return (
    <main className="mx-auto min-h-screen max-w-lg p-6">
      <p className="text-[14px] text-muted-foreground">
        Sisa kuota bulan ini: {tersisa}
      </p>
      <h1 className="mt-2 text-[26px] font-bold">Pindai struk</h1>

      {status === "siap" ||
      status === "mengunggah" ||
      status === "memproses" ? (
        <section className="mt-6 rounded-[20px] border border-border bg-card p-6">
          {preview ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={preview}
              alt="Pratinjau struk"
              className="mb-4 max-h-72 w-full rounded-[8px] object-contain"
            />
          ) : null}
          <label
            htmlFor="gambar-struk"
            className="block text-[14px] font-medium"
          >
            Ambil foto atau pilih gambar
          </label>
          <input
            id="gambar-struk"
            type="file"
            accept="image/jpeg,image/png,image/heic,image/heif"
            capture="environment"
            onChange={pilihGambar}
            disabled={status !== "siap"}
            className="mt-2 w-full text-[14px]"
          />
          {status === "siap" ? (
            <button
              type="button"
              onClick={() => {
                setHasil(null);
                setScanId("");
                setStatus("meninjau");
              }}
              className="mt-4 min-h-11 w-full rounded-[9999px] border border-primary px-6 font-semibold text-primary"
            >
              Catat tanpa pindai
            </button>
          ) : null}
          {status === "mengunggah" ? (
            <p role="status" className="mt-3 text-[14px]">
              Mengunggah gambar...
            </p>
          ) : null}
          {status === "memproses" ? (
            <p role="status" className="mt-3 text-[14px]">
              Membaca struk...
            </p>
          ) : null}
        </section>
      ) : (
        <form
          onSubmit={simpan}
          className="mt-6 space-y-4 rounded-[20px] border border-border bg-card p-6"
        >
          <p className="text-[14px] font-semibold">
            {hasil
              ? "Periksa hasil sebelum disimpan"
              : "Catat transaksi manual"}
          </p>
          {preview ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={preview}
              alt="Struk yang sedang ditinjau"
              className="max-h-72 w-full rounded-[8px] object-contain"
            />
          ) : null}
          <div>
            <label htmlFor="toko" className="block text-[14px] font-medium">
              Toko
              {hasil && !hasil.yakin.toko ? " (perlu dicek)" : ""}
            </label>
            <input
              id="toko"
              value={toko}
              onChange={(event) => setToko(event.target.value)}
              maxLength={100}
              className="mt-2 min-h-11 w-full rounded-[12px] border border-input px-4"
            />
          </div>
          <div>
            <label htmlFor="tanggal" className="block text-[14px] font-medium">
              Tanggal
              {hasil && !hasil.yakin.tanggal ? " (perlu dicek)" : ""}
            </label>
            <input
              id="tanggal"
              type="date"
              value={tanggal}
              onChange={(event) => setTanggal(event.target.value)}
              required
              className="mt-2 min-h-11 w-full rounded-[12px] border border-input px-4"
            />
          </div>
          <div>
            <label htmlFor="total" className="block text-[14px] font-medium">
              Total
              {hasil && !hasil.yakin.total ? " (perlu dicek)" : ""}
            </label>
            <input
              id="total"
              inputMode="numeric"
              value={total}
              onChange={(event) =>
                setTotal(
                  formatRupiah(parseRupiah(event.target.value) ?? 0).replace(
                    "Rp\u00a0",
                    "",
                  ),
                )
              }
              required
              className="mt-2 min-h-11 w-full rounded-[12px] border border-input px-4 tabular-nums"
            />
          </div>
          <div>
            <label htmlFor="kategori" className="block text-[14px] font-medium">
              Kategori
            </label>
            <select
              id="kategori"
              value={kategoriId}
              onChange={(event) => setKategoriId(event.target.value)}
              className="mt-2 min-h-11 w-full rounded-[12px] border border-input px-4"
            >
              <option value="">Tanpa kategori</option>
              {categories.map((category) => (
                <option key={category.id} value={category.id}>
                  {category.nama}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="catatan" className="block text-[14px] font-medium">
              Catatan
            </label>
            <input
              id="catatan"
              value={catatan}
              onChange={(event) => setCatatan(event.target.value)}
              maxLength={280}
              className="mt-2 min-h-11 w-full rounded-[12px] border border-input px-4"
            />
          </div>
          <button
            type="submit"
            disabled={status === "menyimpan"}
            className="min-h-11 w-full rounded-[9999px] bg-primary px-6 font-semibold text-primary-foreground disabled:opacity-60"
          >
            {status === "menyimpan" ? "Menyimpan..." : "Simpan transaksi"}
          </button>
          <button
            type="button"
            onClick={() => {
              setHasil(null);
              setScanId("");
              setStatus("siap");
            }}
            className="min-h-11 w-full rounded-[9999px] border border-input px-6 font-semibold"
          >
            Kembali ke pindai
          </button>
        </form>
      )}
      {galat ? (
        <p role="alert" className="mt-4 text-[14px] text-destructive">
          {galat}
        </p>
      ) : null}
    </main>
  );
}
