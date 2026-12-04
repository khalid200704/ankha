import Link from "next/link";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { isAuthSessionMissingError } from "@supabase/supabase-js";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { formatRupiah } from "@/lib/format/format-rupiah";

export default function TargetPage() {
  return (
    <Suspense
      fallback={
        <main className="mx-auto max-w-3xl p-6">
          <p>Memuat target...</p>
        </main>
      }
    >
      <DaftarTarget />
    </Suspense>
  );
}

async function DaftarTarget() {
  await connection();
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();
  if (userError && !isAuthSessionMissingError(userError)) {
    throw new Error("Status login tidak dapat dimuat.");
  }
  if (!user) redirect("/masuk");

  const { data: memberships, error: membershipError } = await supabase
    .from("goal_members")
    .select("goal_id")
    .eq("user_id", user.id)
    .eq("status", "aktif");
  if (membershipError)
    throw new Error("Keanggotaan target tidak dapat dimuat.");

  const goalIds = (memberships ?? []).map((membership) => membership.goal_id);
  const [goalsResult, sharedSummariesResult] = await Promise.all([
    goalIds.length > 0
      ? supabase
          .from("goals")
          .select("id, nama, nominal_target, jenis, tanggal_target")
          .in("id", goalIds)
          .eq("aktif", true)
          .order("created_at", { ascending: false })
      : Promise.resolve({ data: [], error: null }),
    supabase.rpc("get_shared_private_goal_summaries"),
  ]);
  const { data: goals, error: goalsError } = goalsResult;
  if (goalsError) throw new Error("Daftar target tidak dapat dimuat.");
  if (sharedSummariesResult.error) {
    throw new Error("Ringkasan target yang dibagikan tidak dapat dimuat.");
  }

  const { data: contributions, error: contributionError } =
    goalIds.length > 0
      ? await supabase
          .from("goal_contributions")
          .select("goal_id, nominal")
          .in("goal_id", goalIds)
      : { data: [], error: null };
  if (contributionError) throw new Error("Progres target tidak dapat dimuat.");

  const progress = new Map<string, number>();
  for (const contribution of contributions ?? []) {
    progress.set(
      contribution.goal_id,
      (progress.get(contribution.goal_id) ?? 0) + contribution.nominal,
    );
  }

  return (
    <main className="mx-auto min-h-screen w-full max-w-3xl p-4 pb-10 sm:p-6">
      <header className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-[26px] font-bold">Target</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Simpan progres bersama, pribadi, dan tagihan rutin.
          </p>
        </div>
        <Link
          href="/target/buat"
          className="inline-flex min-h-11 items-center justify-center rounded-full bg-primary px-5 text-sm font-semibold text-primary-foreground"
        >
          Buat target
        </Link>
      </header>
      {goals.length === 0 ? (
        <section className="mt-6 rounded-[20px] border border-border bg-card p-6">
          <h2 className="text-lg font-semibold">Belum ada target</h2>
          <p className="mt-2 text-sm text-muted-foreground">
            Buat target pertama untuk mulai mencatat progres tabungan.
          </p>
        </section>
      ) : (
        <ul className="mt-6 grid gap-4">
          {goals.map((goal) => {
            const amount = progress.get(goal.id) ?? 0;
            const percentage =
              goal.nominal_target > 0
                ? Math.min(
                    100,
                    Math.round((amount / goal.nominal_target) * 100),
                  )
                : 0;
            return (
              <li key={goal.id}>
                <Link
                  href={`/target/${goal.id}`}
                  className="block rounded-[20px] border border-border bg-card p-5 hover:border-input"
                >
                  <div className="flex items-start justify-between gap-3">
                    <span>
                      <span className="block text-lg font-semibold">
                        {goal.nama}
                      </span>
                      <span className="mt-1 block text-sm text-muted-foreground">
                        {goal.jenis === "bersama"
                          ? "Target bersama"
                          : goal.jenis === "pribadi"
                            ? "Target pribadi"
                            : "Tagihan rutin"}
                        {goal.tanggal_target
                          ? ` · target ${goal.tanggal_target}`
                          : ""}
                      </span>
                    </span>
                    <span className="shrink-0 text-sm font-semibold text-muted-foreground">
                      {percentage}%
                    </span>
                  </div>
                  <progress
                    className="mt-4 h-2 w-full accent-secondary"
                    max={100}
                    value={percentage}
                    aria-label={`${goal.nama}: ${percentage} persen terkumpul`}
                  />
                  <span className="mt-2 block text-sm text-muted-foreground">
                    {formatRupiah(amount)} dari{" "}
                    {formatRupiah(goal.nominal_target)}
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
      {(sharedSummariesResult.data ?? []).length > 0 ? (
        <section className="mt-6 rounded-[20px] border border-border bg-card p-5">
          <h2 className="text-lg font-semibold">Ringkasan yang dibagikan</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Anda hanya dapat melihat nama target dan persentase progres.
          </p>
          <ul className="mt-3 grid gap-3 sm:grid-cols-2">
            {sharedSummariesResult.data?.map((summary) => (
              <li
                key={summary.goal_id}
                className="rounded-xl border border-border p-4"
              >
                <p className="font-medium">{summary.nama}</p>
                <p className="mt-2 text-sm text-muted-foreground">
                  Progres {summary.progres_persen}%
                </p>
                <progress
                  className="mt-2 h-2 w-full accent-secondary"
                  max={100}
                  value={summary.progres_persen}
                  aria-label={`${summary.nama}: ${summary.progres_persen} persen progres`}
                />
              </li>
            ))}
          </ul>
        </section>
      ) : null}
      <Link
        href="/beranda"
        className="mt-6 inline-flex min-h-11 items-center text-sm font-medium text-muted-foreground hover:underline"
      >
        Kembali ke beranda
      </Link>
    </main>
  );
}
