import Link from "next/link";
import { Suspense } from "react";
import { notFound, redirect } from "next/navigation";
import { connection } from "next/server";
import { isAuthSessionMissingError } from "@supabase/supabase-js";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { formatRupiah } from "@/lib/format/format-rupiah";
import { GoalActions } from "../GoalActions";

type PageProps = {
  params: Promise<{ id: string }>;
};

function tanggalJakarta() {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  const year = parts.find((part) => part.type === "year")?.value;
  const month = parts.find((part) => part.type === "month")?.value;
  const day = parts.find((part) => part.type === "day")?.value;
  return `${year}-${month}-${day}`;
}

export default function DetailTargetPage(props: PageProps) {
  return (
    <Suspense
      fallback={
        <main className="mx-auto max-w-3xl p-6">
          <p>Memuat detail target...</p>
        </main>
      }
    >
      <DetailTarget {...props} />
    </Suspense>
  );
}

async function DetailTarget({ params }: PageProps) {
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

  const { data: goal, error: goalError } = await supabase
    .from("goals")
    .select(
      "id, nama, nominal_target, tanggal_target, jenis, nominal_siklus, hari_jatuh_tempo, aktif, creator_id",
    )
    .eq("id", id)
    .maybeSingle();
  if (goalError) throw new Error("Target tidak dapat dimuat.");
  if (!goal) notFound();

  let shareChoices: { user_id: string; nama: string }[] = [];
  let sharedRecipientId: string | null = null;
  if (goal.jenis === "pribadi" && goal.creator_id === user.id) {
    const [familyGoalsResult, sharingResult] = await Promise.all([
      supabase
        .from("goals")
        .select("id")
        .in("jenis", ["bersama", "rutin"])
        .eq("aktif", true),
      supabase
        .from("goal_sharing")
        .select("recipient_id, aktif")
        .eq("goal_id", id)
        .maybeSingle(),
    ]);
    if (familyGoalsResult.error || sharingResult.error) {
      throw new Error("Izin ringkasan target tidak dapat dimuat.");
    }
    const familyGoalIds = (familyGoalsResult.data ?? []).map(
      (familyGoal) => familyGoal.id,
    );
    if (familyGoalIds.length > 0) {
      const { data: familyMembers, error: familyMembersError } = await supabase
        .from("goal_members")
        .select("user_id")
        .in("goal_id", familyGoalIds)
        .eq("status", "aktif")
        .neq("user_id", user.id);
      if (familyMembersError) {
        throw new Error("Daftar anggota keluarga tidak dapat dimuat.");
      }
      const familyMemberIds = [
        ...new Set((familyMembers ?? []).map((member) => member.user_id)),
      ];
      if (familyMemberIds.length > 0) {
        const { data: familyProfiles, error: familyProfilesError } =
          await supabase
            .from("profiles")
            .select("user_id, display_name")
            .in("user_id", familyMemberIds);
        if (familyProfilesError) {
          throw new Error("Nama anggota keluarga tidak dapat dimuat.");
        }
        shareChoices = (familyProfiles ?? []).map((profile) => ({
          user_id: profile.user_id,
          nama: profile.display_name?.trim() || "Anggota Ankha",
        }));
      }
    }
    sharedRecipientId = sharingResult.data?.aktif
      ? sharingResult.data.recipient_id
      : null;
  }

  const [
    membersResult,
    contributionsResult,
    withdrawalsResult,
    deletionsResult,
    cyclesResult,
  ] = await Promise.all([
    supabase
      .from("goal_members")
      .select("goal_id, user_id, peran, status")
      .eq("goal_id", id)
      .order("joined_at"),
    supabase
      .from("goal_contributions")
      .select("id, user_id, cycle_id, nominal, catatan, jenis, created_at")
      .eq("goal_id", id)
      .order("created_at", { ascending: false }),
    supabase
      .from("goal_withdrawals")
      .select("id, nominal, alasan, status, suara_dibutuhkan")
      .eq("goal_id", id)
      .order("created_at", { ascending: false }),
    supabase
      .from("goal_delete_requests")
      .select("id, status, suara_dibutuhkan")
      .eq("goal_id", id)
      .order("created_at", { ascending: false }),
    goal.jenis === "rutin"
      ? supabase
          .from("goal_cycles")
          .select("id, periode_mulai, periode_selesai, nominal")
          .eq("goal_id", id)
          .order("periode_mulai", { ascending: false })
          .limit(12)
      : Promise.resolve({ data: [], error: null }),
  ]);

  if (
    membersResult.error ||
    contributionsResult.error ||
    withdrawalsResult.error ||
    deletionsResult.error ||
    cyclesResult.error
  ) {
    throw new Error("Rincian target tidak dapat dimuat.");
  }

  const memberIds = (membersResult.data ?? []).map((member) => member.user_id);
  const { data: profiles, error: profilesError } = await supabase
    .from("profiles")
    .select("user_id, display_name")
    .in("user_id", memberIds);
  if (profilesError) throw new Error("Nama anggota target tidak dapat dimuat.");
  const profileNames = new Map(
    (profiles ?? []).map((profile) => [
      profile.user_id,
      profile.display_name?.trim() || "Anggota Ankha",
    ]),
  );
  const members = (membersResult.data ?? []).map((member) => ({
    ...member,
    nama: profileNames.get(member.user_id) ?? "Anggota Ankha",
  }));
  const contributions = contributionsResult.data ?? [];
  const total = contributions.reduce(
    (sum, contribution) => sum + contribution.nominal,
    0,
  );
  const percentage =
    goal.nominal_target > 0
      ? Math.min(100, Math.round((total / goal.nominal_target) * 100))
      : 0;
  const withdrawalIds = (withdrawalsResult.data ?? []).map(
    (withdrawal) => withdrawal.id,
  );
  const deletionIds = (deletionsResult.data ?? []).map((request) => request.id);
  const [withdrawalVotes, deletionVotes] = await Promise.all([
    withdrawalIds.length > 0
      ? supabase
          .from("goal_votes")
          .select("withdrawal_id, suara, user_id")
          .in("withdrawal_id", withdrawalIds)
      : Promise.resolve({ data: [], error: null }),
    deletionIds.length > 0
      ? supabase
          .from("goal_delete_votes")
          .select("request_id, suara, user_id")
          .in("request_id", deletionIds)
      : Promise.resolve({ data: [], error: null }),
  ]);
  if (withdrawalVotes.error || deletionVotes.error) {
    throw new Error("Suara anggota tidak dapat dimuat.");
  }

  const cycles = cyclesResult.data ?? [];
  const today = tanggalJakarta();
  const activeCycle =
    goal.jenis === "rutin"
      ? cycles.find(
          (cycle) =>
            cycle.periode_mulai <= today && cycle.periode_selesai > today,
        )
      : undefined;
  const activeCycleContributions = activeCycle
    ? contributions.filter(
        (contribution) => contribution.cycle_id === activeCycle.id,
      )
    : [];
  const activeCyclePaid = activeCycleContributions.reduce(
    (sum, contribution) => sum + contribution.nominal,
    0,
  );
  const activeCycleContributors = new Set(
    activeCycleContributions
      .filter((contribution) => contribution.nominal > 0)
      .map((contribution) => contribution.user_id)
      .filter((userId): userId is string => userId !== null),
  );
  const activeMembers = members.filter((member) => member.status === "aktif");
  const withdrawals = (withdrawalsResult.data ?? []).map((withdrawal) => ({
    ...withdrawal,
    suara_saya:
      withdrawalVotes.data?.find(
        (vote) =>
          vote.withdrawal_id === withdrawal.id && vote.user_id === user.id,
      )?.suara ?? null,
  }));
  const deletionRequests = (deletionsResult.data ?? []).map((request) => ({
    ...request,
    suara_saya:
      deletionVotes.data?.find(
        (vote) => vote.request_id === request.id && vote.user_id === user.id,
      )?.suara ?? null,
  }));

  return (
    <main className="mx-auto min-h-screen w-full max-w-3xl p-4 pb-10 sm:p-6">
      <Link
        href="/target"
        className="text-sm font-medium text-muted-foreground hover:underline"
      >
        Kembali ke target
      </Link>
      <section className="mt-4 rounded-[20px] border border-border bg-card p-5 sm:p-6">
        <p className="text-sm text-muted-foreground">
          {goal.jenis === "bersama"
            ? "Target bersama"
            : goal.jenis === "pribadi"
              ? "Target pribadi"
              : "Tagihan rutin"}
          {!goal.aktif ? " · nonaktif" : ""}
        </p>
        <h1 className="mt-1 text-[26px] font-bold">{goal.nama}</h1>
        {goal.tanggal_target ? (
          <p className="mt-1 text-sm text-muted-foreground">
            Tanggal target {goal.tanggal_target}
          </p>
        ) : null}
        <p className="mt-5 text-lg font-semibold tabular-nums">
          {formatRupiah(total)} dari {formatRupiah(goal.nominal_target)}
        </p>
        <progress
          className="mt-3 h-2 w-full accent-secondary"
          max={100}
          value={percentage}
          aria-label={`${goal.nama}: ${percentage} persen terkumpul`}
        />
        <p className="mt-1 text-sm text-muted-foreground">
          {percentage}% terkumpul
        </p>
        {goal.jenis === "rutin" ? (
          <div className="mt-4 rounded-xl bg-background p-4 text-sm">
            <p>
              Siklus bulanan: {formatRupiah(goal.nominal_siklus ?? 0)} · jatuh
              tempo tanggal {goal.hari_jatuh_tempo}
            </p>
            <p className="mt-1">
              {activeCycle
                ? `Periode ${activeCycle.periode_mulai} sampai ${activeCycle.periode_selesai} · terkumpul ${formatRupiah(activeCyclePaid)} dari ${formatRupiah(activeCycle.nominal)}`
                : "Siklus bulan ini belum tersedia."}
            </p>
            {activeCycle ? (
              <p className="mt-2">
                {activeMembers
                  .filter(
                    (member) => !activeCycleContributors.has(member.user_id),
                  )
                  .map((member) => member.nama).length > 0
                  ? `Belum mencatat setoran: ${activeMembers
                      .filter(
                        (member) =>
                          !activeCycleContributors.has(member.user_id),
                      )
                      .map((member) => member.nama)
                      .join(", ")}`
                  : "Semua anggota sudah mencatat setoran untuk siklus ini."}
              </p>
            ) : null}
          </div>
        ) : null}
      </section>

      {goal.aktif ? (
        <GoalActions
          goalId={goal.id}
          jenis={goal.jenis}
          nominalTarget={goal.nominal_target}
          currentUserId={user.id}
          cycleId={activeCycle?.id ?? null}
          shareChoices={shareChoices}
          sharedRecipientId={sharedRecipientId}
          members={members}
          withdrawals={withdrawals}
          deletionRequests={deletionRequests}
        />
      ) : null}

      {goal.jenis === "rutin" ? (
        <section className="mt-6 rounded-[20px] border border-border bg-card p-5">
          <h2 className="text-lg font-semibold">Riwayat siklus</h2>
          {cycles.length === 0 ? (
            <p className="mt-3 text-sm text-muted-foreground">
              Belum ada siklus tagihan.
            </p>
          ) : (
            <ul className="mt-3 divide-y divide-border">
              {cycles.map((cycle) => {
                const cycleContributions = contributions.filter(
                  (contribution) => contribution.cycle_id === cycle.id,
                );
                const cyclePaid = cycleContributions.reduce(
                  (sum, contribution) => sum + contribution.nominal,
                  0,
                );
                const paidMemberIds = new Set(
                  cycleContributions
                    .filter((contribution) => contribution.nominal > 0)
                    .map((contribution) => contribution.user_id),
                );
                const missingMembers = activeMembers.filter(
                  (member) => !paidMemberIds.has(member.user_id),
                );
                return (
                  <li key={cycle.id} className="py-3">
                    <p className="font-medium">
                      {cycle.periode_mulai} – {cycle.periode_selesai}
                    </p>
                    <p className="mt-1 text-sm text-muted-foreground">
                      {formatRupiah(cyclePaid)} dari{" "}
                      {formatRupiah(cycle.nominal)}
                      {" · "}
                      {missingMembers.length > 0
                        ? `Belum setor: ${missingMembers
                            .map((member) => member.nama)
                            .join(", ")}`
                        : "Semua anggota sudah setor"}
                    </p>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      ) : null}

      <section className="mt-6 rounded-[20px] border border-border bg-card p-5">
        <h2 className="text-lg font-semibold">Riwayat setoran</h2>
        {contributions.length === 0 ? (
          <p className="mt-3 text-sm text-muted-foreground">
            Belum ada setoran.
          </p>
        ) : (
          <ul className="mt-3 divide-y divide-border">
            {contributions.map((contribution) => (
              <li
                key={contribution.id}
                className="flex items-start justify-between gap-4 py-3"
              >
                <span>
                  <span className="block text-sm font-medium">
                    {contribution.user_id
                      ? (profileNames.get(contribution.user_id) ??
                        "Anggota yang sudah keluar")
                      : "Pengguna yang sudah keluar"}
                  </span>
                  <span className="mt-1 block text-xs text-muted-foreground">
                    {new Intl.DateTimeFormat("id-ID", {
                      dateStyle: "medium",
                      timeStyle: "short",
                      timeZone: "Asia/Jakarta",
                    }).format(new Date(contribution.created_at))}
                    {contribution.catatan ? ` · ${contribution.catatan}` : ""}
                  </span>
                </span>
                <span
                  className={`shrink-0 text-sm font-semibold tabular-nums ${
                    contribution.nominal < 0 ? "text-red-700" : "text-primary"
                  }`}
                >
                  {contribution.nominal < 0 ? "−" : "+"}
                  {formatRupiah(Math.abs(contribution.nominal))}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  );
}
