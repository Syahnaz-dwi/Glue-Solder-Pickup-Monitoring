import type { Metadata } from "next";
import { Suspense } from "react";
import Sidebar from "@/components/Sidebar";
import "./globals.css";

export const metadata: Metadata = {
  title: "Glue & Solder Pickup Monitoring",
  description: "Pencatatan digital pengambilan Glue/Solder",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="id" className="h-full antialiased">
      <body className="flex min-h-full font-sans">
        <Sidebar />
        <main className="ml-60 min-h-screen flex-1 px-8 py-6">
          {/* Halaman memakai jam saat ini (shift, tanggal), jadi dirender saat dibuka. */}
          <Suspense fallback={<p className="text-sm text-slate-500">Memuat...</p>}>{children}</Suspense>
        </main>
      </body>
    </html>
  );
}
