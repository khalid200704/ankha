"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export function CircleCreateForm() {
  const router = useRouter();
  const [nama, setNama] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const response = await fetch("/api/circles", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ nama }),
      });
      const body: unknown = await response.json();
      if (
        !response.ok ||
        typeof body !== "object" ||
        body === null ||
        !("id" in body) ||
        typeof body.id !== "string"
      ) {
        setError("Sirkel belum berhasil dibuat. Periksa nama dan coba lagi.");
        return;
      }
      router.push(`/sirkel/${body.id}`);
      router.refresh();
    } catch {
      setError("Koneksi terputus. Silakan coba lagi.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <form
      onSubmit={submit}
      className="rounded-[20px] border border-border bg-card p-5"
    >
      <h2 className="text-lg font-semibold">Buat sirkel</h2>
      <label className="mt-3 grid gap-1 text-sm font-medium">
        Nama sirkel
        <input
          required
          maxLength={60}
          value={nama}
          onChange={(event) => setNama(event.target.value)}
          className="min-h-12 rounded-xl border border-input bg-card px-3 text-base"
        />
      </label>
      <button
        type="submit"
        disabled={loading}
        className="mt-3 min-h-11 rounded-full bg-primary px-5 text-sm font-semibold text-primary-foreground disabled:opacity-50"
      >
        {loading ? "Membuat..." : "Buat sirkel"}
      </button>
      {error ? (
        <p role="alert" className="mt-3 text-sm text-destructive">
          {error}
        </p>
      ) : null}
    </form>
  );
}
