import Link from "next/link";
import { CalendarClock, CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export default function PenghapusanAkunPage() {
  return (
    <main className="flex min-h-screen items-center justify-center px-4 py-10">
      <Card className="w-full max-w-xl">
        <CardHeader className="items-center text-center">
          <div className="mb-2 flex size-14 items-center justify-center rounded-full bg-secondary/30 text-primary">
            <CheckCircle2 aria-hidden="true" className="size-7" />
          </div>
          <CardTitle className="text-2xl sm:text-3xl">
            Permintaan diterima
          </CardTitle>
        </CardHeader>
        <CardContent className="text-center">
          <p className="text-sm leading-6 text-muted-foreground sm:text-base">
            Akun Ankha Anda sudah dikunci. Penghapusan permanen dan anonimisasi
            riwayat keluarga dijadwalkan setelah masa tunggu 30 hari.
          </p>
          <div className="mt-5 flex items-center justify-center gap-2 text-sm font-medium text-primary">
            <CalendarClock aria-hidden="true" className="size-4" />
            Masa tunggu 30 hari
          </div>
          <Button asChild variant="outline" className="mt-7">
            <Link href="/">Kembali ke beranda</Link>
          </Button>
        </CardContent>
      </Card>
    </main>
  );
}
