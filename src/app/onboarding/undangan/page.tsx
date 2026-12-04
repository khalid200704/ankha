import Link from "next/link";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { MigrasiDraftTamu } from "../MigrasiDraftTamu";

export default function OnboardingInvitationPage() {
  return (
    <Suspense
      fallback={
        <main className="mx-auto flex min-h-screen max-w-lg items-center justify-center p-6">
          <p className="text-[16px] text-muted-foreground">Memuat profil...</p>
        </main>
      }
    >
      <Invitation />
    </Suspense>
  );
}

async function Invitation() {
  await connection();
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

  if (!profil?.display_name) {
    redirect("/onboarding");
  }

  return (
    <main className="mx-auto flex min-h-screen max-w-lg items-center justify-center p-6">
      <section className="w-full rounded-[20px] border border-border bg-card p-8 shadow-[0_4px_12px_rgba(0,0,0,0.05)]">
        <p className="text-[12px] font-medium text-muted-foreground">
          Langkah 2 dari 2
        </p>
        <h1 className="mt-2 text-[26px] font-bold">Undang keluarga</h1>
        <p className="mt-2 text-[16px] text-muted-foreground">
          Buat target bersama terlebih dahulu, lalu bagikan tautan undangan
          kepada keluarga Anda.
        </p>
        <MigrasiDraftTamu />
        <Link
          href="/target/buat"
          className="mt-6 flex min-h-11 w-full items-center justify-center rounded-[9999px] bg-primary px-6 text-[16px] font-semibold text-primary-foreground hover:bg-primary/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        >
          Buat target
        </Link>
        <Link
          href="/"
          className="mt-3 flex min-h-11 w-full items-center justify-center rounded-[9999px] border border-input px-6 text-[16px] font-semibold text-muted-foreground"
        >
          Nanti saja
        </Link>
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
