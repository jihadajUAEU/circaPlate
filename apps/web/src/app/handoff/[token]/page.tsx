"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft, CheckCircle2, QrCode, ShieldCheck, Truck } from "lucide-react";
import type { AllocationLeg, ESGCertificateSummary } from "@/types/rescue";

interface HandoffInfo {
  token: string;
  qr_type: "pickup" | "dropoff";
  batch_id: string;
  donor_site_name?: string;
  batch_status: string;
  leg: AllocationLeg;
  esg_certificate?: ESGCertificateSummary | null;
}

export default function MobileQRHandoffPage() {
  const params = useParams<{ token: string }>();
  const token = params?.token || "";
  const [info, setInfo] = useState<HandoffInfo | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!token) return;
    fetch(`/api/handoff/${encodeURIComponent(token)}`)
      .then((r) => {
        if (!r.ok) throw new Error("QR handoff token not found");
        return r.json();
      })
      .then((d) => setInfo(d))
      .catch((e) => setError(e.message));
  }, [token]);

  async function confirmHandoff() {
    setSubmitting(true);
    try {
      const res = await fetch(`/api/handoff/${encodeURIComponent(token)}/verify`, {
        method: "POST",
      });
      if (!res.ok) throw new Error("Failed to verify QR token");
      const updated = await res.json();
      setInfo((prev) => ({ ...(prev || updated), ...updated }));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Verification error");
    } finally {
      setSubmitting(false);
    }
  }

  const isAlreadyVerified =
    info && (info.qr_type === "pickup" ? info.leg.pickup_verified : info.leg.dropoff_verified);

  return (
    <main className="mx-auto max-w-md px-4 py-8">
      <Link
        href="/"
        className="mb-5 inline-flex items-center gap-1.5 text-xs font-medium text-emerald-400 hover:text-emerald-300"
      >
        <ArrowLeft className="h-3.5 w-3.5" /> Back to Command Center
      </Link>

      {error ? (
        <div className="rounded-xl border border-rose-500/40 bg-rose-950/30 p-5 text-xs text-rose-200">
          {error}
        </div>
      ) : !info ? (
        <div className="rounded-xl border border-slate-800 bg-[#0b1116] p-8 text-center text-xs text-slate-400">
          Loading Dual-QR Handoff token {token}...
        </div>
      ) : (
        <div className="rounded-2xl border border-slate-800 bg-[#0b1116] p-5 shadow-xl">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/15 px-2.5 py-1 text-[10px] font-bold text-emerald-300 uppercase">
              <QrCode className="h-3.5 w-3.5" /> {info.qr_type} QR Handoff
            </span>
            <span className="font-mono text-xs text-slate-400">{info.token}</span>
          </div>

          <h1 className="mt-3 text-lg font-bold text-white">{info.leg.recipient_name}</h1>
          <p className="mt-1 text-xs text-slate-400">
            Tier {info.leg.tier} • {info.leg.allocated_kg} kg • {info.leg.courier_provider}
          </p>

          <div className="mt-4 space-y-2 rounded-lg border border-slate-800 bg-slate-950/70 p-3 text-xs">
            <div className="flex justify-between">
              <span className="text-slate-400">Cold-Chain Vehicle</span>
              <span className="text-slate-200">{info.leg.courier_vehicle}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">Current Leg Status</span>
              <span className="font-mono font-semibold text-emerald-400">{info.leg.status}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">Items</span>
              <span className="text-right text-slate-200">{info.leg.items.join(", ")}</span>
            </div>
          </div>

          {isAlreadyVerified ? (
            <div className="mt-5 rounded-xl border border-emerald-500/40 bg-emerald-950/40 p-4 text-center">
              <CheckCircle2 className="mx-auto h-7 w-7 text-emerald-400" />
              <p className="mt-2 text-xs font-semibold text-emerald-200">
                {info.qr_type === "pickup" ? "Kitchen Pickup Verified" : "Recipient Dropoff Verified"}
              </p>
              {info.esg_certificate && (
                <Link
                  href={`/esg/${info.esg_certificate.certificate_id}`}
                  className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-emerald-400 px-3 py-2 text-xs font-bold text-slate-950 hover:bg-emerald-300"
                >
                  <ShieldCheck className="h-4 w-4" /> View Signed Scope 3 Certificate
                </Link>
              )}
            </div>
          ) : (
            <button
              type="button"
              disabled={submitting}
              onClick={confirmHandoff}
              className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 px-4 py-3 text-xs font-bold text-slate-950 hover:bg-emerald-400 disabled:opacity-50"
            >
              <Truck className="h-4 w-4" />
              {submitting
                ? "Recording Cryptographic Handoff..."
                : info.qr_type === "pickup"
                ? "Confirm Kitchen Cold-Chain Pickup"
                : "Confirm Recipient Delivery & Sign Audit"}
            </button>
          )}
        </div>
      )}
    </main>
  );
}
