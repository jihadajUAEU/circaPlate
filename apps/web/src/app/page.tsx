"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  CheckCircle2,
  Clock,
  DollarSign,
  Leaf,
  MapPin,
  Plus,
  Truck,
  Utensils,
} from "lucide-react";
import { DubaiLeafletMap } from "@/components/DubaiLeafletMap";
import { StatusBadge } from "@/components/StatusBadge";
import type { RecipientNode } from "@/types/rescue";

interface RecentBatchRow {
  batch_id: string;
  donor_site_name: string;
  source_channel: string;
  status: string;
  total_kg: number;
  meals_saved: number;
  co2e_avoided_kg: number;
  ai_cost_usd: number;
  created_at: string;
}

export default function OperationsOverviewPage() {
  const [batches, setBatches] = useState<RecentBatchRow[]>([]);
  const [recipients, setRecipients] = useState<RecipientNode[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([fetch("/api/rescues"), fetch("/api/network")])
      .then(async ([rRes, nRes]) => {
        if (rRes.ok) {
          const d = await rRes.json();
          setBatches(d.batches || []);
        }
        if (nRes.ok) {
          const n = await nRes.json();
          setRecipients(n.recipients || []);
        }
      })
      .finally(() => setLoading(false));
  }, []);

  const totalMeals = batches.reduce((acc, b) => acc + (b.meals_saved || 0), 0);
  const totalCo2 = batches.reduce((acc, b) => acc + (b.co2e_avoided_kg || 0), 0);
  const totalKg = batches.reduce((acc, b) => acc + (b.total_kg || 0), 0);
  const avgCost =
    batches.length > 0
      ? batches.reduce((acc, b) => acc + (b.ai_cost_usd || 0), 0) / batches.length
      : 0.024;
  const estValueUsd = Math.round(totalKg * 6.2);

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold tracking-tight">Operations Overview</h2>
          <p className="mt-0.5 text-xs text-[var(--text-muted)]">
            Real-time commercial food surplus diversion, cold-chain dispatches & Scope 3 impact across Dubai.
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          <Link
            href="/network"
            className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 py-2 text-xs font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]"
          >
            View Cold-Chain Map
          </Link>
          <Link
            href="/intake"
            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-3.5 py-2 text-xs font-semibold text-white shadow-sm hover:bg-emerald-800 dark:bg-emerald-600 dark:hover:bg-emerald-500"
          >
            <Plus className="h-4 w-4" /> New Surplus Rescue
          </Link>
        </div>
      </div>

      {/* Executive KPI Row */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          label="Meals Delivered (Tier 1)"
          value={totalMeals.toLocaleString()}
          sub={`${totalKg.toFixed(1)} kg total surplus diverted`}
          icon={<Utensils className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />}
        />
        <KpiCard
          label="Scope 3 CO2e Avoided"
          value={`${totalCo2.toFixed(1)} kg`}
          sub="WRAP / GHG Protocol Cat. 5"
          icon={<Leaf className="h-4 w-4 text-teal-600 dark:text-teal-400" />}
        />
        <KpiCard
          label="Landfill Diversion Rate"
          value="100%"
          sub="3-Tier Zero-Landfill Routing"
          icon={<CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />}
        />
        <KpiCard
          label="Commercial Value & AI Cost"
          value={`$${estValueUsd.toLocaleString()}`}
          sub={`Avg. AI orchestration: $${avgCost.toFixed(3)} / rescue`}
          icon={<DollarSign className="h-4 w-4 text-amber-600 dark:text-amber-400" />}
        />
      </div>

      {/* Main 2-Column Content */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Recent Rescues Table */}
        <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] lg:col-span-7">
          <div className="flex items-center justify-between border-b border-[var(--border-hairline)] px-5 py-3.5">
            <div>
              <h3 className="text-sm font-semibold">Recent Autonomous Rescues</h3>
              <p className="text-[11px] text-[var(--text-muted)]">
                Persisted in Azure PostgreSQL • Click any batch to inspect agent trace & Dual-QR chain
              </p>
            </div>
            <Link
              href="/rescues"
              className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700 hover:underline dark:text-emerald-400"
            >
              View all <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          {loading ? (
            <div className="p-8 text-center text-xs text-[var(--text-muted)]">
              Loading rescue ledger...
            </div>
          ) : batches.length === 0 ? (
            <div className="p-10 text-center">
              <Truck className="mx-auto h-8 w-8 text-[var(--text-muted)] opacity-50" />
              <p className="mt-2 text-sm font-medium">No rescues recorded yet</p>
              <p className="mt-1 text-xs text-[var(--text-muted)]">
                Capture a kitchen surplus photo or voice note to run your first 3-tier zero-landfill dispatch.
              </p>
              <Link
                href="/intake"
                className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-800"
              >
                <Plus className="h-3.5 w-3.5" /> Start First Rescue
              </Link>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[11px] font-medium text-[var(--text-muted)]">
                    <th className="px-4 py-2.5">Batch</th>
                    <th className="px-4 py-2.5">Channel</th>
                    <th className="px-4 py-2.5">Volume</th>
                    <th className="px-4 py-2.5">Status</th>
                    <th className="px-4 py-2.5 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-hairline)]">
                  {batches.slice(0, 7).map((b) => (
                    <tr key={b.batch_id} className="transition hover:bg-[var(--bg-subtle)]/50">
                      <td className="px-4 py-3">
                        <div className="font-mono font-semibold text-[var(--text-primary)]">
                          {b.batch_id}
                        </div>
                        <div className="max-w-[180px] truncate text-[11px] text-[var(--text-muted)]">
                          {b.donor_site_name}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <span className="rounded-md bg-[var(--bg-subtle)] px-2 py-0.5 text-[10px] font-medium uppercase text-[var(--text-secondary)]">
                          {b.source_channel}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-mono font-medium">{b.total_kg} kg</div>
                        <div className="text-[10px] text-[var(--text-muted)]">
                          {b.meals_saved} meals • {b.co2e_avoided_kg} kg CO2e
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <StatusBadge status={b.status} />
                      </td>
                      <td className="px-4 py-3 text-right">
                        <Link
                          href={`/rescues/${b.batch_id}`}
                          className="inline-flex items-center gap-1 rounded-md border border-[var(--border-hairline)] px-2.5 py-1 text-[11px] font-medium text-[var(--text-secondary)] hover:border-emerald-500/50 hover:text-emerald-700 dark:hover:text-emerald-400"
                        >
                          Inspect <ArrowRight className="h-3 w-3" />
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Right Rail: Live Map Preview & Fridge Capacities */}
        <div className="space-y-4 lg:col-span-5">
          <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4">
            <div className="mb-3 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <MapPin className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                <h3 className="text-sm font-semibold">Dubai Cold-Chain Network</h3>
              </div>
              <Link
                href="/network"
                className="text-xs font-medium text-emerald-700 hover:underline dark:text-emerald-400"
              >
                Manage partners
              </Link>
            </div>
            <DubaiLeafletMap recipients={recipients} heightClass="h-[240px]" />
          </div>

          <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-sm font-semibold">Live Shelter Fridge Capacity</h3>
              <span className="flex items-center gap-1 text-[11px] text-[var(--text-muted)]">
                <Clock className="h-3 w-3" /> Redis Atomic Locks
              </span>
            </div>
            <div className="space-y-3">
              {recipients
                .filter((r) => r.tier !== 3)
                .map((r) => {
                  const pct = Math.max(0, Math.min(100, Math.round((r.available_fridge_kg / r.max_fridge_kg) * 100)));
                  const isFull = r.available_fridge_kg <= 0;
                  return (
                    <div key={r.id}>
                      <div className="mb-1 flex items-center justify-between text-xs">
                        <span className="font-medium">{r.short_label}</span>
                        <span
                          className={`font-mono text-[11px] ${
                            isFull ? "font-semibold text-rose-600" : "text-[var(--text-muted)]"
                          }`}
                        >
                          {isFull ? "FULL (0 kg)" : `${r.available_fridge_kg} / ${r.max_fridge_kg} kg free`}
                        </span>
                      </div>
                      <div className="h-2 overflow-hidden rounded-full bg-[var(--bg-subtle)]">
                        <div
                          className={`h-full rounded-full transition-all ${
                            isFull ? "bg-rose-500" : r.tier === 1 ? "bg-emerald-600" : "bg-sky-600"
                          }`}
                          style={{ width: `${isFull ? 100 : pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function KpiCard({
  label,
  value,
  sub,
  icon,
}: {
  label: string;
  value: string;
  sub: string;
  icon: React.ReactNode;
}) {
  return (
    <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4">
      <div className="flex items-center justify-between">
        <span className="text-xs font-medium text-[var(--text-muted)]">{label}</span>
        <div className="rounded-lg bg-[var(--bg-subtle)] p-1.5">{icon}</div>
      </div>
      <div className="mt-2 font-mono text-2xl font-bold tracking-tight">{value}</div>
      <p className="mt-1 text-[11px] text-[var(--text-muted)]">{sub}</p>
    </div>
  );
}
