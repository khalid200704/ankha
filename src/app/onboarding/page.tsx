import { Suspense } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getSafeAuthReturnPath } from "@/lib/auth/return-path";
import { PesanOnboarding } from "./PesanOnboarding";
import { MigrasiDraftTamu } from "./MigrasiDraftTamu";

type PageProps = {
  searchParams: Promise<{ next?: string | string[] }>;
};

export default function OnboardingPage(props: PageProps) {
  return (
    <Suspense fallback={<OnboardingFallback />}>
      <FormNama {...props} />
    </Suspense>
  );
}

async function FormNama({ searchParams }: PageProps) {
  await connection();
  const params = await searchParams;
  const next = getSafeAuthReturnPath(
    Array.isArray(params.next) ? null : (params.next ?? null),
  );
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError || !user) {
    redirect("/masuk");
  }

  const { data: profil, error: profileError } = await supabase
    .from("profiles")
    .select("display_name")
    .eq("user_id", user.id)
    .maybeSingle();

  if (profileError) {
    throw new Error("Profil tidak dapat dimuat.");
  }

  if (profil?.display_name) {
    redirect(next ?? "/onboarding/undangan");
  }

  return (
    <main className="mx-auto flex min-h-screen max-w-lg items-center justify-center p-6">
      <section className="w-full rounded-[20px] border border-border bg-card p-8 shadow-[0_4px_12px_rgba(0,0,0,0.05)]">
        <p className="text-[12px] font-medium text-muted-foreground">
          Langkah 1 dari 2
        </p>
        <h1 className="mt-2 text-[26px] font-bold">Kenalan dulu</h1>
        <p className="mt-2 text-[16px] text-muted-foreground">
          Nama ini akan ditampilkan kepada anggota keluarga di Ankha.
        </p>

        <Suspense fallback={null}>
          <PesanOnboarding />
        </Suspense>
        <MigrasiDraftTamu />

        <form action="/api/onboarding" method="post" className="mt-6 space-y-4">
          {next ? <input type="hidden" name="next" value={next} /> : null}
          <div>
            <label
              htmlFor="displayName"
              className="mb-2 block text-[14px] font-medium"
            >
              Nama tampilan
            </label>
            <input
              id="displayName"
              name="displayName"
              type="text"
              autoComplete="nickname"
              maxLength={40}
              required
              className="min-h-11 w-full rounded-[12px] border border-input bg-card px-4 text-[16px] outline-none focus-visible:ring-2 focus-visible:ring-ring"
            />
          </div>
          <button
            type="submit"
            className="min-h-11 w-full rounded-[9999px] bg-primary px-6 text-[16px] font-semibold text-primary-foreground hover:bg-primary/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            Lanjut
          </button>
        </form>

        <form
          action="/api/auth/signout"
          method="post"
          className="mt-4 text-center"
        >
          <button
            type="submit"
            className="text-[14px] font-medium text-muted-foreground hover:underline"
          >
            Keluar
          </button>
        </form>
      </section>
    </main>
  );
}

function OnboardingFallback() {
  return (
    <main className="mx-auto flex min-h-screen max-w-lg items-center justify-center p-6">
      <p className="text-[16px] text-muted-foreground">Memuat profil...</p>
    </main>
  );
}
