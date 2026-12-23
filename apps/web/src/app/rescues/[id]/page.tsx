"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  AlertTriangle,
  ArrowLeft,
  ChevronDown,
  Clock,
  Cpu,
  DollarSign,
  FileDown,
  Leaf,
  Loader2,
  MessageSquare,
  QrCode,
  ShieldAlert,
  ShieldCheck,
  Truck,
  Utensils,
} from "lucide-react";
import { DubaiLeafletMap } from "@/components/DubaiLeafletMap";
import { StatusBadge } from "@/components/StatusBadge";
import type { RecipientNode, RescueBatchState } from "@/types/rescue";

export default function RescueDetailWorkspacePage() {
  const params = useParams<{ id: string }>();
  const batchId = params?.id || "";

  const [batch, setBatch] = useState<RescueBatchState | null>(null);
  const [recipients, setRecipients] = useState<RecipientNode[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [eventsMenuOpen, setEventsMenuOpen] = useState(false);
  const [supervisorNote, setSupervisorNote] = useState("Allergen label checked & verified sealed");

  async function loadAll() {
    const [bRes, nRes] = await Promise.all([
      fetch(`/api/rescues/${encodeURIComponent(batchId)}`),
      fetch("/api/network"),
    ]);
    if (bRes.ok) setBatch(await bRes.json());
    if (nRes.ok) {
      const n = await nRes.json();
      setRecipients(n.recipients || []);
    }
    setLoading(false);
  }

  useEffect(() => {
    if (batchId) loadAll();
  }, [batchId]);

  async function handleHitl(approved: boolean) {
    if (!batch) return;
    setBusy("hitl");
    const form = new FormData();
    form.append("approved", String(approved));
    form.append("supervisor_note", supervisorNote);
    const res = await fetch(`/api/rescues/${batch.batch_id}/hitl`, { method: "POST", body: form });
    if (res.ok) setBatch(await res.json());
    await loadAll();
    setBusy(null);
  }

  async function handleFieldEvent(type: "shelter_full" | "courier_cancel") {
    if (!batch) return;
    setEventsMenuOpen(false);
    setBusy(type);
    const form = new FormData();
    form.append("exception_type", type);
    form.append("affected_recipient_id", "shelter-a");
    const res = await fetch(`/api/rescues/${batch.batch_id}/simulate-exception`, {
      method: "POST",
      body: form,
    });
    if (res.ok) setBatch(await res.json());
    await loadAll();
    setBusy(null);
  }

  async function handleVerifyQr() {
    if (!batch) return;
    setBusy("qr");
    const res = await fetch(`/api/rescues/${batch.batch_id}/verify-qr`, { method: "POST" });
    if (res.ok) setBatch(await res.json());
    setBusy(null);
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20 text-xs text-[var(--text-muted)]">
        <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Loading rescue workspace...
      </div>
    );
  }

  if (!batch) {
    return (
      <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-8 text-center">
        <p className="text-sm font-semibold">Rescue batch not found</p>
        <Link href="/rescues" className="mt-3 inline-block text-xs text-emerald-700 hover:underline">
          Return to Rescue Ledger
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Top Breadcrumb + Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <Link
            href="/rescues"
            className="mb-1 inline-flex items-center gap-1 text-xs font-medium text-[var(--text-muted)] hover:text-emerald-700"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Rescue Ledger
          </Link>
          <div className="flex flex-wrap items-center gap-2.5">
            <h2 className="font-mono text-xl font-bold tracking-tight">{batch.batch_id}</h2>
            <StatusBadge status={batch.status} />
            <span className="rounded-md bg-[var(--bg-subtle)] px-2 py-0.5 text-[11px] font-medium text-[var(--text-secondary)]">
              {batch.source_channel.toUpperCase()} • {batch.detected_language.toUpperCase()}
            </span>
          </div>
          <p className="mt-0.5 text-xs text-[var(--text-muted)]">
            {batch.donor_site_name} • {batch.created_at}
          </p>
        </div>

        {/* Clean Operational Action Controls */}
        <div className="flex flex-wrap items-center gap-2">
          {batch.status === "DISPATCHED" && (
            <>
              <div className="relative">
                <button
                  type="button"
                  disabled={!!busy}
                  onClick={() => setEventsMenuOpen((v) => !v)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 py-2 text-xs font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]"
                >
                  {busy === "shelter_full" || busy === "courier_cancel" ? (
                    <>
                      <Loader2 className="h-3.5 w-3.5 animate-spin text-rose-600" /> Self-Healing...
                    </>
                  ) : (
                    <>
                      Field Events <ChevronDown className="h-3.5 w-3.5" />
                    </>
                  )}
                </button>
                {eventsMenuOpen && (
                  <div className="absolute right-0 z-30 mt-1.5 w-60 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-1.5 shadow-xl">
                    <button
                      type="button"
                      onClick={() => handleFieldEvent("shelter_full")}
                      className="flex w-full items-start gap-2 rounded-lg px-3 py-2 text-left text-xs hover:bg-[var(--bg-subtle)]"
                    >
                      <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose-600" />
                      <div>
                        <div className="font-semibold">Report Shelter A Full</div>
                        <div className="text-[10px] text-[var(--text-muted)]">
                          Triggers ~3s autonomous reroute
                        </div>
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleFieldEvent("courier_cancel")}
                      className="flex w-full items-start gap-2 rounded-lg px-3 py-2 text-left text-xs hover:bg-[var(--bg-subtle)]"
                    >
                      <Truck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600" />
                      <div>
                        <div className="font-semibold">Report Courier Cancelled</div>
                        <div className="text-[10px] text-[var(--text-muted)]">
                          Auto-books backup chilled van
                        </div>
                      </div>
                    </button>
                  </div>
                )}
              </div>

              <button
                type="button"
                disabled={!!busy}
                onClick={handleVerifyQr}
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-3.5 py-2 text-xs font-semibold text-white shadow-sm hover:bg-emerald-800 dark:bg-emerald-600"
              >
                {busy === "qr" ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <QrCode className="h-3.5 w-3.5" />
                )}
                Verify Dual-QR & Issue Scope 3 PDF
              </button>
            </>
          )}
        </div>
      </div>

      {/* Run Speed / Cost / Impact Telemetry Strip */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        <MiniStat icon={<Clock className="h-3.5 w-3.5 text-sky-600" />} label="Orchestration" value={`${(batch.total_latency_ms / 1000).toFixed(1)}s`} />
        <MiniStat icon={<Cpu className="h-3.5 w-3.5 text-violet-600" />} label="AI Compute Cost" value={`$${batch.total_ai_cost_usd.toFixed(4)}`} />
        <MiniStat icon={<Utensils className="h-3.5 w-3.5 text-emerald-600" />} label="Meals Saved" value={`${batch.meals_saved}`} />
        <MiniStat icon={<Leaf className="h-3.5 w-3.5 text-teal-600" />} label="CO2e Avoided" value={`${batch.co2e_avoided_kg} kg`} />
        <MiniStat icon={<DollarSign className="h-3.5 w-3.5 text-amber-600" />} label="Value Saved" value={`$${batch.value_recovered_usd.toFixed(0)}`} />
        <MiniStat icon={<ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />} label="Landfill Diverted" value={`${batch.landfill_diverted_pct}%`} />
      </div>

      {/* Inline Human-in-the-Loop Supervisor Banner */}
      {batch.status === "AWAITING_HITL" && (
        <div className="rounded-xl border border-amber-400/60 bg-amber-50 p-4 dark:border-amber-500/40 dark:bg-amber-950/30">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="max-w-xl">
              <div className="flex items-center gap-2 text-sm font-bold text-amber-900 dark:text-amber-300">
                <AlertTriangle className="h-4 w-4" /> Supervisor Verification Required (HITL Gate)
              </div>
              <p className="mt-1 text-xs text-amber-800 dark:text-amber-200/80">{batch.hitl_reason}</p>
              <input
                value={supervisorNote}
                onChange={(e) => setSupervisorNote(e.target.value)}
                placeholder="Supervisor audit note..."
                className="mt-2.5 w-full rounded-lg border border-amber-300 bg-white px-3 py-1.5 text-xs text-slate-900 dark:border-amber-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                disabled={!!busy}
                onClick={() => handleHitl(false)}
                className="rounded-lg border border-rose-500/40 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-100 dark:bg-rose-950/40 dark:text-rose-300"
              >
                Reject → Tier 3 Compost
              </button>
              <button
                type="button"
                disabled={!!busy}
                onClick={() => handleHitl(true)}
                className="rounded-lg bg-emerald-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-800"
              >
                Approve & Dispatch
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Signed Scope 3 ESG Certificate Banner */}
      {batch.esg_certificate && (
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-emerald-500/40 bg-[var(--brand-soft)] p-4">
          <div>
            <div className="flex items-center gap-2 text-sm font-bold text-emerald-900 dark:text-emerald-300">
              <ShieldCheck className="h-4 w-4" />
              Scope 3 ESG Certificate Issued ({batch.esg_certificate.certificate_id})
            </div>
            <p className="mt-0.5 font-mono text-[11px] text-emerald-800/80 dark:text-emerald-200/75">
              SHA-256: {batch.esg_certificate.sha256_signature.slice(0, 32)}... • Archived in Azure Blob Storage
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link
              href={`/esg/${batch.esg_certificate.certificate_id}`}
              className="rounded-lg border border-emerald-600/30 bg-[var(--bg-surface)] px-3 py-1.5 text-xs font-semibold text-emerald-800 hover:bg-emerald-50 dark:text-emerald-300"
            >
              Public Audit Page
            </Link>
            <a
              href={batch.esg_certificate.pdf_url}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-800"
            >
              <FileDown className="h-3.5 w-3.5" /> Signed PDF
            </a>
            <a
              href={batch.esg_certificate.json_url}
              target="_blank"
              rel="noreferrer"
              className="rounded-lg border border-emerald-600/30 px-3 py-1.5 text-xs font-medium text-emerald-800 dark:text-emerald-300"
            >
              ERP JSON
            </a>
          </div>
        </div>
      )}

      {/* Main 2-Column Workspace */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* LEFT COLUMN (7 cols): Vision/Voice Intake, HACCP Safety Table, Agent Timeline */}
        <div className="space-y-5 lg:col-span-7">
          {/* Multimodal Perception Summary */}
          <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5">
            <h3 className="text-xs font-semibold tracking-wider text-[var(--text-muted)] uppercase">
              Multimodal Vision & Voice Perception
            </h3>
            <div className="mt-3 flex flex-col gap-4 sm:flex-row">
              {batch.photo_preview_url && (
                <img
                  src={batch.photo_preview_url}
                  alt="EXIF-stripped surplus food intake"
                  className="h-28 w-36 shrink-0 rounded-lg border border-[var(--border-hairline)] object-cover"
                />
              )}
              <div className="space-y-2 text-xs">
                {batch.original_transcript && (
                  <p className="rounded-lg bg-[var(--bg-canvas)] p-2.5 text-[var(--text-secondary)]" dir="auto">
                    <span className="font-semibold text-[var(--text-primary)]">
                      Original [{batch.detected_language.toUpperCase()}]:{" "}
                    </span>
                    {batch.original_transcript}
                  </p>
                )}
                {batch.english_summary && (
                  <p className="text-[var(--text-primary)]">
                    <span className="font-semibold text-emerald-700 dark:text-emerald-400">
                      Structured English Summary:{" "}
                    </span>
                    {batch.english_summary}
                  </p>
                )}
              </div>
            </div>
          </div>

          {/* Neuro-Symbolic HACCP Safety Table */}
          <div className="overflow-hidden rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)]">
            <div className="flex items-center justify-between border-b border-[var(--border-hairline)] px-5 py-3.5">
              <h3 className="text-sm font-semibold">Neuro-Symbolic HACCP Safety Audit</h3>
              <span className="text-xs text-[var(--text-muted)]">
                Safe: <strong className="text-emerald-700 dark:text-emerald-400">{batch.safe_kg} kg</strong> •
                Tier 3 Compost: <strong className="text-amber-600">{batch.unsafe_kg} kg</strong>
              </span>
            </div>
            <div className="divide-y divide-[var(--border-hairline)]">
              {batch.trays.map((tray) => {
                const isUnsafe = tray.haccp_status === "UNSAFE";
                const isBorderline = tray.haccp_status === "BORDERLINE";
                return (
                  <div key={tray.id} className="p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        {isUnsafe ? (
                          <ShieldAlert className="h-4 w-4 text-rose-600" />
                        ) : (
                          <ShieldCheck
                            className={`h-4 w-4 ${isBorderline ? "text-amber-600" : "text-emerald-600"}`}
                          />
                        )}
                        <span className="text-xs font-semibold">{tray.name}</span>
                      </div>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                          isUnsafe
                            ? "bg-rose-50 text-rose-700 ring-1 ring-rose-600/20 dark:bg-rose-500/15 dark:text-rose-300"
                            : isBorderline
                            ? "bg-amber-50 text-amber-700 ring-1 ring-amber-600/20 dark:bg-amber-500/15 dark:text-amber-300"
                            : "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-600/20 dark:bg-emerald-500/15 dark:text-emerald-300"
                        }`}
                      >
                        {tray.haccp_status} → TIER {tray.assigned_tier}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-[var(--text-secondary)]">{tray.haccp_reason}</p>
                    <div className="mt-2 flex flex-wrap gap-3 font-mono text-[11px] text-[var(--text-muted)]">
                      <span>{tray.weight_kg} kg</span>
                      <span>{tray.temp_c}°C</span>
                      <span>{tray.hours_held}h held</span>
                      <span>Citation: {tray.haccp_rule_cited}</span>
                      {tray.allergens.length > 0 && (
                        <span className="text-amber-700 dark:text-amber-400">
                          Allergens: {tray.allergens.join(", ")}
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* 5-Agent Execution Timeline */}
          <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5">
            <h3 className="mb-3 text-sm font-semibold">5-Agent Orchestration Trace</h3>
            <ol className="space-y-3 border-l-2 border-[var(--border-hairline)] pl-4">
              {batch.telemetry.map((ev) => (
                <li key={ev.id} className="relative">
                  <span
                    className={`absolute -left-[21px] top-1 h-2.5 w-2.5 rounded-full ring-4 ring-[var(--bg-surface)] ${
                      ev.status === "healed"
                        ? "bg-sky-500"
                        : ev.status === "blocked"
                        ? "bg-rose-500"
                        : "bg-emerald-600"
                    }`}
                  />
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <span className="text-xs font-semibold">{ev.agent}</span>
                    <span className="font-mono text-[10px] text-[var(--text-muted)]">
                      {(ev.duration_ms / 1000).toFixed(2)}s • {ev.tokens_used} tok • ${ev.cost_usd.toFixed(4)}
                    </span>
                  </div>
                  <div className="text-[11px] font-medium text-[var(--text-secondary)]">{ev.action}</div>
                  <p className="mt-0.5 text-[11px] text-[var(--text-muted)]">{ev.detail}</p>
                </li>
              ))}
            </ol>
          </div>
        </div>

        {/* RIGHT COLUMN (5 cols): Live Dubai Leaflet Map + 3-Tier Dispatches + WhatsApp Log */}
        <div className="space-y-5 lg:col-span-5">
          <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4">
            <h3 className="mb-2.5 text-sm font-semibold">Live Cold-Chain Route Map</h3>
            <DubaiLeafletMap
              recipients={recipients}
              allocations={batch.allocations}
              heightClass="h-[260px]"
            />
          </div>

          {/* 3-Tier Dispatches */}
          <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4">
            <h3 className="mb-3 text-sm font-semibold">3-Tier Chilled Dispatches & Dual-QR</h3>
            <div className="space-y-2.5">
              {batch.allocations.map((leg) => {
                const isSuperseded = leg.status === "SUPERSEDED";
                return (
                  <div
                    key={leg.id}
                    className={`rounded-xl border p-3 text-xs ${
                      isSuperseded
                        ? "border-rose-300 bg-rose-50/50 opacity-60 line-through dark:border-rose-900 dark:bg-rose-950/20"
                        : leg.status === "REROUTED"
                        ? "border-sky-400/60 bg-sky-50/50 dark:border-sky-800 dark:bg-sky-950/20"
                        : "border-[var(--border-hairline)] bg-[var(--bg-canvas)]"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span
                          className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${
                            leg.tier === 1
                              ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-300"
                              : leg.tier === 2
                              ? "bg-sky-100 text-sky-800 dark:bg-sky-500/20 dark:text-sky-300"
                              : "bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300"
                          }`}
                        >
                          TIER {leg.tier}
                        </span>
                        <span className="font-semibold">{leg.recipient_name}</span>
                      </div>
                      <span className="font-mono font-bold">{leg.allocated_kg} kg</span>
                    </div>
                    <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2 text-[11px] text-[var(--text-muted)]">
                      <span>
                        {leg.courier_provider} • {leg.distance_km} km • ETA {leg.courier_eta_mins}m
                      </span>
                      <span className="font-mono text-[10px] font-semibold text-emerald-700 dark:text-emerald-400">
                        {leg.status}
                      </span>
                    </div>
                    {!isSuperseded && (
                      <div className="mt-2 flex items-center gap-2 border-t border-[var(--border-hairline)] pt-2 font-mono text-[10px]">
                        <Link
                          href={`/handoff/${leg.pickup_qr_token}`}
                          className="rounded bg-[var(--bg-surface)] px-2 py-0.5 ring-1 ring-[var(--border-hairline)] hover:ring-emerald-500"
                        >
                          Pickup QR: {leg.pickup_qr_token} {leg.pickup_verified ? "✓" : ""}
                        </Link>
                        <Link
                          href={`/handoff/${leg.dropoff_qr_token}`}
                          className="rounded bg-[var(--bg-surface)] px-2 py-0.5 ring-1 ring-[var(--border-hairline)] hover:ring-emerald-500"
                        >
                          Dropoff QR: {leg.dropoff_qr_token} {leg.dropoff_verified ? "✓" : ""}
                        </Link>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Dispatched WhatsApp Comms Preview */}
          <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4">
            <div className="mb-2.5 flex items-center justify-between">
              <div className="flex items-center gap-1.5 text-sm font-semibold">
                <MessageSquare className="h-4 w-4 text-emerald-600" /> Localized WhatsApp Alerts
              </div>
              <Link href="/messages" className="text-xs font-medium text-emerald-700 hover:underline dark:text-emerald-400">
                Open Inbox
              </Link>
            </div>
            <div className="max-h-56 space-y-2 overflow-y-auto">
              {batch.whatsapp_messages.map((m) => (
                <div
                  key={m.id}
                  className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-2.5 text-xs"
                >
                  <div className="flex items-center justify-between text-[10px] text-[var(--text-muted)]">
                    <span className="font-semibold text-[var(--text-primary)]">
                      {m.direction === "inbound" ? `INBOUND • ${m.sender_role}` : `TO: ${m.recipient_name}`}
                    </span>
                    <span className="font-mono">[{m.language.toUpperCase()}]</span>
                  </div>
                  <p className="mt-1 leading-relaxed" dir="auto">
                    {m.body}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function MiniStat({
  icon,
  label,
  value,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
}) {
  return (
    <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3.5 py-2.5">
      <div className="flex items-center gap-1.5 text-[11px] text-[var(--text-muted)]">
        {icon}
        {label}
      </div>
      <div className="mt-1 font-mono text-base font-bold">{value}</div>
    </div>
  );
}
