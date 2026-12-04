import Link from "next/link";
import { ArrowLeft, FileCheck2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export const metadata = {
  title: "Ketentuan Layanan | Ankha",
  description: "Ketentuan penggunaan layanan Ankha.",
};

export default function KetentuanLayananPage() {
  return (
    <main className="mx-auto min-h-screen w-full max-w-4xl px-4 py-6 sm:px-6 sm:py-10">
      <Button asChild variant="ghost" size="sm" className="-ml-2">
        <Link href="/">
          <ArrowLeft aria-hidden="true" />
          Kembali ke beranda
        </Link>
      </Button>
      <Card className="mt-4">
        <CardHeader className="border-b border-border">
          <p className="flex items-center gap-2 text-sm font-semibold text-primary">
            <FileCheck2 aria-hidden="true" className="size-4" />
            Penggunaan layanan
          </p>
          <CardTitle className="text-2xl sm:text-3xl">
            Ketentuan Layanan Ankha
          </CardTitle>
          <p className="text-sm text-muted-foreground">
            Terakhir diperbarui: 1 Desember 2026
          </p>
        </CardHeader>
        <CardContent>
          <article className="space-y-7 text-sm leading-7 text-foreground/90 sm:text-base">
            <section>
              <h2 className="text-lg font-semibold">Penggunaan layanan</h2>
              <p className="mt-2">
                Ankha membantu Anda mencatat dan mengelola informasi keuangan
                keluarga. Anda harus menggunakan akun Google milik sendiri,
                menjaga keamanan akses akun, dan hanya memasukkan informasi yang
                berhak Anda kelola.
              </p>
            </section>
            <section>
              <h2 className="text-lg font-semibold">Catatan dan pemindaian</h2>
              <p className="mt-2">
                Anda bertanggung jawab memeriksa kebenaran transaksi, pembagian
                biaya, dan hasil pembacaan struk sebelum menggunakannya. Ankha
                bukan layanan bank, dompet digital, atau penasihat keuangan dan
                tidak memindahkan uang antaranggota.
              </p>
            </section>
            <section>
              <h2 className="text-lg font-semibold">Ruang bersama</h2>
              <p className="mt-2">
                Informasi yang Anda tambahkan ke target bersama atau sirkel
                dapat dilihat anggota sesuai izin ruang tersebut. Jangan
                membagikan informasi yang tidak ingin ditampilkan kepada anggota
                ruang.
              </p>
            </section>
            <section>
              <h2 className="text-lg font-semibold">
                Ketersediaan dan perubahan
              </h2>
              <p className="mt-2">
                Fitur dapat diperbarui atau sementara tidak tersedia untuk
                pemeliharaan dan keamanan. Kami akan berupaya menjaga data dan
                layanan sesuai kebijakan privasi, tetapi tidak menjanjikan bahwa
                layanan selalu tanpa gangguan.
              </p>
            </section>
            <section>
              <h2 className="text-lg font-semibold">Data pribadi</h2>
              <p className="mt-2">
                Pemrosesan data dijelaskan dalam{" "}
                <Link
                  href="/kebijakan-privasi"
                  className="font-semibold text-primary underline-offset-4 hover:underline"
                >
                  Kebijakan Privasi
                </Link>
                . Anda dapat mengunduh salinan data dari halaman akun.
              </p>
            </section>
            <section>
              <h2 className="text-lg font-semibold">Peninjauan</h2>
              <p className="mt-2">
                Ketentuan ini merupakan draf operasional dan perlu ditinjau oleh
                pemilik layanan sebelum peluncuran publik.
              </p>
            </section>
          </article>
        </CardContent>
      </Card>
    </main>
  );
}
