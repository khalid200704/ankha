import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { formatRupiah } from "@/lib/format/format-rupiah";
import { ArrowRight, Check, Leaf, Search, Wallet } from "lucide-react";

const colors = [
  { name: "Primary", value: "#0B6B3A", className: "bg-primary" },
  { name: "Secondary", value: "#7EC832", className: "bg-secondary" },
  { name: "Tertiary", value: "#4B594E", className: "bg-[#4B594E]" },
  { name: "Neutral", value: "#F4F0E4", className: "bg-background" },
];

export default function StyleguidePage() {
  return (
    <main className="min-h-screen px-4 py-8 sm:px-6 sm:py-12">
      <div className="mx-auto max-w-5xl space-y-6">
        <header className="space-y-3">
          <Badge variant="secondary" className="gap-1.5 px-3 py-1">
            <Leaf aria-hidden="true" />
            Ankha Design System
          </Badge>
          <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">
            Panduan komponen
          </h1>
          <p className="max-w-2xl text-sm leading-6 text-muted-foreground sm:text-base">
            Sistem visual yang hangat dan mudah dibaca, dirancang untuk membantu
            keluarga mengelola keuangan bersama.
          </p>
        </header>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-xl">
              <Leaf aria-hidden="true" className="size-5 text-primary" />
              Warna dan ruang
            </CardTitle>
            <CardDescription>
              Palet utama Ankha untuk membangun hierarki dan konsistensi.
            </CardDescription>
          </CardHeader>
          <CardContent className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {colors.map((color) => (
              <div
                key={color.name}
                className="rounded-xl border border-border bg-background p-3"
              >
                <div
                  aria-label={`${color.name}: ${color.value}`}
                  className={`h-20 rounded-lg border border-foreground/10 ${color.className}`}
                />
                <p className="mt-3 text-sm font-semibold">{color.name}</p>
                <p className="text-xs text-muted-foreground">{color.value}</p>
              </div>
            ))}
          </CardContent>
        </Card>

        <div className="grid gap-6 md:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle className="text-xl">Tombol</CardTitle>
              <CardDescription>
                Aksi dengan kontras jelas dan area sentuh nyaman.
              </CardDescription>
            </CardHeader>
            <CardContent className="flex flex-wrap gap-3">
              <Button>
                Simpan transaksi
                <Check aria-hidden="true" />
              </Button>
              <Button variant="secondary">Batal</Button>
              <Button variant="outline">Lihat detail</Button>
              <Button variant="destructive">Hapus</Button>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-xl">Kolom pencarian</CardTitle>
              <CardDescription>
                Field yang nyaman dipakai di layar kecil maupun besar.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <label
                htmlFor="contoh-pencarian"
                className="mb-2 block text-sm font-medium"
              >
                Cari transaksi
              </label>
              <div className="relative">
                <Search
                  aria-hidden="true"
                  className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
                />
                <Input
                  id="contoh-pencarian"
                  className="pl-9"
                  placeholder="Misalnya: belanja bulanan"
                />
              </div>
            </CardContent>
          </Card>
        </div>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-xl">
              <Wallet aria-hidden="true" className="size-5 text-primary" />
              Nominal dan status
            </CardTitle>
            <CardDescription>
              Angka keuangan menggunakan angka tabular agar mudah dibandingkan.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-wrap items-center justify-between gap-4">
            <p className="tabular-nums text-3xl font-bold tracking-tight">
              {formatRupiah(3240000)}
            </p>
            <Badge variant="secondary" className="gap-1.5 px-3 py-1">
              <Check aria-hidden="true" />
              Tersimpan
            </Badge>
            <Button variant="outline">
              Lihat ringkasan
              <ArrowRight aria-hidden="true" />
            </Button>
          </CardContent>
        </Card>
      </div>
    </main>
  );
}
