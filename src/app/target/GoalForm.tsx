"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { z } from "zod";
import { goalInputSchema } from "@/lib/goals/schema";
import { parseRupiah } from "@/lib/format/format-rupiah";

type GoalType = "bersama" | "pribadi" | "rutin";
type Status =
  | { tahap: "idle" }
  | { tahap: "menyimpan" }
  | { tahap: "galat"; pesan: string };

const responseSchema = z.object({ id: z.string().uuid() });

export function GoalForm() {
  const router = useRouter();
  const [nama, setNama] = useState("");
  const [nominalTarget, setNominalTarget] = useState("");
  const [tanggalTarget, setTanggalTarget] = useState("");
  const [jenis, setJenis] = useState<GoalType>("bersama");
  const [nominalSiklus, setNominalSiklus] = useState("");
  const [hariJatuhTempo, setHariJatuhTempo] = useState("");
  const [status, setStatus] = useState<Status>({ tahap: "idle" });

  async function simpan(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = goalInputSchema.safeParse({
      nama,
      nominal_target: parseRupiah(nominalTarget),
      tanggal_target: tanggalTarget || null,
      jenis,
      nominal_siklus: jenis === "rutin" ? parseRupiah(nominalSiklus) : null,
      hari_jatuh_tempo:
        jenis === "rutin" && hariJatuhTempo ? Number(hariJatuhTempo) : null,
    });
    if (!data.success) {
      setStatus({
        tahap: "galat",
        pesan: "Periksa kembali nama, nominal, dan pengaturan target.",
      });
      return;
    }

    setStatus({ tahap: "menyimpan" });
    try {
      const response = await fetch("/api/goals", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data.data),
      });
      const body: unknown = await response.json();
      const result = responseSchema.safeParse(body);
      if (!response.ok || !result.success) {
        setStatus({
          tahap: "galat",
          pesan: "Target belum tersimpan. Periksa isian dan coba lagi.",
        });
        return;
      }
      router.push(`/target/${result.data.id}`);
      router.refresh();
    } catch {
      setStatus({
        tahap: "galat",
        pesan: "Koneksi terputus. Isian tetap ada, silakan coba lagi.",
      });
    }
  }

  return (
    <form onSubmit={simpan} className="mt-5 grid gap-4">
      <label className="grid gap-1 text-sm font-medium">
        Nama target
        <input
          required
          maxLength={60}
          value={nama}
          onChange={(event) => setNama(event.target.value)}
          placeholder="Misal: Dana liburan"
          className="min-h-12 rounded-xl border border-input bg-card px-3 text-base"
        />
      </label>
      <label className="grid gap-1 text-sm font-medium">
        Nominal target
        <input
          required
          inputMode="numeric"
          value={nominalTarget}
          onChange={(event) =>
            setNominalTarget(event.target.value.replace(/[^\d]/g, ""))
          }
          placeholder="Misal: 10.000.000"
          className="min-h-12 rounded-xl border border-input bg-card px-3 text-base"
        />
      </label>
      <label className="grid gap-1 text-sm font-medium">
        Jenis target
        <select
          value={jenis}
          onChange={(event) => setJenis(event.target.value as GoalType)}
          className="min-h-12 rounded-xl border border-input bg-card px-3 text-base"
        >
          <option value="bersama">Bersama</option>
          <option value="pribadi">Pribadi</option>
          <option value="rutin">Tagihan rutin</option>
        </select>
      </label>
      <label className="grid gap-1 text-sm font-medium">
        Tanggal target (opsional)
        <input
          type="date"
          value={tanggalTarget}
          onChange={(event) => setTanggalTarget(event.target.value)}
          className="min-h-12 rounded-xl border border-input bg-card px-3 text-base"
        />
      </label>
      {jenis === "rutin" ? (
        <>
          <label className="grid gap-1 text-sm font-medium">
            Nominal per bulan
            <input
              required
              inputMode="numeric"
              value={nominalSiklus}
              onChange={(event) =>
                setNominalSiklus(event.target.value.replace(/[^\d]/g, ""))
              }
              placeholder="Misal: 500.000"
              className="min-h-12 rounded-xl border border-input bg-card px-3 text-base"
            />
          </label>
          <label className="grid gap-1 text-sm font-medium">
            Tanggal jatuh tempo setiap bulan
            <input
              required
              type="number"
              min={1}
              max={31}
              value={hariJatuhTempo}
              onChange={(event) => setHariJatuhTempo(event.target.value)}
              className="min-h-12 rounded-xl border border-input bg-card px-3 text-base"
            />
          </label>
        </>
      ) : null}
      {status.tahap === "galat" ? (
        <p role="alert" className="text-sm text-destructive">
          {status.pesan}
        </p>
      ) : null}
      <button
        type="submit"
        disabled={status.tahap === "menyimpan"}
        className="inline-flex min-h-11 items-center justify-center rounded-full bg-primary px-6 text-base font-semibold text-primary-foreground disabled:opacity-50"
      >
        {status.tahap === "menyimpan" ? "Menyimpan..." : "Buat target"}
      </button>
    </form>
  );
}
