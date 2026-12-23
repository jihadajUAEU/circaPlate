import type { Metadata } from "next";
import { Inter, JetBrains_Mono } from "next/font/google";
import "./globals.css";
import { AppShell } from "@/components/AppShell";

const inter = Inter({ subsets: ["latin"], variable: "--font-sans" });
const mono = JetBrains_Mono({ subsets: ["latin"], variable: "--font-mono" });

export const metadata: Metadata = {
  title: "CircaPlate AI — Commercial Food-Surplus Rescue & Scope 3 ESG Platform",
  description:
    "Autonomous multi-agent food surplus rescue, Neuro-Symbolic HACCP compliance, 3-tier zero-landfill chilled dispatch & audit-ready Scope 3 ESG certification.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${inter.variable} ${mono.variable}`} suppressHydrationWarning>
      <head>
        <meta name="color-scheme" content="light dark" />
      </head>
      <body className="min-h-screen bg-[var(--bg-canvas)] font-sans text-[var(--text-primary)] antialiased selection:bg-emerald-500/20">
        <AppShell>{children}</AppShell>
      </body>
    </html>
  );
}
