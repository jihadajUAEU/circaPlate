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
        href="/"
        className="mb-6 inline-flex items-center gap-1.5 text-xs font-medium text-emerald-400 hover:text-emerald-300"
      >
        <ArrowLeft className="h-3.5 w-3.5" /> Back to CircaPlate AI Command Center
      </Link>

      {error ? (
        <div className="rounded-xl border border-rose-500/40 bg-rose-950/30 p-6 text-sm text-rose-200">
          {error}
        </div>
      ) : !batch || !batch.esg_certificate ? (
        <div className="rounded-xl border border-slate-800 bg-[#0b1116] p-8 text-center text-xs text-slate-400">
          Verifying cryptographic SHA-256 signature in Azure PostgreSQL...
        </div>
      ) : (
        <div className="space-y-4">
          <div className="rounded-2xl border border-emerald-500/40 bg-gradient-to-br from-emerald-950/60 via-[#0b1116] to-slate-950 p-6">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <div className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/15 px-2.5 py-1 text-[11px] font-semibold text-emerald-300 ring-1 ring-emerald-500/30">
                  <CheckCircle2 className="h-3.5 w-3.5" /> CRYPTOGRAPHICALLY VERIFIED SCOPE 3 ESG RECORD
                </div>
                <h1 className="mt-3 text-xl font-bold text-white">
                  Certificate {batch.esg_certificate.certificate_id}
                </h1>
                <p className="mt-1 text-xs text-slate-400">
                  Donor Site: <strong className="text-slate-200">{batch.donor_site_name}</strong> • Issued{" "}
                  {batch.esg_certificate.issued_at}
                </p>
              </div>
              <div className="flex gap-2">
                <a
                  href={batch.esg_certificate.pdf_url}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-400 px-3 py-2 text-xs font-bold text-slate-950 hover:bg-emerald-300"
                >
                  <FileDown className="h-4 w-4" /> Signed PDF
                </a>
                <a
                  href={batch.esg_certificate.json_url}
                  target="_blank"
                  rel="noreferrer"
                  className="rounded-lg border border-emerald-500/40 px-3 py-2 text-xs font-medium text-emerald-200 hover:bg-emerald-500/15"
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

            <div className="mt-4 rounded-lg border border-slate-800 bg-slate-950/80 p-3 font-mono text-[11px] text-slate-300">
              <div className="text-[10px] font-sans font-semibold text-emerald-400 uppercase">
                SHA-256 Chain-of-Custody Digest
              </div>
              <div className="mt-1 break-all">{batch.esg_certificate.sha256_signature}</div>
            </div>
          </div>

          <div className="rounded-xl border border-slate-800 bg-[#0b1116] p-5">
            <h2 className="mb-3 flex items-center gap-2 text-xs font-semibold tracking-wider text-slate-300 uppercase">
              <ShieldCheck className="h-4 w-4 text-emerald-400" /> Verified Dual-QR Chain of Custody
            </h2>
            <div className="space-y-2">
              {batch.allocations.map((leg) => (
                <div
                  key={leg.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-800 bg-slate-950/70 p-3 text-xs"
                >
                  <div>
                    <span className="mr-2 rounded bg-emerald-500/20 px-1.5 py-0.5 text-[10px] font-bold text-emerald-300">
                      TIER {leg.tier}
                    </span>
                    <strong className="text-slate-100">{leg.recipient_name}</strong>
                    <span className="ml-2 text-slate-400">({leg.allocated_kg} kg)</span>
                  </div>
                  <div className="font-mono text-[11px] text-emerald-300">
                    {leg.status} • {leg.pickup_qr_token} → {leg.dropoff_qr_token}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <p className="flex items-center justify-center gap-1.5 text-center text-[11px] text-slate-500">
            <Leaf className="h-3.5 w-3.5 text-emerald-500" /> Zero Beneficiary PII Stored • Compliant with UAE PDPL, EU CSRD & GHG Protocol Scope 3 Cat. 5
          </p>
        </div>
      )}
    </main>
  );
}

function StatBox({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border border-emerald-500/20 bg-slate-950/70 p-3">
      <div className="text-[10px] text-slate-400 uppercase">{label}</div>
      <div className="mt-1 font-mono text-lg font-bold text-emerald-300">{value}</div>
    </div>
  );
}
