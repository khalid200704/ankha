"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { parseRupiah } from "@/lib/format/format-rupiah";

type Member = { user_id: string; nama: string };
type Transaction = {
  id: string;
  nominal: number;
  tanggal: string;
  catatan: string | null;
};
type Props = {
  circleId: string;
  members: Member[];
  transactions: Transaction[];
};

export function CircleSplitForm({ circleId, members, transactions }: Props) {
  const router = useRouter();
  const [transactionId, setTransactionId] = useState("");
  const [judul, setJudul] = useState("");
  const [mode, setMode] = useState<"rata" | "manual">("rata");
  const [participantIds, setParticipantIds] = useState<string[]>([]);
  const [amounts, setAmounts] = useState<Record<string, string>>({});
  const [status, setStatus] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const transaction = transactions.find((item) => item.id === transactionId);
  const equalShares = useMemo(() => {
    if (!transaction || participantIds.length === 0) return {};
    const each = Math.floor(transaction.nominal / participantIds.length);
    const remainder = transaction.nominal % participantIds.length;
    return participantIds.reduce<Record<string, number>>(
      (result, userId, index) => {
        result[userId] = each + (index < remainder ? 1 : 0);
        return result;
      },
      {},
    );
  }, [participantIds, transaction]);
  const shares = participantIds.map((userId) => ({
    user_id: userId,
    nominal:
      mode === "rata"
        ? (equalShares[userId] ?? 0)
        : (parseRupiah(amounts[userId] ?? "") ?? 0),
  }));
  const allocated = shares.reduce((sum, share) => sum + share.nominal, 0);

  function toggleParticipant(userId: string) {
    setParticipantIds((current) =>
      current.includes(userId)
        ? current.filter((id) => id !== userId)
        : [...current, userId],
    );
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setStatus(null);
    if (!transaction || participantIds.length === 0) {
      setStatus("Pilih transaksi dan setidaknya satu anggota.");
      return;
    }
    if (allocated !== transaction.nominal) {
      setStatus("Total pembagian harus sama dengan total transaksi.");
      return;
    }
    setLoading(true);
    try {
      const response = await fetch("/api/splits", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          circle_id: circleId,
          transaction_id: transaction.id,
          judul: judul.trim(),
          shares,
        }),
      });
      if (!response.ok) {
        setStatus("Split belum tersimpan. Periksa data dan coba lagi.");
        return;
      }
      setTransactionId("");
      setJudul("");
      setParticipantIds([]);
      setAmounts({});
      router.refresh();
    } catch {
      setStatus("Koneksi terputus. Silakan coba lagi.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <form
      onSubmit={submit}
      className="rounded-[20px] border border-border bg-card p-5"
    >
      <h2 className="text-lg font-semibold">Buat split bill</h2>
      {transactions.length === 0 ? (
        <p className="mt-2 text-sm text-muted-foreground">
          Belum ada transaksi pengeluaran pribadi yang bisa dibagi. Catat
          transaksi terlebih dahulu.
        </p>
      ) : (
        <>
          <label className="mt-3 grid gap-1 text-sm font-medium">
            Transaksi pengeluaran
            <select
              required
              value={transactionId}
              onChange={(event) => {
                const selected = transactions.find(
                  (item) => item.id === event.target.value,
                );
                setTransactionId(event.target.value);
                setJudul(selected?.catatan?.trim() ?? "");
              }}
              className="min-h-12 rounded-xl border border-input bg-card px-3 text-base"
            >
              <option value="">Pilih transaksi</option>
              {transactions.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.tanggal} · {item.catatan || "Pengeluaran"} ·{" "}
                  {item.nominal.toLocaleString("id-ID")}
                </option>
              ))}
            </select>
          </label>
          {transaction ? (
            <p className="mt-2 text-sm text-muted-foreground">
              Total transaksi: {transaction.nominal.toLocaleString("id-ID")}
            </p>
          ) : null}
          <label className="mt-3 grid gap-1 text-sm font-medium">
            Nama biaya
            <input
              required
              maxLength={100}
              value={judul}
              onChange={(event) => setJudul(event.target.value)}
              className="min-h-12 rounded-xl border border-input bg-card px-3 text-base"
            />
          </label>
          <fieldset className="mt-4">
            <legend className="text-sm font-medium">Peserta</legend>
            <ul className="mt-2 grid gap-2 sm:grid-cols-2">
              {members.map((member) => (
                <li key={member.user_id}>
                  <label className="flex min-h-10 items-center gap-2 text-sm">
                    <input
                      type="checkbox"
                      checked={participantIds.includes(member.user_id)}
                      onChange={() => toggleParticipant(member.user_id)}
                      className="size-4 accent-primary"
                    />
                    {member.nama}
                  </label>
                </li>
              ))}
            </ul>
          </fieldset>
          <label className="mt-3 grid gap-1 text-sm font-medium">
            Cara membagi
            <select
              value={mode}
              onChange={(event) =>
                setMode(event.target.value === "manual" ? "manual" : "rata")
              }
              className="min-h-12 rounded-xl border border-input bg-card px-3 text-base"
            >
              <option value="rata">Bagi rata</option>
              <option value="manual">Atur nominal per orang</option>
            </select>
          </label>
          {participantIds.map((userId) => {
            const member = members.find((item) => item.user_id === userId);
            return (
              <label
                key={userId}
                className="mt-3 grid gap-1 text-sm font-medium"
              >
                {member?.nama}
                <input
                  required
                  readOnly={mode === "rata"}
                  inputMode="numeric"
                  value={
                    mode === "rata"
                      ? String(equalShares[userId] ?? 0)
                      : (amounts[userId] ?? "")
                  }
                  onChange={(event) =>
                    setAmounts((current) => ({
                      ...current,
                      [userId]: event.target.value.replace(/[^\d]/g, ""),
                    }))
                  }
                  className="min-h-12 rounded-xl border border-input bg-card px-3 text-base read-only:bg-muted"
                />
              </label>
            );
          })}
          <p className="mt-3 text-sm">
            Total dibagi: {allocated.toLocaleString("id-ID")}
            {transaction && allocated !== transaction.nominal
              ? " · belum sesuai total transaksi"
              : ""}
          </p>
          <button
            type="submit"
            disabled={
              loading || !transaction || allocated !== transaction.nominal
            }
            className="mt-3 min-h-11 rounded-full bg-primary px-5 text-sm font-semibold text-primary-foreground disabled:opacity-50"
          >
            {loading ? "Menyimpan..." : "Simpan split"}
          </button>
        </>
      )}
      {status ? (
        <p role="alert" className="mt-3 text-sm text-destructive">
          {status}
        </p>
      ) : null}
    </form>
  );
}
