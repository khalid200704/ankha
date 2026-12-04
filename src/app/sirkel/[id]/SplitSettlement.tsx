"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

type Props = {
  splitId: string;
  settledAt: string | null;
};

export function SplitSettlement({ splitId, settledAt }: Props) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function updateSettlement() {
    setLoading(true);
    setError(null);
    try {
      const response = await fetch(`/api/splits/${splitId}/settlement`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ lunas: !settledAt }),
      });
      if (!response.ok) {
        setError("Status pelunasan belum tersimpan.");
        return;
      }
      router.refresh();
    } catch {
      setError("Koneksi terputus. Silakan coba lagi.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div>
      <button
        type="button"
        onClick={updateSettlement}
        disabled={loading}
        className={`min-h-9 rounded-full px-3 text-xs font-semibold disabled:opacity-50 ${
          settledAt
            ? "border border-input text-muted-foreground"
            : "bg-primary text-primary-foreground"
        }`}
      >
        {loading
          ? "Menyimpan..."
          : settledAt
            ? "Batalkan lunas"
            : "Tandai lunas"}
      </button>
      {error ? (
        <p role="alert" className="mt-2 text-xs text-destructive">
          {error}
        </p>
      ) : null}
    </div>
  );
}
