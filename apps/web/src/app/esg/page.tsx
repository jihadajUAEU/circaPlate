"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Award, ExternalLink, FileDown, Leaf, ShieldCheck } from "lucide-react";

interface RescueRow {
  batch_id: string;
  donor_site_name: string;
  status: string;
  total_kg: number;
  meals_saved: number;
  co2e_avoided_kg: number;
  created_at: string;
}

export default function ESGLedgerPage() {
  const [rows, setRows] = useState<RescueRow[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/rescues")
      .then((r) => (r.ok ? r.json() : { batches: [] }))
      .then((d) => setRows(d.batches || []))
      .finally(() => setLoading(false));
  }, []);

  const completed = rows.filter((r) => r.status === "COMPLETED");
  const totalCo2 = rows.reduce((a, b) => a + (b.co2e_avoided_kg || 0), 0);
  const totalMeals = rows.reduce((a, b) => a + (b.meals_saved || 0), 0);
  const totalKg = rows.reduce((a, b) => a + (b.total_kg || 0), 0);

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold tracking-tight">Scope 3 ESG & Carbon Ledger</h2>
        <p className="mt-0.5 text-xs text-[var(--text-muted)]">
          Cryptographically signed GHG Protocol Scope 3 Category 5 certificates aligned with UAE ne&apos;ma (50% by 2030), EU CSRD & IFRS S2.
        </p>
      </div>

      {/* Compliance KPI Summary */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4">
          <div className="flex items-center gap-2 text-xs font-medium text-[var(--text-muted)]">
            <Leaf className="h-4 w-4 text-emerald-600" /> Verified CO2e Avoided
          </div>
          <div className="mt-2 font-mono text-2xl font-bold text-emerald-700 dark:text-emerald-400">
            {totalCo2.toFixed(1)} kg
          </div>
          <p className="mt-1 text-[11px] text-[var(--text-muted)]">WRAP category emission factors</p>
        </div>

        <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4">
          <div className="flex items-center gap-2 text-xs font-medium text-[var(--text-muted)]">
            <Award className="h-4 w-4 text-teal-600" /> Signed Certificates Minted
          </div>
          <div className="mt-2 font-mono text-2xl font-bold">{completed.length}</div>
          <p className="mt-1 text-[11px] text-[var(--text-muted)]">
            Archived permanently in Azure Blob Storage
          </p>
        </div>

        <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4">
          <div className="flex items-center gap-2 text-xs font-medium text-[var(--text-muted)]">
            <ShieldCheck className="h-4 w-4 text-emerald-600" /> Total Food Diverted
          </div>
          <div className="mt-2 font-mono text-2xl font-bold">
            {totalKg.toFixed(1)} kg
          </div>
          <p className="mt-1 text-[11px] text-[var(--text-muted)]">
            {totalMeals} meals • 100% zero landfill
          </p>
        </div>
      </div>

      {/* Certificates Table */}
      <div className="overflow-hidden rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)]">
        <div className="border-b border-[var(--border-hairline)] px-5 py-3.5">
          <h3 className="text-sm font-semibold">Audit-Ready Scope 3 ESG Certificates</h3>
        </div>

        {loading ? (
          <div className="p-8 text-center text-xs text-[var(--text-muted)]">Loading certificates...</div>
        ) : completed.length === 0 ? (
          <div className="p-10 text-center text-xs text-[var(--text-muted)]">
            No completed Dual-QR certificates yet. Open any dispatched rescue and verify Dual-QR handoff to mint a signed Scope 3 PDF.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[11px] font-medium text-[var(--text-muted)]">
                  <th className="px-4 py-3">Certificate ID</th>
                  <th className="px-4 py-3">Donor Site</th>
                  <th className="px-4 py-3">Meals Saved</th>
                  <th className="px-4 py-3">CO2e Avoided</th>
                  <th className="px-4 py-3 text-right">Verification & Export</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-hairline)]">
                {completed.map((r) => {
                  const certId = `ESG-${r.batch_id.slice(-6).toUpperCase()}`;
                  return (
                    <tr key={r.batch_id} className="hover:bg-[var(--bg-subtle)]/50">
                      <td className="px-4 py-3 font-mono font-semibold text-emerald-700 dark:text-emerald-400">
                        {certId}
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-medium">{r.donor_site_name}</div>
                        <div className="text-[10px] text-[var(--text-muted)]">{r.created_at}</div>
                      </td>
                      <td className="px-4 py-3 font-mono">{r.meals_saved}</td>
                      <td className="px-4 py-3 font-mono font-medium">{r.co2e_avoided_kg} kg</td>
                      <td className="px-4 py-3">
                        <div className="flex justify-end gap-2">
                          <Link
                            href={`/esg/${certId}`}
                            className="inline-flex items-center gap-1 rounded-md border border-[var(--border-hairline)] px-2.5 py-1 text-[11px] font-medium hover:border-emerald-500/50"
                          >
                            Audit Page <ExternalLink className="h-3 w-3" />
                          </Link>
                          <a
                            href={`/api/rescues/${r.batch_id}/esg.pdf`}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 rounded-md bg-emerald-700 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-emerald-800"
                          >
                            <FileDown className="h-3 w-3" /> PDF
                          </a>
                          <a
                            href={`/api/rescues/${r.batch_id}/esg.json`}
                            target="_blank"
                            rel="noreferrer"
                            className="rounded-md border border-[var(--border-hairline)] px-2 py-1 text-[11px] font-medium hover:bg-[var(--bg-subtle)]"
                          >
                            JSON
                          </a>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
