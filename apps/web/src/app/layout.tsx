import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "CircaPlate AI — Autonomous 3-Tier Zero-Landfill Food Rescue Agent",
  description:
    "Zero-hardware, multilingual multi-agent food surplus rescue, Neuro-Symbolic HACCP triage, self-healing chilled dispatch & Scope 3 ESG certification.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <head>
        <meta name="color-scheme" content="dark" />
      </head>
      <body className="min-h-screen bg-[#070b0e] text-slate-100 antialiased selection:bg-emerald-500/30">
        {children}
      </body>
    </html>
  );
}
