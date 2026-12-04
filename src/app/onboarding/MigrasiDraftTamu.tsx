"use client";

import { useEffect, useState } from "react";
import {
  readGuestDrafts,
  removeMigratedGuestDrafts,
} from "@/lib/transactions/guest-draft-storage";
import type { GuestDraft } from "@/lib/transactions/guest-draft-schema";

function pesanGalat(error: unknown): string {
  return error instanceof Error
    ? error.message
    : "Catatan belum dapat dipindahkan. Coba lagi.";
}

export function MigrasiDraftTamu() {
  const [drafts, setDrafts] = useState<GuestDraft[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isMigrating, setIsMigrating] = useState(false);
  const [pesan, setPesan] = useState("");
  const [galat, setGalat] = useState("");

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => {
      try {
        setDrafts(readGuestDrafts());
      } catch (error) {
        setGalat(pesanGalat(error));
      } finally {
        setIsLoading(false);
      }
    });

    return () => window.cancelAnimationFrame(frame);
  }, []);

  async function pindahkan() {
    setIsMigrating(true);
    setPesan("");
    setGalat("");
    const submittedDrafts = drafts;

    try {
      const response = await fetch("/api/onboarding/migrate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ drafts: submittedDrafts }),
      });

      if (!response.ok) {
        throw new Error(
          response.status === 401
            ? "Sesi berakhir. Masuk kembali sebelum memindahkan catatan."
            : "Server belum menyimpan catatan. Data di perangkat tetap aman.",
        );
      }

      try {
        removeMigratedGuestDrafts(submittedDrafts.map(({ id }) => id));
        setDrafts(readGuestDrafts());
        setPesan("Catatan berhasil dipindahkan ke akun.");
      } catch {
        setDrafts([]);
        setPesan(
          "Catatan sudah tersimpan di akun, tetapi salinan perangkat belum bisa dibersihkan. Aman untuk mencoba lagi.",
        );
      }
    } catch (error) {
      setGalat(pesanGalat(error));
    } finally {
      setIsMigrating(false);
    }
  }

  if (isLoading || (drafts.length === 0 && !galat && !pesan)) {
    return null;
  }

  return (
    <section
      aria-labelledby="migrasi-catatan"
      className="mt-6 rounded-[12px] border border-accent bg-accent p-4"
    >
      <h2 id="migrasi-catatan" className="text-[16px] font-semibold">
        Pindahkan catatan dari perangkat ini
      </h2>
      <p className="mt-1 text-[14px] text-muted-foreground">
        {drafts.length > 0
          ? `Ada ${drafts.length} catatan sementara. Catatan hanya dikirim setelah Anda memilih pindahkan.`
          : pesan || galat}
      </p>
      {galat ? (
        <p role="alert" className="mt-2 text-[14px] text-red-700">
          {galat}
        </p>
      ) : null}
      {pesan ? (
        <p role="status" className="mt-2 text-[14px] text-primary">
          {pesan}
        </p>
      ) : null}
      {drafts.length > 0 ? (
        <button
          type="button"
          onClick={pindahkan}
          disabled={isMigrating}
          className="mt-3 min-h-11 rounded-[9999px] bg-primary px-5 text-[14px] font-semibold text-primary-foreground hover:bg-primary/90 disabled:cursor-wait disabled:opacity-60"
        >
          {isMigrating ? "Memindahkan..." : "Pindahkan ke akun"}
        </button>
      ) : null}
    </section>
  );
}
