"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { z } from "zod";

type Props = { token: string };
type Status =
  | { tahap: "idle" }
  | { tahap: "memproses" }
  | { tahap: "galat"; pesan: string };

const responseSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("goal"), goal_id: z.string().uuid() }),
  z.object({ type: z.literal("circle"), circle_id: z.string().uuid() }),
]);

export function TerimaUndangan({ token }: Props) {
  const router = useRouter();
  const [status, setStatus] = useState<Status>({ tahap: "idle" });

  async function terima() {
    setStatus({ tahap: "memproses" });
    try {
      const response = await fetch(`/api/invites/${token}/accept`, {
        method: "POST",
      });
      const body: unknown = await response.json();
      const parsed = responseSchema.safeParse(body);
      if (!response.ok || !parsed.success) {
        setStatus({
          tahap: "galat",
          pesan:
            response.status === 401
              ? "Sesi berakhir. Masuk kembali lalu buka undangan ini."
              : "Undangan tidak dapat diterima. Tautan mungkin sudah dipakai atau kedaluwarsa.",
        });
        return;
      }
      router.replace(
        parsed.data.type === "goal"
          ? `/target/${parsed.data.goal_id}`
          : `/sirkel/${parsed.data.circle_id}`,
      );
      router.refresh();
    } catch {
      setStatus({
        tahap: "galat",
        pesan: "Koneksi terputus. Silakan coba lagi.",
      });
    }
  }

  return (
    <div className="mt-5">
      {status.tahap === "galat" ? (
        <p role="alert" className="mb-3 text-sm text-destructive">
          {status.pesan}
        </p>
      ) : null}
      <button
        type="button"
        onClick={terima}
        disabled={status.tahap === "memproses"}
        className="inline-flex min-h-11 w-full items-center justify-center rounded-full bg-primary px-5 text-base font-semibold text-primary-foreground disabled:opacity-50"
      >
        {status.tahap === "memproses"
          ? "Memproses undangan..."
          : "Terima undangan"}
      </button>
    </div>
  );
}
