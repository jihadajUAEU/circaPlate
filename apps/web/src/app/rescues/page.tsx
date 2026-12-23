"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, Plus, Search } from "lucide-react";
import { StatusBadge } from "@/components/StatusBadge";

interface RescueRow {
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

export default function RescuesLedgerPage() {
  const [rows, setRows] = useState<RescueRow[]>([]);
  const [filter, setFilter] = useState<string>("ALL");
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/rescues")
      .then((r) => (r.ok ? r.json() : { batches: [] }))
      .then((d) => setRows(d.batches || []))
      .finally(() => setLoading(false));
  }, []);

  const filtered = rows.filter((r) => {
    const matchStatus = filter === "ALL" || r.status === filter;
    const q = query.trim().toLowerCase();
    const matchQuery =
      !q ||
      r.batch_id.toLowerCase().includes(q) ||
      r.donor_site_name.toLowerCase().includes(q) ||
      r.source_channel.toLowerCase().includes(q);
    return matchStatus && matchQuery;
  });

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold tracking-tight">Rescue Ledger</h2>
          <p className="mt-0.5 text-xs text-[var(--text-muted)]">
            Complete audit log of autonomous food-surplus rescues persisted in Azure PostgreSQL.
          </p>
        </div>
        <Link
          href="/intake"
          className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-800 dark:bg-emerald-600"
        >
          <Plus className="h-4 w-4" /> New Surplus Rescue
        </Link>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-3">
        <div className="flex flex-wrap gap-1.5">
          {["ALL", "DISPATCHED", "AWAITING_HITL", "COMPLETED"].map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => setFilter(s)}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                filter === s
                  ? "bg-emerald-700 text-white dark:bg-emerald-600"
                  : "text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]"
              }`}
            >
              {s === "ALL" ? "All Runs" : s.replace("_", " ")}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="pointer-events-none absolute top-2.5 left-2.5 h-3.5 w-3.5 text-[var(--text-muted)]" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search batch ID or kitchen..."
            className="w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] py-1.5 pr-3 pl-8 text-xs focus:border-emerald-600 focus:outline-none"
          />
        </div>
      </div>

      {/* Table */}
      <div className="overflow-hidden rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)]">
        {loading ? (
          <div className="p-8 text-center text-xs text-[var(--text-muted)]">Loading rescues...</div>
        ) : filtered.length === 0 ? (
          <div className="p-10 text-center text-xs text-[var(--text-muted)]">
            No matching rescues found.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[11px] font-medium text-[var(--text-muted)]">
                  <th className="px-4 py-3">Batch ID</th>
                  <th className="px-4 py-3">Donor Kitchen</th>
                  <th className="px-4 py-3">Channel</th>
                  <th className="px-4 py-3">Diverted</th>
                  <th className="px-4 py-3">Meals / CO2e</th>
                  <th className="px-4 py-3">AI Cost</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Workspace</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-hairline)]">
                {filtered.map((r) => (
                  <tr key={r.batch_id} className="hover:bg-[var(--bg-subtle)]/50">
                    <td className="px-4 py-3 font-mono font-semibold">{r.batch_id}</td>
                    <td className="px-4 py-3">
                      <div className="font-medium">{r.donor_site_name}</div>
                      <div className="text-[10px] text-[var(--text-muted)]">{r.created_at}</div>
                    </td>
                    <td className="px-4 py-3">
                      <span className="rounded bg-[var(--bg-subtle)] px-2 py-0.5 text-[10px] font-semibold uppercase text-[var(--text-secondary)]">
                        {r.source_channel}
                      </span>
                    </td>
                    <td className="px-4 py-3 font-mono font-medium">{r.total_kg} kg</td>
                    <td className="px-4 py-3">
                      <span className="font-mono font-semibold text-emerald-700 dark:text-emerald-400">
                        {r.meals_saved} meals
                      </span>
                      <span className="ml-1.5 text-[11px] text-[var(--text-muted)]">
                        ({r.co2e_avoided_kg} kg)
                      </span>
                    </td>
                    <td className="px-4 py-3 font-mono text-[var(--text-secondary)]">
                      ${(r.ai_cost_usd || 0).toFixed(4)}
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={r.status} />
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Link
                        href={`/rescues/${r.batch_id}`}
                        className="inline-flex items-center gap-1 rounded-md border border-[var(--border-hairline)] px-2.5 py-1 text-[11px] font-medium hover:border-emerald-500/50"
                      >
                        Open <ArrowRight className="h-3 w-3" />
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
