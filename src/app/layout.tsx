import type { Metadata } from "next";
import { Figtree } from "next/font/google";
import "./globals.css";

const figtree = Figtree({ subsets: ["latin"], variable: "--font-figtree" });

export const metadata: Metadata = {
  title: "Suivi MaPrimeRénov'",
  description: "Où en est chaque dossier, lesquels sont en retard et quoi faire aujourd'hui.",
  robots: { index: false, follow: false },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr" className={figtree.variable}>
      <body className="font-sans antialiased">{children}</body>
    </html>
  );
}
