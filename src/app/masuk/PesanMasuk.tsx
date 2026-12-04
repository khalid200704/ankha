"use client";

import { useSearchParams } from "next/navigation";

const pesanGalat: Record<string, string> = {
  oauth_start: "Tidak dapat memulai masuk dengan Google. Coba lagi.",
  oauth_callback: "Tautan masuk tidak valid atau sudah kedaluwarsa. Coba lagi.",
  profile: "Akun terhubung, tetapi profil belum siap. Coba masuk kembali.",
  signout: "Tidak dapat keluar dengan aman. Coba lagi.",
};

export function PesanMasuk() {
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
