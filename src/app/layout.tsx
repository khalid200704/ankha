import type { Metadata } from "next";
import type { ReactNode } from "react";
import "./globals.css";
import { Hanken_Grotesk, Plus_Jakarta_Sans } from "next/font/google";
import { cn } from "@/lib/utils";

const headingFont = Hanken_Grotesk({
  subsets: ["latin"],
  variable: "--font-hanken",
});
const bodyFont = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-jakarta",
});

export const metadata: Metadata = {
  title: "Ankha",
  description:
    "Catat pengeluaran, menabung bersama, dan mengelola tagihan keluarga",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html
      lang="id"
      className={cn(
        "h-full antialiased font-sans",
        headingFont.variable,
        bodyFont.variable,
      )}
    >
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
