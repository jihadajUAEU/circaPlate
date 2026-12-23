"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft, CheckCircle2, FileDown, Leaf, ShieldCheck } from "lucide-react";
import type { RescueBatchState } from "@/types/rescue";

export default function PublicESGVerificationPage() {
  const params = useParams<{ certId: string }>();
  const certId = params?.certId || "";
  const [batch, setBatch] = useState<RescueBatchState | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!certId) return;
    fetch(`/api/esg/${encodeURIComponent(certId)}`)
      .then((r) => {
        if (!r.ok) throw new Error("Certificate not found in CircaPlate Scope 3 Ledger");
        return r.json();
      })
      .then((d) => setBatch(d))
      .catch((e) => setError(e.message));
  }, [certId]);

  return (
    <main className="mx-auto max-w-3xl px-4 py-8">
      <Link
        href="/esg"
        className="mb-5 inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700 hover:underline dark:text-emerald-400"
      >
        <ArrowLeft className="h-3.5 w-3.5" /> Back to ESG & Carbon Ledger
      </Link>

      {error ? (
        <div className="rounded-xl border border-rose-300 bg-rose-50 p-6 text-sm text-rose-700 dark:border-rose-800 dark:bg-rose-950/30 dark:text-rose-300">
          {error}
        </div>
      ) : !batch || !batch.esg_certificate ? (
        <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-8 text-center text-xs text-[var(--text-muted)]">
          Verifying cryptographic SHA-256 signature in Azure PostgreSQL...
        </div>
      ) : (
        <div className="space-y-4">
          <div className="rounded-2xl border border-emerald-500/40 bg-[var(--bg-surface)] p-6 shadow-sm">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <div className="inline-flex items-center gap-1.5 rounded-full bg-[var(--brand-soft)] px-2.5 py-1 text-[11px] font-semibold text-emerald-800 ring-1 ring-emerald-600/20 dark:text-emerald-300">
                  <CheckCircle2 className="h-3.5 w-3.5" /> CRYPTOGRAPHICALLY VERIFIED SCOPE 3 ESG RECORD
                </div>
                <h1 className="mt-3 text-xl font-bold">
                  Certificate {batch.esg_certificate.certificate_id}
                </h1>
                <p className="mt-1 text-xs text-[var(--text-muted)]">
                  Donor Site: <strong className="text-[var(--text-primary)]">{batch.donor_site_name}</strong> • Issued{" "}
                  {batch.esg_certificate.issued_at}
                </p>
              </div>
              <div className="flex gap-2">
                <a
                  href={batch.esg_certificate.pdf_url}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-800"
                >
                  <FileDown className="h-4 w-4" /> Signed PDF
                </a>
                <a
                  href={batch.esg_certificate.json_url}
                  target="_blank"
                  rel="noreferrer"
                  className="rounded-lg border border-[var(--border-hairline)] px-3 py-2 text-xs font-medium hover:bg-[var(--bg-subtle)]"
                >
                  ERP JSON
                </a>
              </div>
            </div>

            <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
              <StatBox label="Meals Delivered" value={`${batch.esg_certificate.meals_saved}`} />
              <StatBox label="CO2e Avoided" value={`${batch.esg_certificate.co2e_avoided_kg} kg`} />
              <StatBox label="Landfill Diverted" value={`${batch.esg_certificate.landfill_diverted_pct}%`} />
              <StatBox label="Value Recovered" value={`$${batch.esg_certificate.value_recovered_usd.toFixed(0)}`} />
            </div>

            <div className="mt-4 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3 font-mono text-[11px]">
              <div className="font-sans text-[10px] font-semibold text-emerald-700 uppercase dark:text-emerald-400">
                SHA-256 Chain-of-Custody Digest
              </div>
              <div className="mt-1 break-all text-[var(--text-secondary)]">
                {batch.esg_certificate.sha256_signature}
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5">
            <h2 className="mb-3 flex items-center gap-2 text-xs font-semibold tracking-wider text-[var(--text-muted)] uppercase">
              <ShieldCheck className="h-4 w-4 text-emerald-600" /> Verified Dual-QR Chain of Custody
            </h2>
            <div className="space-y-2">
              {batch.allocations.map((leg) => (
                <div
                  key={leg.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3 text-xs"
                >
                  <div>
                    <span className="mr-2 rounded bg-[var(--brand-soft)] px-1.5 py-0.5 text-[10px] font-bold text-emerald-800 dark:text-emerald-300">
                      TIER {leg.tier}
                    </span>
                    <strong>{leg.recipient_name}</strong>
                    <span className="ml-2 text-[var(--text-muted)]">({leg.allocated_kg} kg)</span>
                  </div>
                  <div className="font-mono text-[11px] text-emerald-700 dark:text-emerald-400">
                    {leg.status} • {leg.pickup_qr_token} → {leg.dropoff_qr_token}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <p className="flex items-center justify-center gap-1.5 text-center text-[11px] text-[var(--text-muted)]">
            <Leaf className="h-3.5 w-3.5 text-emerald-600" /> Zero Beneficiary PII Stored • Compliant with UAE PDPL, EU CSRD & GHG Protocol Scope 3 Cat. 5
          </p>
        </div>
      )}
    </main>
  );
}

function StatBox({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3">
      <div className="text-[10px] font-medium text-[var(--text-muted)] uppercase">{label}</div>
      <div className="mt-1 font-mono text-lg font-bold text-emerald-700 dark:text-emerald-400">
        {value}
      </div>
    </div>
  );
}
