"use client";

import { useSearchParams } from "next/navigation";

const pesanGalat: Record<string, string> = {
  input: "Masukkan nama tampilan, maksimal 40 karakter.",
  save: "Nama belum tersimpan. Periksa koneksi, lalu coba lagi.",
};

export function PesanOnboarding() {
  const searchParams = useSearchParams();
  const pesan = pesanGalat[searchParams.get("error") ?? ""];

  if (!pesan) {
    return null;
  }

  return (
    <p
      role="alert"
      className="mt-5 rounded-[12px] bg-destructive/10 p-3 text-[14px] text-destructive"
    >
      {pesan}
    </p>
  );
}
