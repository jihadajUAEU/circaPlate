"use client";

import React, { useEffect, useState } from "react";
import { Globe, MapPin, RefreshCw, ShieldCheck } from "lucide-react";
import { DubaiLeafletMap } from "@/components/DubaiLeafletMap";
import type { RecipientNode } from "@/types/rescue";

export default function RecipientNetworkPage() {
  const [recipients, setRecipients] = useState<RecipientNode[]>([]);
  const [tierFilter, setTierFilter] = useState<number>(0);
  const [resetting, setResetting] = useState(false);

  async function loadNetwork() {
    const res = await fetch("/api/network");
    if (res.ok) {
      const data = await res.json();
      setRecipients(data.recipients || []);
    }
  }

  useEffect(() => {
    loadNetwork();
  }, []);

  async function handleReset() {
    setResetting(true);
    await fetch("/api/network/reset", { method: "POST" });
    await loadNetwork();
    setResetting(false);
  }

  const filtered = recipients.filter((r) => tierFilter === 0 || r.tier === tierFilter);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold tracking-tight">Dubai Recipient Network</h2>
          <p className="mt-0.5 text-xs text-[var(--text-muted)]">
            PostGIS geospatial liquidity graph with live Redis atomic fridge-capacity locks across Tier 1 charities, Tier 2 B2B buyers, and Tier 3 bio-energy partners.
          </p>
        </div>
        <button
          type="button"
          disabled={resetting}
          onClick={handleReset}
          className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 py-2 text-xs font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${resetting ? "animate-spin" : ""}`} />
          Reset Daily Capacities
        </button>
      </div>

      {/* Full-Width Real Dubai Leaflet Map */}
      <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-semibold">
            <MapPin className="h-4 w-4 text-emerald-600" />
            Live Cold-Chain Coverage — Dubai Metropolitan Corridor
          </div>
          <div className="flex items-center gap-4 text-[11px] text-[var(--text-muted)]">
            <span className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-violet-600" /> Donor Kitchen
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-emerald-600" /> Tier 1 Charity
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-sky-600" /> Tier 2 B2B
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-amber-600" /> Tier 3 Compost
            </span>
          </div>
        </div>
        <DubaiLeafletMap recipients={filtered} heightClass="h-[380px]" />
      </div>

      {/* Tier Filter Tabs */}
      <div className="flex flex-wrap gap-2">
        {[
          { tier: 0, label: "All Partners" },
          { tier: 1, label: "Tier 1 — Free Vetted Charities" },
          { tier: 2, label: "Tier 2 — Discounted B2B Buyers" },
          { tier: 3, label: "Tier 3 — Certified Bio-Energy / Compost" },
        ].map((t) => (
          <button
            key={t.tier}
            type="button"
            onClick={() => setTierFilter(t.tier)}
            className={`rounded-lg px-3 py-1.5 text-xs font-medium transition ${
              tierFilter === t.tier
                ? "bg-emerald-700 text-white dark:bg-emerald-600"
                : "border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Partner Directory Cards */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
        {filtered.map((node) => {
          const isFull = node.available_fridge_kg <= 0 && node.tier !== 3;
          const pct = Math.max(0, Math.min(100, Math.round((node.available_fridge_kg / node.max_fridge_kg) * 100)));
          return (
            <div
              key={node.id}
              className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span
                    className={`inline-block rounded px-1.5 py-0.5 text-[10px] font-bold ${
                      node.tier === 1
                        ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-300"
                        : node.tier === 2
                        ? "bg-sky-100 text-sky-800 dark:bg-sky-500/20 dark:text-sky-300"
                        : "bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300"
                    }`}
                  >
                    TIER {node.tier}
                  </span>
                  <h3 className="mt-1.5 text-sm font-semibold">{node.name}</h3>
                  <p className="text-[11px] text-[var(--text-muted)]">{node.area}</p>
                </div>
                <span className="inline-flex items-center gap-1 rounded-full bg-[var(--bg-subtle)] px-2 py-0.5 font-mono text-[10px] font-semibold">
                  <ShieldCheck className="h-3 w-3 text-emerald-600" />
                  {Math.round(node.reliability_score * 100)}%
                </span>
              </div>

              <div className="mt-4">
                <div className="mb-1 flex justify-between text-xs">
                  <span className="text-[var(--text-muted)]">
                    {node.tier === 3 ? "Daily Organic Capacity" : "Live Fridge Availability"}
                  </span>
                  <span className={`font-mono font-semibold ${isFull ? "text-rose-600" : ""}`}>
                    {isFull ? "FRIDGE FULL" : `${node.available_fridge_kg} / ${node.max_fridge_kg} kg`}
                  </span>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-[var(--bg-subtle)]">
                  <div
                    className={`h-full rounded-full ${
                      isFull ? "bg-rose-500" : node.tier === 1 ? "bg-emerald-600" : node.tier === 2 ? "bg-sky-600" : "bg-amber-500"
                    }`}
                    style={{ width: `${isFull ? 100 : pct}%` }}
                  />
                </div>
              </div>

              <div className="mt-3 flex items-center justify-between border-t border-[var(--border-hairline)] pt-2.5 text-[11px] text-[var(--text-muted)]">
                <span className="inline-flex items-center gap-1">
                  <Globe className="h-3 w-3" /> WhatsApp: {node.preferred_lang.toUpperCase()}
                </span>
                <span className="font-mono">
                  {node.lat.toFixed(4)}, {node.lng.toFixed(4)}
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
