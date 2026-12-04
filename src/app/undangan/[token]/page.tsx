import Link from "next/link";
import { Suspense } from "react";
import { notFound, redirect } from "next/navigation";
import { connection } from "next/server";
import { isAuthSessionMissingError } from "@supabase/supabase-js";
import {
  getSafeAuthReturnPath,
  withAuthReturnPath,
} from "@/lib/auth/return-path";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { TerimaUndangan } from "./TerimaUndangan";

type PageProps = {
  params: Promise<{ token: string }>;
};

export default function UndanganPage(props: PageProps) {
  return (
    <Suspense
      fallback={
        <main className="mx-auto max-w-lg p-6">
          <p>Memeriksa undangan...</p>
        </main>
      }
    >
      <Undangan {...props} />
    </Suspense>
  );
}

async function Undangan({ params }: PageProps) {
  await connection();
  const { token } = await params;
  if (!/^[0-9a-f]{64}$/.test(token)) notFound();

  const next = getSafeAuthReturnPath(`/undangan/${token}`);
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();
  if (userError && !isAuthSessionMissingError(userError)) {
    throw new Error("Status login tidak dapat dimuat.");
  }
  if (!user) {
    redirect(withAuthReturnPath("/masuk", next));
  }

  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("display_name")
    .eq("user_id", user.id)
    .maybeSingle();
  if (profileError) throw new Error("Profil tidak dapat dimuat.");
  if (!profile?.display_name) {
    redirect(withAuthReturnPath("/onboarding", next));
  }

  return (
    <main className="mx-auto flex min-h-screen max-w-lg items-center justify-center p-4">
      <section className="w-full rounded-[20px] border border-border bg-card p-6 shadow-[0_4px_12px_rgba(0,0,0,0.05)]">
        <Link
          href="/target"
          className="text-sm font-medium text-muted-foreground hover:underline"
        >
          Target
        </Link>
        <h1 className="mt-3 text-[26px] font-bold">Undangan Ankha</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Terima undangan untuk bergabung ke target atau sirkel bersama.
        </p>
        <TerimaUndangan token={token} />
      </section>
    </main>
  );
}
