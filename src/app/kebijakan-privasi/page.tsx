import Link from "next/link";
import { ArrowLeft, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export const metadata = {
  title: "Kebijakan Privasi | Ankha",
  description: "Informasi tentang data yang diproses oleh Ankha.",
};

export default function KebijakanPrivasiPage() {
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
            <ShieldCheck aria-hidden="true" className="size-4" />
            Privasi Anda penting
          </p>
          <CardTitle className="text-2xl sm:text-3xl">
            Kebijakan Privasi Ankha
          </CardTitle>
          <p className="text-sm text-muted-foreground">
            Terakhir diperbarui: 1 Desember 2026
          </p>
        </CardHeader>
        <CardContent>
          <article className="space-y-7 text-sm leading-7 text-foreground/90 sm:text-base">
            <section>
              <h2 className="text-lg font-semibold">Data yang diproses</h2>
              <p className="mt-2">
                Ankha memproses informasi akun Google dan nama tampilan,
                transaksi dan anggaran yang Anda catat, serta aktivitas target
                dan split bill yang Anda ikuti. Jika Anda menggunakan pemindaian
                struk, gambar dan hasil pembacaannya diproses untuk menyiapkan
                transaksi.
              </p>
            </section>
            <section>
              <h2 className="text-lg font-semibold">Tujuan dan pemroses</h2>
              <p className="mt-2">
                Data digunakan untuk menyediakan fitur Ankha, menjaga keamanan
                akun, dan menampilkan aktivitas yang Anda bagikan dengan anggota
                keluarga. Supabase menyediakan basis data, autentikasi, dan
                penyimpanan; Vercel menjalankan aplikasi; Google memproses
                gambar struk melalui Gemini ketika fitur pindai digunakan.
              </p>
            </section>
            <section>
              <h2 className="text-lg font-semibold">
                Penyimpanan dan keamanan
              </h2>
              <p className="mt-2">
                Gambar struk disimpan di penyimpanan privat dan dijadwalkan
                untuk dihapus paling lambat 24 jam setelah diunggah atau setelah
                transaksi disimpan. Akses ke data akun dibatasi dengan
                autentikasi dan kebijakan akses basis data. Tidak ada data yang
                dijual dan Ankha tidak menampilkan iklan pihak ketiga.
              </p>
            </section>
            <section>
              <h2 className="text-lg font-semibold">Berbagi dalam keluarga</h2>
              <p className="mt-2">
                Data target bersama dan split bill dapat terlihat oleh anggota
                yang berwenang pada ruang tersebut. Setoran dan bagian tagihan
                dapat dipertahankan dalam riwayat bersama setelah akun dihapus,
                tanpa menghubungkannya ke identitas akun yang dihapus.
              </p>
            </section>
            <section>
              <h2 className="text-lg font-semibold">Pilihan dan hak Anda</h2>
              <p className="mt-2">
                Anda dapat mengunduh salinan data melalui halaman{" "}
                <Link
                  href="/akun"
                  className="font-semibold text-primary underline-offset-4 hover:underline"
                >
                  akun
                </Link>
                . Izin berbagi ringkasan target pribadi dapat dicabut dari
                pengaturan target. Saat Anda meminta penghapusan akun, akses
                langsung dikunci dan data akun dihapus setelah 30 hari. Setoran
                target bersama dan bagian split bill dianonimkan agar riwayat
                anggota lain tetap utuh.
              </p>
            </section>
            <section>
              <h2 className="text-lg font-semibold">Kepatuhan</h2>
              <p className="mt-2">
                Kebijakan ini disusun dengan mengacu pada UU No. 27 Tahun 2022
                tentang Perlindungan Data Pribadi. Kebijakan ini perlu ditinjau
                oleh pemilik layanan sebelum peluncuran publik dan dilengkapi
                dengan kanal kontak resmi.
              </p>
            </section>
          </article>
        </CardContent>
      </Card>
    </main>
  );
}
