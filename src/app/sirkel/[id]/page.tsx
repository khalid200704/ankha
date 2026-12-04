import Link from "next/link";
import { Suspense } from "react";
import { notFound, redirect } from "next/navigation";
import { connection } from "next/server";
import { isAuthSessionMissingError } from "@supabase/supabase-js";
import { formatRupiah } from "@/lib/format/format-rupiah";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { CircleActions } from "../CircleActions";
import { CircleSplitForm } from "./CircleSplitForm";
import { SplitSettlement } from "./SplitSettlement";

type PageProps = { params: Promise<{ id: string }> };

export default function DetailSirkelPage(props: PageProps) {
  return (
    <Suspense
      fallback={
        <main className="mx-auto max-w-3xl p-6">
          <p>Memuat sirkel...</p>
        </main>
      }
    >
      <DetailSirkel {...props} />
    </Suspense>
  );
}

async function DetailSirkel({ params }: PageProps) {
  await connection();
  const { id } = await params;
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();
  if (userError && !isAuthSessionMissingError(userError)) {
    throw new Error("Status login tidak dapat dimuat.");
  }
  if (!user) redirect("/masuk");

  const { data: circle, error: circleError } = await supabase
    .from("circles")
    .select("id, nama, creator_id")
    .eq("id", id)
    .maybeSingle();
  if (circleError) throw new Error("Sirkel tidak dapat dimuat.");
  if (!circle) notFound();

  const [membersResult, splitsResult, transactionsResult] = await Promise.all([
    supabase
      .from("circle_members")
      .select("circle_id, user_id, peran, status")
      .eq("circle_id", id)
      .eq("status", "aktif")
      .order("joined_at"),
    supabase
      .from("splits")
      .select("id, transaction_id, judul, total, created_at")
      .eq("circle_id", id)
      .order("created_at", { ascending: false }),
    supabase
      .from("transactions")
      .select("id, nominal, tanggal, catatan")
      .eq("owner_id", user.id)
      .eq("tipe", "keluar")
      .is("split_id", null)
      .order("tanggal", { ascending: false })
      .limit(100),
  ]);
  if (membersResult.error || splitsResult.error || transactionsResult.error) {
    throw new Error("Rincian sirkel tidak dapat dimuat.");
  }

  const memberIds = (membersResult.data ?? []).map((member) => member.user_id);
  const { data: profiles, error: profilesError } = await supabase
    .from("profiles")
    .select("user_id, display_name")
    .in("user_id", memberIds);
  if (profilesError) throw new Error("Nama anggota sirkel tidak dapat dimuat.");
  const memberNames = new Map(
    (profiles ?? []).map((profile) => [
      profile.user_id,
      profile.display_name?.trim() || "Anggota Ankha",
    ]),
  );
  const members = (membersResult.data ?? []).map((member) => ({
    ...member,
    nama: memberNames.get(member.user_id) ?? "Anggota Ankha",
  }));
  const splits = splitsResult.data ?? [];
  const splitIds = splits.map((split) => split.id);
  const { data: shares, error: sharesError } =
    splitIds.length > 0
      ? await supabase
          .from("split_shares")
          .select("id, split_id, user_id, nominal, lunas_at")
          .in("split_id", splitIds)
      : { data: [], error: null };
  if (sharesError) throw new Error("Pembagian tagihan tidak dapat dimuat.");

  return (
    <main className="mx-auto min-h-screen w-full max-w-4xl p-4 pb-10 sm:p-6">
      <Link
        href="/sirkel"
        className="text-sm font-medium text-muted-foreground hover:underline"
      >
        Kembali ke sirkel
      </Link>
      <header className="mt-3">
        <h1 className="text-[26px] font-bold">{circle.nama}</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Catat pembagian biaya, lalu tandai pelunasan setelah dibayar di luar
          aplikasi.
        </p>
      </header>

      <div className="mt-5 grid gap-5 lg:grid-cols-2">
        <CircleActions
          circleId={circle.id}
          isAdmin={circle.creator_id === user.id}
        />
        <section className="rounded-[20px] border border-border bg-card p-5">
          <h2 className="text-lg font-semibold">Anggota ({members.length})</h2>
          <ul className="mt-2 divide-y divide-border">
            {members.map((member) => (
              <li
                key={member.user_id}
                className="flex items-center justify-between gap-3 py-3 text-sm"
              >
                <span>{member.nama}</span>
                <span className="text-muted-foreground">
                  {member.peran === "admin" ? "Admin" : "Anggota"}
                </span>
              </li>
            ))}
          </ul>
        </section>
      </div>

      <section className="mt-5 rounded-[20px] border border-border bg-card p-5">
        <h2 className="text-lg font-semibold">Split bill</h2>
        {splits.length === 0 ? (
          <p className="mt-2 text-sm text-muted-foreground">
            Belum ada biaya yang dibagi dalam sirkel ini.
          </p>
        ) : (
          <ul className="mt-3 grid gap-4">
            {splits.map((split) => (
              <li
                key={split.id}
                className="rounded-xl border border-border p-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h3 className="font-semibold">{split.judul}</h3>
                    <p className="mt-1 text-sm text-muted-foreground">
                      Total {formatRupiah(split.total)} ·{" "}
                      {new Intl.DateTimeFormat("id-ID", {
                        dateStyle: "medium",
                        timeZone: "Asia/Jakarta",
                      }).format(new Date(split.created_at))}
                    </p>
                  </div>
                </div>
                <ul className="mt-3 divide-y divide-border">
                  {(shares ?? [])
                    .filter((share) => share.split_id === split.id)
                    .map((share) => (
                      <li
                        key={share.id}
                        className="flex flex-wrap items-center justify-between gap-3 py-3"
                      >
                        <span className="text-sm">
                          {share.user_id
                            ? (memberNames.get(share.user_id) ??
                              "Anggota yang keluar")
                            : "Pengguna yang sudah keluar"}
                          {" · "}
                          {formatRupiah(share.nominal)}
                          <span className="ml-2 text-muted-foreground">
                            {share.lunas_at ? "Lunas" : "Belum lunas"}
                          </span>
                        </span>
                        {share.user_id === user.id ? (
                          <SplitSettlement
                            splitId={split.id}
                            settledAt={share.lunas_at}
                          />
                        ) : null}
                      </li>
                    ))}
                </ul>
              </li>
            ))}
          </ul>
        )}
      </section>

      <div className="mt-5">
        <CircleSplitForm
          circleId={circle.id}
          members={members.map((member) => ({
            user_id: member.user_id,
            nama: member.nama,
          }))}
          transactions={transactionsResult.data ?? []}
        />
      </div>
    </main>
  );
}
