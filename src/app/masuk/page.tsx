import { Suspense } from "react";
import Link from "next/link";
import { getSafeAuthReturnPath } from "@/lib/auth/return-path";
import { PesanMasuk } from "./PesanMasuk";

export const instant = false;

type PageProps = {
  searchParams: Promise<{ next?: string | string[] }>;
};

export default async function MasukPage({ searchParams }: PageProps) {
  const params = await searchParams;
  const nextValue = Array.isArray(params.next) ? null : (params.next ?? null);
  const next = getSafeAuthReturnPath(nextValue);
  const action = next
    ? `/api/auth/google?next=${encodeURIComponent(next)}`
    : "/api/auth/google";

  return (
    <main className="mx-auto flex min-h-screen max-w-lg items-center justify-center p-6">
      <section className="w-full rounded-[20px] border border-border bg-card p-8 shadow-[0_4px_12px_rgba(0,0,0,0.05)]">
        <Link
          href="/"
          className="text-[12px] font-semibold text-muted-foreground hover:underline"
        >
          Ankha
        </Link>
        <h1 className="mt-4 text-[26px] font-bold">Masuk ke Ankha</h1>
        <p className="mt-2 text-[16px] text-muted-foreground">
          Gunakan akun Google untuk melanjutkan.
        </p>

        <Suspense fallback={null}>
          <PesanMasuk />
        </Suspense>

        <form action={action} method="post" className="mt-6">
          <button
            type="submit"
            className="min-h-11 w-full rounded-[9999px] bg-primary px-6 text-[16px] font-semibold text-primary-foreground hover:bg-primary/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            Lanjutkan dengan Google
          </button>
        </form>

        <p className="mt-5 text-[12px] leading-5 text-muted-foreground">
          Autentikasi ditangani Google dan Supabase. Ankha tidak menerima kata
          sandi Google Anda.
        </p>
      </section>
    </main>
  );
}
