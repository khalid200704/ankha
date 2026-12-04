"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { AlertCircle, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";

export function AksiHapusAkun() {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  async function requestDeletion() {
    if (
      !window.confirm(
        "Akun akan langsung dikunci dan dihapus permanen setelah 30 hari. Setoran dan bagian split yang tampil di ruang bersama akan dianonimkan. Lanjutkan?",
      )
    ) {
      return;
    }

    setPending(true);
    setErrorMessage(null);
    try {
      const response = await fetch("/api/account", { method: "DELETE" });
      const result: { error?: string; scheduledAt?: string } =
        await response.json();

      if (!response.ok || !result.scheduledAt) {
        throw new Error("Permintaan penghapusan akun tidak berhasil.");
      }
      router.replace("/akun/penghapusan");
      router.refresh();
    } catch (error) {
      setErrorMessage(
        error instanceof Error
          ? error.message
          : "Permintaan penghapusan akun tidak berhasil.",
      );
    } finally {
      setPending(false);
    }
  }

  return (
    <>
      <Button
        type="button"
        onClick={requestDeletion}
        disabled={pending}
        variant="destructive"
        className="mt-4"
      >
        <Trash2 aria-hidden="true" />
        {pending ? "Menjadwalkan..." : "Jadwalkan penghapusan akun"}
      </Button>
      {errorMessage ? (
        <p
          role="alert"
          className="mt-3 flex items-center gap-2 text-sm text-destructive"
        >
          <AlertCircle aria-hidden="true" className="size-4 shrink-0" />
          {errorMessage}
        </p>
      ) : null}
    </>
  );
}
