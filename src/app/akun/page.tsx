import { isAuthSessionMissingError } from "@supabase/supabase-js";
import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import {
  ArrowLeft,
  Download,
  FileText,
  LogOut,
  ShieldCheck,
  Trash2,
  UserRound,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { AksiHapusAkun } from "./AksiHapusAkun";

export const instant = false;

export default async function AkunPage() {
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

  const [profileResult, quotaResult] = await Promise.all([
    supabase
      .from("profiles")
      .select("display_name, dihapus_pada")
      .eq("user_id", user.id)
      .maybeSingle(),
    supabase
      .from("scan_usage")
      .select("digunakan")
      .eq("owner_id", user.id)
      .eq("periode", new Date().toISOString().slice(0, 7))
      .maybeSingle(),
  ]);

  if (profileResult.error || quotaResult.error) {
    throw new Error("Informasi akun tidak dapat dimuat.");
  }

  const profile = profileResult.data;

  return (
    <main className="mx-auto min-h-screen w-full max-w-4xl px-4 py-6 sm:px-6 sm:py-10">
      <header className="mb-6 space-y-4 sm:mb-8">
        <Button asChild variant="ghost" size="sm" className="-ml-2">
          <Link href="/beranda">
            <ArrowLeft aria-hidden="true" />
            Kembali ke beranda
          </Link>
        </Button>
        <div>
          <Badge variant="secondary" className="mb-3 gap-1.5">
            <ShieldCheck aria-hidden="true" />
            Akun aman
          </Badge>
          <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">
            Akun dan data
          </h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Kelola profil, salinan data, dan privasi Anda.
          </p>
        </div>
      </header>

      {!profile?.dihapus_pada ? (
        <Card className="mb-4">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-xl">
              <UserRound aria-hidden="true" className="size-5 text-primary" />
              Profil
            </CardTitle>
            <CardDescription>
              Informasi dasar yang terhubung dengan akun Ankha Anda.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <dl className="grid gap-4 text-sm sm:grid-cols-2">
              <div className="rounded-xl bg-muted/60 p-4">
                <dt className="text-muted-foreground">Nama tampilan</dt>
                <dd className="mt-1 font-semibold">
                  {profile?.display_name || "Belum diatur"}
                </dd>
              </div>
              <div className="rounded-xl bg-muted/60 p-4">
                <dt className="text-muted-foreground">Email Google</dt>
                <dd className="mt-1 break-all font-semibold">
                  {user.email ?? "Tidak tersedia"}
                </dd>
              </div>
              <div className="rounded-xl bg-muted/60 p-4 sm:col-span-2">
                <dt className="text-muted-foreground">
                  Pindai struk bulan ini
                </dt>
                <dd className="mt-1 font-semibold">
                  {quotaResult.data?.digunakan ?? 0} kali digunakan
                </dd>
              </div>
            </dl>
          </CardContent>
        </Card>
      ) : null}

      {!profile?.dihapus_pada ? (
        <Card className="mb-4">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-xl">
              <Download aria-hidden="true" className="size-5 text-primary" />
              Salinan data
            </CardTitle>
            <CardDescription>
              Simpan salinan data Anda untuk digunakan di luar Ankha.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-sm leading-6 text-muted-foreground">
              Unduh transaksi, anggaran, setoran target, bagian split bill, dan
              riwayat pindai milik akun ini sebagai CSV.
            </p>
            <Button asChild>
              <a href="/api/export">
                <Download aria-hidden="true" />
                Unduh data CSV
              </a>
            </Button>
          </CardContent>
        </Card>
      ) : null}

      <Card className="mb-4">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-xl">
            <FileText aria-hidden="true" className="size-5 text-primary" />
            Privasi dan ketentuan
          </CardTitle>
          <CardDescription>
            Pelajari cara Ankha menangani data dan ketentuan layanan.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-2">
          <Button asChild variant="outline">
            <Link href="/kebijakan-privasi">Kebijakan privasi</Link>
          </Button>
          <Button asChild variant="outline">
            <Link href="/ketentuan-layanan">Ketentuan layanan</Link>
          </Button>
        </CardContent>
      </Card>

      <Card className="mb-4 border-destructive/30">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-xl text-destructive">
            <Trash2 aria-hidden="true" className="size-5" />
            Penghapusan akun
          </CardTitle>
        </CardHeader>
        <CardContent>
          {profile?.dihapus_pada ? (
            <p className="text-sm leading-6 text-muted-foreground">
              Penghapusan akun dijadwalkan pada{" "}
              {new Date(profile.dihapus_pada).toLocaleDateString("id-ID")}. Akun
              Anda sudah dikunci dan tidak dapat digunakan.
            </p>
          ) : (
            <>
              <p className="text-sm leading-6 text-muted-foreground">
                Akun langsung dikunci. Setelah 30 hari, data pribadi dihapus;
                riwayat setoran dan split bersama dipertahankan tanpa identitas
                Anda.
              </p>
              <AksiHapusAkun />
            </>
          )}
        </CardContent>
      </Card>

      <form action="/api/auth/signout" method="post" className="text-center">
        <Button type="submit" variant="ghost" className="text-muted-foreground">
          <LogOut aria-hidden="true" />
          Keluar dari Ankha
        </Button>
      </form>
    </main>
  );
}
