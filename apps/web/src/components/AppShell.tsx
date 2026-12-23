"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Activity,
  Building2,
  FileCheck2,
  FlaskConical,
  LayoutDashboard,
  Leaf,
  MapPin,
  Menu,
  MessageSquare,
  Moon,
  Plus,
  Sun,
  Truck,
  X,
} from "lucide-react";
import { SandboxDrawer } from "@/components/SandboxDrawer";

const NAV_ITEMS = [
  { href: "/", label: "Overview", icon: LayoutDashboard },
  { href: "/rescues", label: "Rescues", icon: Truck },
  { href: "/network", label: "Recipient Network", icon: MapPin },
  { href: "/messages", label: "WhatsApp Inbox", icon: MessageSquare },
  { href: "/esg", label: "ESG & Carbon", icon: FileCheck2 },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname() || "/";
  const [dark, setDark] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [sandboxOpen, setSandboxOpen] = useState(false);
  const [health, setHealth] = useState<{
    azure_openai_configured?: boolean;
    postgis_ready?: boolean;
    pgvector_ready?: boolean;
  } | null>(null);

  // Standalone public pages (QR Handoff & Public ESG Audit Certificate) render without internal sidebar
  const isPublicStandalone =
    pathname.startsWith("/handoff/") || (pathname.startsWith("/esg/") && pathname !== "/esg");

  useEffect(() => {
    const saved = window.localStorage.getItem("circaplate-theme");
    const isDark = saved === "dark";
    setDark(isDark);
    document.documentElement.classList.toggle("dark", isDark);

    fetch("/api/health")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => d && setHealth(d))
      .catch(() => {});
  }, []);

  function toggleTheme() {
    const next = !dark;
    setDark(next);
    document.documentElement.classList.toggle("dark", next);
    window.localStorage.setItem("circaplate-theme", next ? "dark" : "light");
  }

  if (isPublicStandalone) {
    return (
      <div className="min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)]">
        <header className="border-b border-[var(--border-hairline)] bg-[var(--bg-surface)]">
          <div className="mx-auto flex max-w-4xl items-center justify-between px-4 py-3">
            <Link href="/" className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-600 text-white">
                <Leaf className="h-4 w-4" />
              </div>
              <span className="text-sm font-semibold tracking-tight">CircaPlate AI</span>
            </Link>
            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Toggle color theme"
              className="rounded-lg border border-[var(--border-hairline)] p-2 text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]"
            >
              {dark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
          </div>
        </header>
        {children}
      </div>
    );
  }

  const activeTitle =
    pathname === "/"
      ? "Operations Overview"
      : pathname.startsWith("/intake")
      ? "New Surplus Rescue"
      : pathname.startsWith("/rescues/")
      ? "Rescue Run Workspace"
      : pathname.startsWith("/rescues")
      ? "Rescue Ledger"
      : pathname.startsWith("/network")
      ? "Dubai Recipient Network"
      : pathname.startsWith("/messages")
      ? "WhatsApp Operations Inbox"
      : pathname.startsWith("/esg")
      ? "Scope 3 ESG & Compliance"
      : "CircaPlate AI";

  const SidebarContent = (
    <div className="flex h-full flex-col justify-between">
      <div>
        {/* Brand */}
        <div className="flex items-center justify-between border-b border-[var(--border-hairline)] px-4 py-4">
          <Link href="/" className="flex items-center gap-2.5" onClick={() => setMobileMenuOpen(false)}>
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-700 text-white shadow-sm">
              <Leaf className="h-4 w-4" />
            </div>
            <div>
              <div className="text-sm font-bold tracking-tight">CircaPlate AI</div>
              <div className="text-[11px] text-[var(--text-muted)]">Dubai Operations Hub</div>
            </div>
          </Link>
          <button
            type="button"
            onClick={() => setMobileMenuOpen(false)}
            className="rounded-md p-1 text-[var(--text-muted)] lg:hidden"
            aria-label="Close navigation"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Primary CTA */}
        <div className="p-3">
          <Link
            href="/intake"
            onClick={() => setMobileMenuOpen(false)}
            className="flex w-full items-center justify-center gap-2 rounded-lg bg-emerald-700 px-3 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-emerald-800 dark:bg-emerald-600 dark:hover:bg-emerald-500"
          >
            <Plus className="h-4 w-4" />
            New Surplus Rescue
          </Link>
        </div>

        {/* Navigation */}
        <nav className="space-y-0.5 px-2.5" aria-label="Main navigation">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive =
              item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileMenuOpen(false)}
                className={`flex items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-medium transition ${
                  isActive
                    ? "bg-[var(--brand-soft)] font-semibold text-emerald-800 dark:text-emerald-300"
                    : "text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]"
                }`}
              >
                <Icon
                  className={`h-4 w-4 ${
                    isActive ? "text-emerald-700 dark:text-emerald-400" : "text-[var(--text-muted)]"
                  }`}
                />
                {item.label}
              </Link>
            );
          })}
        </nav>
      </div>

      {/* Bottom Property & System Status */}
      <div className="space-y-2 border-t border-[var(--border-hairline)] p-3">
        <div className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-2.5">
          <div className="flex items-center gap-2">
            <Building2 className="h-3.5 w-3.5 text-[var(--text-muted)]" />
            <span className="truncate text-xs font-semibold">Jumeirah Creekside</span>
          </div>
          <p className="mt-0.5 text-[10px] text-[var(--text-muted)]">
            Pro Tier • UAE North (Dubai)
          </p>
        </div>

        <div className="flex items-center justify-between px-1 text-[10px] text-[var(--text-muted)]">
          <span className="flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-emerald-500" />
            {health?.postgis_ready ? "PostGIS + pgvector" : "Azure Agents Online"}
          </span>
          <Activity className="h-3 w-3 text-emerald-600 dark:text-emerald-400" />
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      {/* Desktop Left Sidebar */}
      <aside className="hidden w-60 shrink-0 border-r border-[var(--border-hairline)] bg-[var(--bg-surface)] lg:block">
        <div className="sticky top-0 h-screen">{SidebarContent}</div>
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="w-64 border-r border-[var(--border-hairline)] bg-[var(--bg-surface)] shadow-xl">
            {SidebarContent}
          </div>
          <div
            className="flex-1 bg-slate-900/40 backdrop-blur-xs"
            onClick={() => setMobileMenuOpen(false)}
          />
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Utility Bar */}
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-[var(--border-hairline)] bg-[var(--bg-surface)]/95 px-4 backdrop-blur-md lg:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="rounded-lg border border-[var(--border-hairline)] p-1.5 text-[var(--text-secondary)] lg:hidden"
              aria-label="Open navigation menu"
            >
              <Menu className="h-4 w-4" />
            </button>
            <div>
              <h1 className="text-sm font-semibold tracking-tight">{activeTitle}</h1>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setSandboxOpen(true)}
              className="flex items-center gap-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2.5 py-1.5 text-xs font-medium text-[var(--text-secondary)] transition hover:border-emerald-500/50 hover:text-[var(--text-primary)]"
              title="Open Live Sandbox & Simulation Controls"
            >
              <FlaskConical className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
              <span className="hidden sm:inline">Live Sandbox</span>
            </button>

            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Toggle light and dark theme"
              className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-1.5 text-[var(--text-secondary)] transition hover:text-[var(--text-primary)]"
            >
              {dark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1360px] flex-1 p-4 lg:p-6">{children}</main>
      </div>

      <SandboxDrawer open={sandboxOpen} onClose={() => setSandboxOpen(false)} />
    </div>
  );
}
