"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export function AksiTransaksi({ id }: { id: string }) {
  const router = useRouter();
  const [galat, setGalat] = useState("");
  const [isDeleting, setIsDeleting] = useState(false);

  async function hapus() {
    if (
      !window.confirm(
        "Hapus transaksi ini? Tindakan ini tidak dapat dibatalkan.",
      )
    ) {
      return;
    }

    setIsDeleting(true);
    setGalat("");
    try {
      const response = await fetch(`/api/transactions/${id}`, {
        method: "DELETE",
      });
      if (!response.ok) {
        setGalat("Transaksi belum terhapus. Silakan coba lagi.");
        return;
      }
      router.push("/transaksi");
      router.refresh();
    } catch {
      setGalat("Koneksi gagal. Transaksi belum terhapus.");
    } finally {
      setIsDeleting(false);
    }
  }

  return (
    <div className="mt-6">
      {galat ? (
        <p role="alert" className="mb-3 text-[14px] text-red-700">
          {galat}
        </p>
      ) : null}
      <button
        type="button"
        onClick={hapus}
        disabled={isDeleting}
        className="min-h-11 rounded-[9999px] border border-red-700 px-5 text-[14px] font-semibold text-red-700 hover:bg-red-50 disabled:opacity-60"
      >
        {isDeleting ? "Menghapus..." : "Hapus transaksi"}
      </button>
    </div>
  );
}
