import { Suspense } from "react";
import Link from "next/link";
import { connection } from "next/server";
import { metric } from "@vercel/functions";
import { isAuthSessionMissingError } from "@supabase/supabase-js";
import { ArrowRight, Leaf, LogIn, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";
import { MigrasiDraftTamu } from "./onboarding/MigrasiDraftTamu";

const navigationLinks = [
  { href: "/target", label: "Target" },
  { href: "/sirkel", label: "Sirkel" },
  { href: "/anggaran", label: "Anggaran" },
  { href: "/beranda", label: "Buka beranda" },
  { href: "/pindai", label: "Pindai struk" },
  { href: "/transaksi", label: "Lihat transaksi" },
  { href: "/catat", label: "Catat transaksi" },
  { href: "/akun", label: "Akun dan data" },
];

export default function Home() {
  return (
    <>
      <main className="relative mx-auto flex min-h-screen w-full max-w-6xl items-center justify-center overflow-hidden px-4 py-10 sm:px-6">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-32 left-1/2 size-[28rem] -translate-x-1/2 rounded-full bg-secondary/20 blur-3xl"
        />
        <section className="relative w-full max-w-3xl rounded-3xl border border-border bg-card p-6 text-center shadow-sm sm:p-10">
          <div className="mx-auto mb-6 flex size-14 items-center justify-center rounded-2xl bg-primary text-primary-foreground shadow-sm">
            <Leaf aria-hidden="true" className="size-7" />
          </div>
          <p className="mb-3 inline-flex items-center gap-1.5 rounded-full bg-secondary/30 px-3 py-1 text-xs font-semibold text-primary">
            <Sparkles aria-hidden="true" className="size-3.5" />
            Keuangan keluarga, lebih teratur
          </p>
          <h1 className="mx-auto max-w-2xl text-3xl font-bold tracking-tight sm:text-5xl">
            Catat keuangan keluarga bersama Ankha
          </h1>
          <p className="mx-auto mt-4 max-w-xl text-sm leading-6 text-muted-foreground sm:text-base">
            Catat transaksi di perangkat ini sekarang, atau masuk dengan Google
            untuk menyimpannya ke akun.
          </p>
          <div className="mt-7 flex flex-col justify-center gap-3 sm:flex-row">
            <Button asChild size="lg" className={cn("w-full sm:w-auto")}>
              <Link href="/catat">
                Catat tanpa akun
                <ArrowRight aria-hidden="true" />
              </Link>
            </Button>
            <Button
              asChild
              size="lg"
              variant="outline"
              className="w-full sm:w-auto"
            >
              <Link href="/masuk">
                <LogIn aria-hidden="true" />
                Masuk dengan Google
              </Link>
            </Button>
          </div>
          <Suspense fallback={null}>
            <PenggunaMasuk />
          </Suspense>
        </section>
      </main>
      <footer className="mx-auto flex w-full max-w-6xl justify-center gap-5 px-6 pb-6 text-sm">
        <Link
          href="/kebijakan-privasi"
          className="text-primary hover:underline"
        >
          Kebijakan privasi
        </Link>
        <Link
          href="/ketentuan-layanan"
          className="text-primary hover:underline"
        >
          Ketentuan layanan
        </Link>
      </footer>
    </>
  );
}

async function PenggunaMasuk() {
  await connection();
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  const sessionMissing = error ? isAuthSessionMissingError(error) : false;
  metric("auth.home_session_status", 1, {
    outcome:
      error && !sessionMissing ? "error" : user ? "authenticated" : "anonymous",
  });
  if (error && !sessionMissing) {
    throw new Error("Status login tidak dapat dimuat.");
  }
  if (!user) {
    return null;
  }

  return (
    <>
      <MigrasiDraftTamu />
      <nav
        aria-label="Navigasi Ankha"
        className="mt-6 flex flex-wrap justify-center gap-2"
      >
        {navigationLinks.map(({ href, label }) => (
          <Button key={href} asChild variant="outline" size="sm">
            <Link href={href}>{label}</Link>
          </Button>
        ))}
      </nav>
      <form action="/api/auth/signout" method="post" className="mt-3">
        <Button type="submit" variant="ghost" size="sm">
          Keluar
        </Button>
      </form>
    </>
  );
}
