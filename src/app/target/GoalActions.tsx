"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { z } from "zod";
import { parseRupiah } from "@/lib/format/format-rupiah";

type Member = {
  user_id: string;
  nama: string;
  peran: string;
  status: string;
};

type Withdrawal = {
  id: string;
  nominal: number;
  alasan: string;
  status: string;
  suara_dibutuhkan: number;
  suara_saya: string | null;
};

type DeletionRequest = {
  id: string;
  status: string;
  suara_dibutuhkan: number;
  suara_saya: string | null;
};

type ShareChoice = {
  user_id: string;
  nama: string;
};

type Props = {
  goalId: string;
  jenis: string;
  nominalTarget: number;
  currentUserId: string;
  cycleId: string | null;
  shareChoices: ShareChoice[];
  sharedRecipientId: string | null;
  members: Member[];
  withdrawals: Withdrawal[];
  deletionRequests: DeletionRequest[];
};

type Status =
  | { tahap: "idle" }
  | { tahap: "mengirim" }
  | { tahap: "berhasil"; pesan: string }
  | { tahap: "galat"; pesan: string };

const inviteResponseSchema = z.object({
  token: z.string().regex(/^[0-9a-f]{64}$/),
});

export function GoalActions({
  goalId,
  jenis,
  nominalTarget,
  currentUserId,
  cycleId,
  shareChoices,
  sharedRecipientId,
  members,
  withdrawals,
  deletionRequests,
}: Props) {
  const router = useRouter();
  const [nominalSetoran, setNominalSetoran] = useState("");
  const [catatanSetoran, setCatatanSetoran] = useState("");
  const [nominalTarik, setNominalTarik] = useState("");
  const [alasanTarik, setAlasanTarik] = useState("");
  const [targetBaru, setTargetBaru] = useState(String(nominalTarget));
  const [recipientId, setRecipientId] = useState(sharedRecipientId ?? "");
  const [inviteUrl, setInviteUrl] = useState<string | null>(null);
  const [status, setStatus] = useState<Status>({ tahap: "idle" });
  const isAdmin = members.some(
    (member) =>
      member.user_id === currentUserId &&
      member.peran === "admin" &&
      member.status === "aktif",
  );

  async function kirim(
    url: string,
    method: "POST" | "PATCH" | "DELETE",
    body?: unknown,
  ) {
    try {
      const request: RequestInit = { method };
      if (body !== undefined) {
        request.headers = { "Content-Type": "application/json" };
        request.body = JSON.stringify(body);
      }
      const response = await fetch(url, request);
      const responseBody: unknown = await response.json();
      if (!response.ok) {
        setStatus({
          tahap: "galat",
          pesan:
            response.status === 401
              ? "Sesi berakhir. Masuk kembali lalu coba lagi."
              : "Perubahan belum tersimpan. Periksa isian atau coba lagi.",
        });
        return null;
      }
      setStatus({ tahap: "berhasil", pesan: "Perubahan berhasil disimpan." });
      router.refresh();
      return responseBody;
    } catch {
      setStatus({
        tahap: "galat",
        pesan: "Koneksi terputus. Silakan coba lagi.",
      });
      return null;
    }
  }

  async function tambahSetoran(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const nominal = parseRupiah(nominalSetoran);
    if (!nominal || nominal <= 0) {
      setStatus({
        tahap: "galat",
        pesan: "Masukkan nominal setoran yang valid.",
      });
      return;
    }
    setStatus({ tahap: "mengirim" });
    const result = await kirim(`/api/goals/${goalId}/contributions`, "POST", {
      nominal,
      catatan: catatanSetoran.trim() || null,
      cycle_id: cycleId,
    });
    if (result) {
      setNominalSetoran("");
      setCatatanSetoran("");
      setStatus({ tahap: "berhasil", pesan: "Setoran berhasil dicatat." });
    }
  }

  async function buatUndangan() {
    setStatus({ tahap: "mengirim" });
    const result = await kirim(`/api/goals/${goalId}/invites`, "POST", {});
    const parsed = inviteResponseSchema.safeParse(result);
    if (!parsed.success) {
      if (result) {
        setStatus({
          tahap: "galat",
          pesan: "Undangan dibuat tetapi tautannya tidak dapat dibaca.",
        });
      }
      return;
    }
    setInviteUrl(`${window.location.origin}/undangan/${parsed.data.token}`);
    setStatus({
      tahap: "berhasil",
      pesan: "Undangan berlaku selama 7 hari.",
    });
  }

  async function ajukanPenarikan(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const nominal = parseRupiah(nominalTarik);
    if (!nominal || nominal <= 0 || !alasanTarik.trim()) {
      setStatus({
        tahap: "galat",
        pesan: "Masukkan nominal dan alasan penarikan.",
      });
      return;
    }
    setStatus({ tahap: "mengirim" });
    const result = await kirim(`/api/goals/${goalId}/withdrawals`, "POST", {
      nominal,
      alasan: alasanTarik.trim(),
    });
    if (result) {
      setNominalTarik("");
      setAlasanTarik("");
      setStatus({
        tahap: "berhasil",
        pesan: "Permintaan penarikan menunggu suara anggota.",
      });
    }
  }

  async function ubahTarget(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const nominal = parseRupiah(targetBaru);
    if (!nominal || nominal <= 0) {
      setStatus({
        tahap: "galat",
        pesan: "Masukkan nominal target yang valid.",
      });
      return;
    }
    setStatus({ tahap: "mengirim" });
    await kirim(`/api/goals/${goalId}`, "PATCH", {
      nominal_target: nominal,
    });
  }

  async function ajukanHapus() {
    if (
      !window.confirm(
        "Minta semua anggota aktif menyetujui penghapusan target ini?",
      )
    ) {
      return;
    }
    setStatus({ tahap: "mengirim" });
    await kirim(`/api/goals/${goalId}/deletion`, "POST", {});
  }

  async function beriSuara(url: string, suara: "setuju" | "tolak") {
    setStatus({ tahap: "mengirim" });
    await kirim(url, "POST", { suara });
  }

  async function simpanIzinRingkasan(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!recipientId) {
      setStatus({
        tahap: "galat",
        pesan: "Pilih anggota keluarga untuk membagikan ringkasan.",
      });
      return;
    }
    setStatus({ tahap: "mengirim" });
    await kirim(`/api/goals/${goalId}/sharing`, "POST", {
      recipient_id: recipientId,
    });
  }

  async function cabutIzinRingkasan() {
    if (!window.confirm("Cabut akses ringkasan target pribadi ini?")) return;
    setStatus({ tahap: "mengirim" });
    await kirim(`/api/goals/${goalId}/sharing`, "DELETE");
  }

  async function keluarAtauKeluarkan(member: Member) {
    const self = member.user_id === currentUserId;
    const message = self
      ? "Keluar dari target ini?"
      : `Keluarkan ${member.nama} dari target ini?`;
    if (!window.confirm(message)) return;
    setStatus({ tahap: "mengirim" });
    await kirim(`/api/goals/${goalId}/members/${member.user_id}`, "DELETE");
  }

  return (
    <section className="mt-6 grid gap-5">
      <form
        onSubmit={tambahSetoran}
        className="rounded-[20px] border border-border bg-card p-5"
      >
        <h2 className="text-lg font-semibold">Tambah setoran</h2>
        <label className="mt-3 grid gap-1 text-sm font-medium">
          Nominal
          <input
            required
            inputMode="numeric"
            value={nominalSetoran}
            onChange={(event) =>
              setNominalSetoran(event.target.value.replace(/[^\d]/g, ""))
            }
            className="min-h-12 rounded-xl border border-input bg-card px-3 text-base"
          />
        </label>
        <label className="mt-3 grid gap-1 text-sm font-medium">
          Catatan (opsional)
          <input
            maxLength={280}
            value={catatanSetoran}
            onChange={(event) => setCatatanSetoran(event.target.value)}
            className="min-h-12 rounded-xl border border-input bg-card px-3 text-base"
          />
        </label>
        <button
          type="submit"
          disabled={status.tahap === "mengirim"}
          className="mt-4 inline-flex min-h-11 items-center justify-center rounded-full bg-primary px-5 text-sm font-semibold text-primary-foreground disabled:opacity-50"
        >
          Catat setoran
        </button>
      </form>

      {isAdmin && (jenis === "bersama" || jenis === "rutin") ? (
        <section className="rounded-[20px] border border-border bg-card p-5">
          <h2 className="text-lg font-semibold">Undang anggota</h2>
          <button
            type="button"
            onClick={buatUndangan}
            disabled={status.tahap === "mengirim"}
            className="mt-3 inline-flex min-h-11 items-center justify-center rounded-full border border-input px-5 text-sm font-semibold text-muted-foreground disabled:opacity-50"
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
        </section>
      ) : null}

      {jenis === "pribadi" && isAdmin ? (
        <section className="rounded-[20px] border border-border bg-card p-5">
          <h2 className="text-lg font-semibold">Bagikan ringkasan progres</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Anggota keluarga hanya melihat nama target dan persentase progres,
            bukan nominal atau riwayat.
          </p>
          {shareChoices.length > 0 ? (
            <form onSubmit={simpanIzinRingkasan}>
              <label className="mt-3 grid gap-1 text-sm font-medium">
                Anggota keluarga
                <select
                  required
                  value={recipientId}
                  onChange={(event) => setRecipientId(event.target.value)}
                  className="min-h-12 rounded-xl border border-input bg-card px-3 text-base"
                >
                  <option value="">Pilih anggota</option>
                  {shareChoices.map((choice) => (
                    <option key={choice.user_id} value={choice.user_id}>
                      {choice.nama}
                    </option>
                  ))}
                </select>
              </label>
              <div className="mt-3 flex flex-wrap gap-2">
                <button
                  type="submit"
                  disabled={status.tahap === "mengirim"}
                  className="min-h-11 rounded-full border border-input px-5 text-sm font-semibold text-muted-foreground disabled:opacity-50"
                >
                  {sharedRecipientId ? "Perbarui izin" : "Bagikan ringkasan"}
                </button>
                {sharedRecipientId ? (
                  <button
                    type="button"
                    onClick={cabutIzinRingkasan}
                    disabled={status.tahap === "mengirim"}
                    className="min-h-11 rounded-full border border-destructive px-5 text-sm font-semibold text-destructive disabled:opacity-50"
                  >
                    Cabut izin
                  </button>
                ) : null}
              </div>
            </form>
          ) : (
            <p className="mt-3 text-sm text-muted-foreground">
              Anda belum memiliki anggota keluarga aktif untuk dibagikan.
            </p>
          )}
        </section>
      ) : null}

      {isAdmin ? (
        <form
          onSubmit={ubahTarget}
          className="rounded-[20px] border border-border bg-card p-5"
        >
          <h2 className="text-lg font-semibold">Ubah nominal target</h2>
          <label className="mt-3 grid gap-1 text-sm font-medium">
            Nominal baru
            <input
              required
              inputMode="numeric"
              value={targetBaru}
              onChange={(event) =>
                setTargetBaru(event.target.value.replace(/[^\d]/g, ""))
              }
              className="min-h-12 rounded-xl border border-input bg-card px-3 text-base"
            />
          </label>
          <button
            type="submit"
            disabled={status.tahap === "mengirim"}
            className="mt-3 inline-flex min-h-11 items-center justify-center rounded-full border border-input px-5 text-sm font-semibold text-muted-foreground disabled:opacity-50"
          >
            Simpan nominal target
          </button>
        </form>
      ) : null}

      {jenis === "bersama" ? (
        <form
          onSubmit={ajukanPenarikan}
          className="rounded-[20px] border border-border bg-card p-5"
        >
          <h2 className="text-lg font-semibold">Ajukan penarikan</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Penarikan dicatat setelah disetujui mayoritas anggota aktif.
          </p>
          <label className="mt-3 grid gap-1 text-sm font-medium">
            Nominal
            <input
              required
              inputMode="numeric"
              value={nominalTarik}
              onChange={(event) =>
                setNominalTarik(event.target.value.replace(/[^\d]/g, ""))
              }
              className="min-h-12 rounded-xl border border-input bg-card px-3 text-base"
            />
          </label>
          <label className="mt-3 grid gap-1 text-sm font-medium">
            Alasan
            <input
              required
              maxLength={280}
              value={alasanTarik}
              onChange={(event) => setAlasanTarik(event.target.value)}
              className="min-h-12 rounded-xl border border-input bg-card px-3 text-base"
            />
          </label>
          <button
            type="submit"
            disabled={status.tahap === "mengirim"}
            className="mt-3 inline-flex min-h-11 items-center justify-center rounded-full border border-input px-5 text-sm font-semibold text-muted-foreground disabled:opacity-50"
          >
            Ajukan penarikan
          </button>
        </form>
      ) : null}

      {withdrawals.map((withdrawal) => (
        <article
          key={withdrawal.id}
          className="rounded-[20px] border border-border bg-card p-5"
        >
          <h2 className="font-semibold">Permintaan penarikan</h2>
          <p className="mt-2 text-sm">
            {withdrawal.alasan} · {withdrawal.status}
          </p>
          {withdrawal.status === "menunggu" && !withdrawal.suara_saya ? (
            <div className="mt-3 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() =>
                  beriSuara(`/api/withdrawals/${withdrawal.id}/vote`, "setuju")
                }
                className="min-h-10 rounded-full bg-primary px-4 text-sm font-semibold text-primary-foreground"
              >
                Setuju
              </button>
              <button
                type="button"
                onClick={() =>
                  beriSuara(`/api/withdrawals/${withdrawal.id}/vote`, "tolak")
                }
                className="min-h-10 rounded-full border border-destructive px-4 text-sm font-semibold text-destructive"
              >
                Tolak
              </button>
            </div>
          ) : null}
          {withdrawal.suara_saya ? (
            <p className="mt-2 text-sm text-muted-foreground">
              Suara Anda: {withdrawal.suara_saya}
            </p>
          ) : null}
        </article>
      ))}

      {isAdmin ? (
        <section className="rounded-[20px] border border-border bg-card p-5">
          <h2 className="text-lg font-semibold">Penghapusan target</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Target hanya dinonaktifkan setelah semua anggota aktif menyetujui.
          </p>
          <button
            type="button"
            onClick={ajukanHapus}
            disabled={status.tahap === "mengirim"}
            className="mt-3 min-h-11 rounded-full border border-destructive px-5 text-sm font-semibold text-destructive disabled:opacity-50"
          >
            Minta penghapusan
          </button>
        </section>
      ) : null}

      {deletionRequests.map((request) => (
        <article
          key={request.id}
          className="rounded-[20px] border border-border bg-card p-5"
        >
          <h2 className="font-semibold">Persetujuan penghapusan</h2>
          <p className="mt-2 text-sm">Status: {request.status}</p>
          {request.status === "menunggu" && !request.suara_saya ? (
            <div className="mt-3 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() =>
                  beriSuara(`/api/goal-deletions/${request.id}/vote`, "setuju")
                }
                className="min-h-10 rounded-full bg-primary px-4 text-sm font-semibold text-primary-foreground"
              >
                Setuju
              </button>
              <button
                type="button"
                onClick={() =>
                  beriSuara(`/api/goal-deletions/${request.id}/vote`, "tolak")
                }
                className="min-h-10 rounded-full border border-destructive px-4 text-sm font-semibold text-destructive"
              >
                Tolak
              </button>
            </div>
          ) : null}
        </article>
      ))}

      <section className="rounded-[20px] border border-border bg-card p-5">
        <h2 className="text-lg font-semibold">Anggota</h2>
        <ul className="mt-2 divide-y divide-border">
          {members.map((member) => (
            <li
              key={member.user_id}
              className="flex flex-wrap items-center justify-between gap-3 py-3"
            >
              <span className="text-sm">
                {member.nama} · {member.peran}
                {member.status === "keluar" ? " · keluar" : ""}
              </span>
              {member.status === "aktif" &&
              ((isAdmin && member.user_id !== currentUserId) ||
                (!isAdmin && member.user_id === currentUserId)) ? (
                <button
                  type="button"
                  onClick={() => keluarAtauKeluarkan(member)}
                  disabled={status.tahap === "mengirim"}
                  className="min-h-10 rounded-full border border-destructive px-4 text-sm font-medium text-destructive disabled:opacity-50"
                >
                  {member.user_id === currentUserId ? "Keluar" : "Keluarkan"}
                </button>
              ) : null}
            </li>
          ))}
        </ul>
      </section>

      {status.tahap === "galat" ? (
        <p role="alert" className="text-sm text-destructive">
          {status.pesan}
        </p>
      ) : null}
      {status.tahap === "berhasil" ? (
        <p role="status" className="text-sm text-primary">
          {status.pesan}
        </p>
      ) : null}
    </section>
  );
}
