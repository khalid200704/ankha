import Link from "next/link";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { isAuthSessionMissingError } from "@supabase/supabase-js";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { CircleCreateForm } from "./CircleCreateForm";

export default function SirkelPage() {
  return (
    <Suspense
      fallback={
        <main className="mx-auto max-w-3xl p-6">
          <p>Memuat sirkel...</p>
        </main>
      }
    >
      <DaftarSirkel />
    </Suspense>
  );
}

async function DaftarSirkel() {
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
    .from("circle_members")
    .select("circle_id")
    .eq("user_id", user.id)
    .eq("status", "aktif");
  if (membershipError)
    throw new Error("Keanggotaan sirkel tidak dapat dimuat.");
  const circleIds = (memberships ?? []).map((member) => member.circle_id);
  const { data: circles, error: circlesError } =
    circleIds.length > 0
      ? await supabase
          .from("circles")
          .select("id, nama, creator_id")
          .in("id", circleIds)
          .order("created_at", { ascending: false })
      : { data: [], error: null };
  if (circlesError) throw new Error("Daftar sirkel tidak dapat dimuat.");

  return (
    <main className="mx-auto min-h-screen w-full max-w-3xl p-4 pb-10 sm:p-6">
      <header>
        <h1 className="text-[26px] font-bold">Sirkel</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Kelompok kecil untuk membagi biaya dan mencatat pelunasan.
        </p>
      </header>
      <CircleCreateForm />
      {circles.length === 0 ? (
        <section className="mt-5 rounded-[20px] border border-border bg-card p-5">
          <p className="text-sm text-muted-foreground">
            Anda belum bergabung dengan sirkel. Buat sirkel baru atau buka
            tautan undangan.
          </p>
        </section>
      ) : (
        <ul className="mt-5 grid gap-3 sm:grid-cols-2">
          {circles.map((circle) => (
            <li key={circle.id}>
              <Link
                href={`/sirkel/${circle.id}`}
                className="block rounded-[20px] border border-border bg-card p-5 hover:border-input"
              >
                <span className="block text-lg font-semibold">
                  {circle.nama}
                </span>
                <span className="mt-1 block text-sm text-muted-foreground">
                  {circle.creator_id === user.id ? "Admin" : "Anggota"}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
      <Link
        href="/beranda"
        className="mt-6 inline-flex min-h-11 items-center text-sm font-medium text-muted-foreground hover:underline"
      >
        Kembali ke beranda
      </Link>
    </main>
  );
}
