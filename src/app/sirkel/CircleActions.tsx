"use client";

import { useState } from "react";
import { z } from "zod";

type Props = { circleId: string; isAdmin: boolean };
type Status =
  | { tahap: "idle" }
  | { tahap: "memproses" }
  | { tahap: "galat"; pesan: string };

const inviteSchema = z.object({
  token: z.string().regex(/^[0-9a-f]{64}$/),
});

export function CircleActions({ circleId, isAdmin }: Props) {
  const [inviteUrl, setInviteUrl] = useState<string | null>(null);
  const [status, setStatus] = useState<Status>({ tahap: "idle" });

  async function buatUndangan() {
    setStatus({ tahap: "memproses" });
    try {
      const response = await fetch(`/api/circles/${circleId}/invites`, {
        method: "POST",
      });
      const body: unknown = await response.json();
      const parsed = inviteSchema.safeParse(body);
      if (!response.ok || !parsed.success) {
        setStatus({
          tahap: "galat",
          pesan: "Undangan belum berhasil dibuat. Coba lagi.",
        });
        return;
      }
      setInviteUrl(`${window.location.origin}/undangan/${parsed.data.token}`);
      setStatus({ tahap: "idle" });
    } catch {
      setStatus({
        tahap: "galat",
        pesan: "Koneksi terputus. Silakan coba lagi.",
      });
    }
  }

  return (
    <section className="rounded-[20px] border border-border bg-card p-5">
      <h2 className="text-lg font-semibold">Anggota sirkel</h2>
      {isAdmin ? (
        <>
          <p className="mt-1 text-sm text-muted-foreground">
            Bagikan tautan undangan ini kepada anggota yang ingin bergabung.
          </p>
          <button
            type="button"
            onClick={buatUndangan}
            disabled={status.tahap === "memproses"}
            className="mt-3 min-h-11 rounded-full border border-input px-5 text-sm font-semibold text-muted-foreground disabled:opacity-50"
          >
            Buat tautan undangan
          </button>
          {inviteUrl ? (
            <p className="mt-3 break-all text-sm">
              <a className="text-muted-foreground underline" href={inviteUrl}>
                {inviteUrl}
              </a>
            </p>
          ) : null}
        </>
      ) : null}
      {status.tahap === "galat" ? (
        <p role="alert" className="mt-3 text-sm text-destructive">
          {status.pesan}
        </p>
      ) : null}
    </section>
  );
}
