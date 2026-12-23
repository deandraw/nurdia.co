import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { ToastProvider } from "@/components/ui/Toast";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "nurdia.co — Sistem Manajemen Reseller",
  description:
    "Kelola Produk. Pantau Stok. Permudah Pesanan. Sistem inventaris dan pengambilan pesanan internal untuk Bandung Kota & Majalaya.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="id"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full bg-[#F3F5F7] text-[#293442]">
        <ToastProvider>{children}</ToastProvider>
      </body>
    </html>
  );
}
