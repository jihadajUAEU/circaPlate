"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  Clock,
  Cpu,
  DollarSign,
  FileDown,
  Leaf,
  MessageSquare,
  Mic,
  QrCode,
  RefreshCw,
  Send,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Square,
  Truck,
  Utensils,
  Zap,
} from "lucide-react";
import { DubaiLiveMap } from "@/components/DubaiLiveMap";
import type { RecipientNode, RescueBatchState } from "@/types/rescue";

export default function CircaPlateCommandCenter() {
  const [batch, setBatch] = useState<RescueBatchState | null>(null);
  const [recentBatches, setRecentBatches] = useState<
    Array<{
      batch_id: string;
      donor_site_name: string;
      source_channel: string;
      status: string;
      total_kg: number;
      meals_saved: number;
      created_at: string;
    }>
  >([]);
  const [recipients, setRecipients] = useState<RecipientNode[]>([]);
  const [health, setHealth] = useState<{
    azure_openai_configured?: boolean;
    postgis_ready?: boolean;
    pgvector_ready?: boolean;
    blob_storage_configured?: boolean;
    redis_configured?: boolean;
  } | null>(null);

  // Intake controls
  const [channel, setChannel] = useState<"web" | "whatsapp">("web");
  const [donorSite, setDonorSite] = useState("Jumeirah Creekside Hotel — Main Banquet Kitchen");
  const [language, setLanguage] = useState("hi");
  const [textNote, setTextNote] = useState("");
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);

  // 5-second Voice Recorder
  const [isRecording, setIsRecording] = useState(false);
  const [audioBlob, setAudioBlob] = useState<Blob | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);

  // UI states
  const [loadingAction, setLoadingAction] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [supervisorNote, setSupervisorNote] = useState("Verified sealed trays & nut-free prep station");
  const hitlDialogRef = useRef<HTMLDialogElement | null>(null);

  async function refreshNetwork() {
    try {
      const [netRes, hRes, listRes] = await Promise.all([
        fetch("/api/network"),
        fetch("/api/health"),
        fetch("/api/rescues"),
      ]);
      if (netRes.ok) {
        const net = await netRes.json();
        setRecipients(net.recipients || []);
      }
      if (hRes.ok) {
        setHealth(await hRes.json());
      }
      if (listRes.ok) {
        const data = await listRes.json();
        setRecentBatches(data.batches || []);
      }
    } catch {
      // ignore initial offline poll
    }
  }

  async function loadSavedBatch(batchId: string) {
    const res = await fetch(`/api/rescues/${batchId}`);
    if (res.ok) {
      setBatch(await res.json());
    }
  }

  useEffect(() => {
    refreshNetwork();
  }, []);

  // Open native <dialog> when LangGraph pauses at AWAITING_HITL
  useEffect(() => {
    const dlg = hitlDialogRef.current;
    if (!dlg) return;
    if (batch?.status === "AWAITING_HITL" && !dlg.open) {
      dlg.showModal();
    } else if (batch?.status !== "AWAITING_HITL" && dlg.open) {
      dlg.close();
    }
  }, [batch?.status]);

  function handlePhotoSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0] || null;
    setPhotoFile(file);
    if (file) {
      const reader = new FileReader();
      reader.onload = () => setPhotoPreview(reader.result as string);
      reader.readAsDataURL(file);
    } else {
      setPhotoPreview(null);
    }
  }

  async function toggleVoiceRecording() {
    setErrorMsg(null);
    if (isRecording) {
      mediaRecorderRef.current?.stop();
      setIsRecording(false);
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mr = new MediaRecorder(stream);
      audioChunksRef.current = [];
      mr.ondataavailable = (ev) => {
        if (ev.data.size > 0) audioChunksRef.current.push(ev.data);
      };
      mr.onstop = () => {
        const blob = new Blob(audioChunksRef.current, { type: "audio/webm" });
        setAudioBlob(blob);
        stream.getTracks().forEach((t) => t.stop());
      };
      mr.start();
      mediaRecorderRef.current = mr;
      setIsRecording(true);
      // Auto-stop after 6 seconds for crisp 5s kitchen voice notes
      setTimeout(() => {
        if (mr.state === "recording") {
          mr.stop();
          setIsRecording(false);
        }
      }, 6000);
    } catch {
      setErrorMsg("Microphone permission unavailable — type a note or use a 1-click demo preset.");
    }
  }

  async function launchRescue(opts?: {
    preset?: string;
    overrideChannel?: "web" | "whatsapp";
    overrideNote?: string;
    overrideLang?: string;
  }) {
    setErrorMsg(null);
    setLoadingAction(opts?.preset || "intake");
    try {
      const form = new FormData();
      form.append("donor_site", donorSite);
      form.append("source_channel", opts?.overrideChannel || channel);
      form.append("language", opts?.overrideLang || language);
      form.append("text_note", opts?.overrideNote ?? textNote);
      if (opts?.preset) form.append("preset_scenario", opts.preset);
      if (photoFile && !opts?.preset) form.append("photo", photoFile);
      if (audioBlob && !opts?.preset) form.append("audio", audioBlob, "kitchen-voice.webm");

      const res = await fetch("/api/rescues/start", { method: "POST", body: form });
      if (!res.ok) throw new Error(`API error (${res.status})`);
      const data: RescueBatchState = await res.json();
      setBatch(data);
      await refreshNetwork();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to start rescue");
    } finally {
      setLoadingAction(null);
    }
  }

  async function handleHitl(approved: boolean) {
    if (!batch) return;
    setLoadingAction("hitl");
    try {
      const form = new FormData();
      form.append("approved", String(approved));
      form.append("supervisor_note", supervisorNote);
      const res = await fetch(`/api/rescues/${batch.batch_id}/hitl`, { method: "POST", body: form });
      if (res.ok) {
        setBatch(await res.json());
        await refreshNetwork();
      }
    } finally {
      setLoadingAction(null);
    }
  }

  async function triggerException(exceptionType: "shelter_full" | "courier_cancel") {
    if (!batch) return;
    setLoadingAction(exceptionType);
    try {
      const form = new FormData();
      form.append("exception_type", exceptionType);
      form.append("affected_recipient_id", "shelter-a");
      const res = await fetch(`/api/rescues/${batch.batch_id}/simulate-exception`, {
        method: "POST",
        body: form,
      });
      if (res.ok) {
        setBatch(await res.json());
        await refreshNetwork();
      }
    } finally {
      setLoadingAction(null);
    }
  }

  async function sendWhatsAppFullReply() {
    setLoadingAction("wa_full");
    try {
      const res = await fetch("/api/webhooks/whatsapp/inbound", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          from: "+971501112201",
          language: "ar",
          body: "FULL",
        }),
      });
      if (res.ok) {
        const data = await res.json();
        if (data.batch) setBatch(data.batch);
        await refreshNetwork();
      }
    } finally {
      setLoadingAction(null);
    }
  }

  async function verifyDualQr() {
    if (!batch) return;
    setLoadingAction("verify_qr");
    try {
      const res = await fetch(`/api/rescues/${batch.batch_id}/verify-qr`, { method: "POST" });
      if (res.ok) {
        setBatch(await res.json());
      }
    } finally {
      setLoadingAction(null);
    }
  }

  async function resetDemo() {
    await fetch("/api/network/reset", { method: "POST" });
    setBatch(null);
    setPhotoFile(null);
    setPhotoPreview(null);
    setAudioBlob(null);
    setTextNote("");
    await refreshNetwork();
  }

  const latencySeconds = batch ? (batch.total_latency_ms / 1000).toFixed(1) : "0.0";
  const aiCostFormatted = batch ? batch.total_ai_cost_usd.toFixed(3) : "0.000";

  return (
    <div className="min-h-screen pb-10">
      {/* PINNED TOP LIVE SPEED / COST / IMPACT TELEMETRY BAR */}
      <header className="sticky top-0 z-30 border-b border-emerald-900/50 bg-[#070b0e]/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-3 px-4 py-2.5">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-500/15 ring-1 ring-emerald-500/40">
              <Leaf className="h-5 w-5 text-emerald-400" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-sm font-bold tracking-tight text-white">CircaPlate AI</h1>
                <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-semibold text-emerald-300 ring-1 ring-emerald-500/30">
                  100% ZERO-LANDFILL AGENT
                </span>
              </div>
              <p className="text-[11px] text-slate-400">
                Neuro-Symbolic HACCP •{" "}
                {health?.postgis_ready ? "PostGIS Live" : "PostGIS"} •{" "}
                {health?.pgvector_ready ? "pgvector RAG Live" : "pgvector"} •{" "}
                {health?.blob_storage_configured ? "Azure Blob" : "Blob"}
              </p>
            </div>
          </div>

          {/* Live Telemetry Metrics */}
          <div className="flex flex-wrap items-center gap-2">
            <MetricPill
              icon={<Clock className="h-3.5 w-3.5 text-sky-400" />}
              label="Time"
              value={`${latencySeconds}s`}
              accent="text-sky-300"
            />
            <MetricPill
              icon={<Cpu className="h-3.5 w-3.5 text-violet-400" />}
              label="AI Cost"
              value={`$${aiCostFormatted}`}
              accent="text-violet-300"
            />
            <MetricPill
              icon={<Utensils className="h-3.5 w-3.5 text-emerald-400" />}
              label="Meals Saved"
              value={`${batch?.meals_saved ?? 0}`}
              accent="text-emerald-300"
            />
            <MetricPill
              icon={<Leaf className="h-3.5 w-3.5 text-teal-400" />}
              label="CO2e Avoided"
              value={`${batch?.co2e_avoided_kg ?? 0} kg`}
              accent="text-teal-300"
            />
            <MetricPill
              icon={<DollarSign className="h-3.5 w-3.5 text-amber-400" />}
              label="Value Saved"
              value={`$${batch?.value_recovered_usd?.toFixed(0) ?? 0}`}
              accent="text-amber-300"
            />
            <button
              type="button"
              onClick={resetDemo}
              className="flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs font-medium text-slate-300 hover:border-slate-500 hover:text-white"
              title="Reset Dubai fridge capacities for a fresh demo run"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Reset
            </button>
          </div>
        </div>
      </header>

      {/* MAIN 3-COLUMN COMMAND CENTER */}
      <main className="mx-auto mt-4 grid max-w-[1440px] grid-cols-1 gap-4 px-4 lg:grid-cols-12">
        {/* LEFT COLUMN: ZERO-HARDWARE MULTI-CHANNEL INTAKE (3 cols) */}
        <section className="space-y-4 lg:col-span-3">
          <div className="rounded-xl border border-slate-800 bg-[#0b1116] p-4">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-xs font-semibold tracking-wider text-slate-300 uppercase">
                1. Zero-Hardware Intake
              </h2>
              <span className="text-[10px] text-emerald-400">
                {health?.azure_openai_configured ? "Azure OpenAI Live" : "Demo + Live Ready"}
              </span>
            </div>

            {/* Channel Switcher: Web vs Inbound WhatsApp Bot */}
            <div className="mb-3 grid grid-cols-2 gap-1.5 rounded-lg bg-slate-900 p-1">
              <button
                type="button"
                onClick={() => setChannel("web")}
                className={`flex items-center justify-center gap-1.5 rounded-md py-1.5 text-xs font-medium transition ${
                  channel === "web"
                    ? "bg-emerald-600 text-white"
                    : "text-slate-400 hover:text-slate-200"
                }`}
              >
                <Camera className="h-3.5 w-3.5" /> Kitchen Web
              </button>
              <button
                type="button"
                onClick={() => setChannel("whatsapp")}
                className={`flex items-center justify-center gap-1.5 rounded-md py-1.5 text-xs font-medium transition ${
                  channel === "whatsapp"
                    ? "bg-emerald-600 text-white"
                    : "text-slate-400 hover:text-slate-200"
                }`}
              >
                <MessageSquare className="h-3.5 w-3.5" /> WhatsApp Bot
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="mb-1 block text-[11px] text-slate-400" htmlFor="donor-site">
                  Commercial Kitchen Site
                </label>
                <input
                  id="donor-site"
                  value={donorSite}
                  onChange={(e) => setDonorSite(e.target.value)}
                  className="w-full rounded-lg border border-slate-800 bg-slate-950 px-2.5 py-1.5 text-xs text-slate-100 focus:border-emerald-500 focus:outline-none"
                />
              </div>

              {/* Photo Upload -> GPT-4o Vision */}
              <div>
                <label className="mb-1 block text-[11px] text-slate-400" htmlFor="photo-upload">
                  Buffet / Tray Photo (GPT-4o Vision + EXIF Strip)
                </label>
                <label
                  htmlFor="photo-upload"
                  className="flex cursor-pointer flex-col items-center justify-center rounded-lg border border-dashed border-slate-700 bg-slate-950/70 p-3 text-center hover:border-emerald-500/60"
                >
                  {photoPreview ? (
                    <img
                      src={photoPreview}
                      alt="Uploaded food surplus preview"
                      className="max-h-28 rounded object-cover"
                    />
                  ) : (
                    <>
                      <Camera className="mb-1 h-5 w-5 text-emerald-400" />
                      <span className="text-[11px] text-slate-300">
                        Snap or upload tray / label photo
                      </span>
                      <span className="text-[10px] text-slate-500">
                        Reads trays, weights, packaging & expiry labels
                      </span>
                    </>
                  )}
                  <input
                    id="photo-upload"
                    type="file"
                    accept="image/*"
                    onChange={handlePhotoSelect}
                    className="hidden"
                  />
                </label>
              </div>

              {/* Multilingual 5-Second Voice Note + Text */}
              <div className="grid grid-cols-3 gap-2">
                <div className="col-span-1">
                  <label className="mb-1 block text-[11px] text-slate-400" htmlFor="lang-select">
                    Language
                  </label>
                  <select
                    id="lang-select"
                    value={language}
                    onChange={(e) => setLanguage(e.target.value)}
                    className="w-full rounded-lg border border-slate-800 bg-slate-950 px-2 py-1.5 text-xs text-slate-100"
                  >
                    <option value="hi">Hindi</option>
                    <option value="ar">Arabic</option>
                    <option value="ur">Urdu</option>
                    <option value="tl">Tagalog</option>
                    <option value="en">English</option>
                    <option value="es">Spanish</option>
                  </select>
                </div>
                <div className="col-span-2 flex items-end">
                  <button
                    type="button"
                    onClick={toggleVoiceRecording}
                    className={`flex w-full items-center justify-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition ${
                      isRecording
                        ? "animate-pulse bg-rose-600 text-white"
                        : audioBlob
                        ? "border border-emerald-500/40 bg-emerald-500/15 text-emerald-300"
                        : "border border-slate-700 bg-slate-900 text-slate-200 hover:border-emerald-500/50"
                    }`}
                  >
                    {isRecording ? (
                      <>
                        <Square className="h-3.5 w-3.5" /> Stop (5s Voice)
                      </>
                    ) : audioBlob ? (
                      <>
                        <CheckCircle2 className="h-3.5 w-3.5" /> Voice Note Ready
                      </>
                    ) : (
                      <>
                        <Mic className="h-3.5 w-3.5 text-emerald-400" /> Record 5s Voice
                      </>
                    )}
                  </button>
                </div>
              </div>

              <div>
                <label className="mb-1 block text-[11px] text-slate-400" htmlFor="kitchen-note">
                  {channel === "whatsapp"
                    ? "Inbound WhatsApp Message (any language)"
                    : "Kitchen Note / POS Payload (optional)"}
                </label>
                <textarea
                  id="kitchen-note"
                  rows={2}
                  value={textNote}
                  onChange={(e) => setTextNote(e.target.value)}
                  placeholder="e.g. 42 kg buffet surplus: chicken biryani 68°C, grilled veg, 1 warm dairy tray..."
                  className="w-full rounded-lg border border-slate-800 bg-slate-950 p-2 text-xs text-slate-100 placeholder:text-slate-600 focus:border-emerald-500 focus:outline-none"
                />
              </div>

              <button
                type="button"
                disabled={!!loadingAction}
                onClick={() => launchRescue()}
                className="flex w-full items-center justify-center gap-2 rounded-lg bg-emerald-500 px-3 py-2 text-xs font-semibold text-slate-950 shadow-lg shadow-emerald-500/20 hover:bg-emerald-400 disabled:opacity-50"
              >
                <Send className="h-3.5 w-3.5" />
                {loadingAction === "intake"
                  ? "Running 5-Agent Pipeline..."
                  : channel === "whatsapp"
                  ? "Send via WhatsApp Bot"
                  : "Run Autonomous Rescue"}
              </button>
            </div>

            {errorMsg && (
              <p className="mt-2 rounded-md border border-rose-500/40 bg-rose-950/40 p-2 text-[11px] text-rose-300">
                {errorMsg}
              </p>
            )}
          </div>

          {/* 1-CLICK CHAMPIONSHIP JURY DEMO PRESETS */}
          <div className="rounded-xl border border-emerald-900/40 bg-[#0b1116] p-4">
            <div className="mb-2.5 flex items-center gap-1.5">
              <Sparkles className="h-4 w-4 text-emerald-400" />
              <h2 className="text-xs font-semibold tracking-wider text-emerald-300 uppercase">
                1-Click Live Demo Scenarios
              </h2>
            </div>
            <div className="space-y-2">
              <button
                type="button"
                disabled={!!loadingAction}
                onClick={() => launchRescue({ preset: "flagship", overrideChannel: "web", overrideLang: "hi" })}
                className="w-full rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-2.5 text-left transition hover:bg-emerald-500/20"
              >
                <div className="text-xs font-semibold text-emerald-300">
                  Flagship 42 kg Banquet Rescue (Hindi)
                </div>
                <div className="mt-0.5 text-[11px] text-slate-400">
                  38 kg safe → Shelter A (22 kg) + B (16 kg); blocks 4 kg warm dairy → Tier 3 Compost
                </div>
              </button>

              <button
                type="button"
                disabled={!!loadingAction}
                onClick={() =>
                  launchRescue({
                    preset: "flagship",
                    overrideChannel: "whatsapp",
                    overrideLang: "ar",
                    overrideNote:
                      "لدينا 42 كجم فائض بوفيه: 22 كجم برياني دجاج ساخن 68°C، 16 كجم خضار مشوية، و4 كجم صينية كريمة خارج الثلاجة منذ 3 ساعات.",
                  })
                }
                className="w-full rounded-lg border border-sky-500/30 bg-sky-500/10 p-2.5 text-left transition hover:bg-sky-500/20"
              >
                <div className="text-xs font-semibold text-sky-300">
                  WhatsApp Bot Kitchen Intake (Arabic)
                </div>
                <div className="mt-0.5 text-[11px] text-slate-400">
                  Zero-app photo + Arabic WhatsApp message → full autonomous dispatch
                </div>
              </button>

              <button
                type="button"
                disabled={!!loadingAction}
                onClick={() =>
                  launchRescue({
                    preset: "borderline_hitl",
                    overrideChannel: "web",
                    overrideLang: "ar",
                  })
                }
                className="w-full rounded-lg border border-amber-500/30 bg-amber-500/10 p-2.5 text-left transition hover:bg-amber-500/20"
              >
                <div className="text-xs font-semibold text-amber-300">
                  Borderline Allergen HITL Pause (&lt;95%)
                </div>
                <div className="mt-0.5 text-[11px] text-slate-400">
                  Pauses LangGraph for Kitchen Supervisor 1-tap sign-off on unclear nut label
                </div>
              </button>
            </div>
          </div>

          {/* Persisted Rescue History (Azure PostgreSQL) */}
          {recentBatches.length > 0 && (
            <div className="rounded-xl border border-slate-800 bg-[#0b1116] p-3.5">
              <h2 className="mb-2 text-[11px] font-semibold tracking-wider text-slate-400 uppercase">
                Persisted Ledger (PostgreSQL)
              </h2>
              <div className="space-y-1.5">
                {recentBatches.slice(0, 5).map((r) => (
                  <button
                    key={r.batch_id}
                    type="button"
                    onClick={() => loadSavedBatch(r.batch_id)}
                    className="flex w-full items-center justify-between rounded-lg border border-slate-800/80 bg-slate-950/60 px-2.5 py-1.5 text-left text-[11px] hover:border-emerald-500/40"
                  >
                    <div>
                      <span className="font-mono text-emerald-400">{r.batch_id}</span>
                      <span className="ml-1.5 text-slate-400">
                        {r.total_kg}kg • {r.meals_saved} meals
                      </span>
                    </div>
                    <span className="rounded bg-slate-800 px-1.5 py-0.5 text-[9px] text-slate-300">
                      {r.status}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </section>

        {/* CENTER COLUMN: 5-AGENT PIPELINE + HACCP AUDIT + SELF-HEALING CONTROLS (5 cols) */}
        <section className="space-y-4 lg:col-span-5">
          {/* Self-Healing & Dual-QR Action Bar */}
          {batch && (
            <div className="rounded-xl border border-slate-800 bg-[#0b1116] p-3.5">
              <div className="mb-2 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Zap className="h-4 w-4 text-amber-400" />
                  <span className="text-xs font-semibold tracking-wider text-slate-200 uppercase">
                    Autonomous Curveball & Verification Controls
                  </span>
                </div>
                <span className="rounded bg-slate-800 px-2 py-0.5 font-mono text-[10px] text-slate-300">
                  {batch.batch_id} • {batch.status}
                </span>
              </div>

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={!!loadingAction || batch.status === "COMPLETED"}
                  onClick={() => triggerException("shelter_full")}
                  className="flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-rose-500/40 bg-rose-500/15 px-3 py-2 text-xs font-semibold text-rose-200 hover:bg-rose-500/25 disabled:opacity-40"
                >
                  <AlertTriangle className="h-3.5 w-3.5" />
                  {loadingAction === "shelter_full"
                    ? "Self-Healing (~3s)..."
                    : "Simulate Shelter A Full"}
                </button>

                <button
                  type="button"
                  disabled={!!loadingAction || batch.status === "COMPLETED"}
                  onClick={() => triggerException("courier_cancel")}
                  className="flex items-center justify-center gap-1.5 rounded-lg border border-amber-500/40 bg-amber-500/15 px-3 py-2 text-xs font-semibold text-amber-200 hover:bg-amber-500/25 disabled:opacity-40"
                >
                  <Truck className="h-3.5 w-3.5" />
                  Driver Cancel
                </button>

                <button
                  type="button"
                  disabled={!!loadingAction || batch.status === "COMPLETED" || batch.status === "AWAITING_HITL"}
                  onClick={verifyDualQr}
                  className="flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-emerald-500 px-3 py-2 text-xs font-semibold text-slate-950 hover:bg-emerald-400 disabled:opacity-40"
                >
                  <QrCode className="h-3.5 w-3.5" />
                  {batch.status === "COMPLETED" ? "Dual-QR Verified" : "Verify Dual-QR & Issue PDF"}
                </button>
              </div>
            </div>
          )}

          {/* Signed Scope 3 ESG Certificate Banner */}
          {batch?.esg_certificate && (
            <div className="rounded-xl border border-emerald-500/50 bg-gradient-to-r from-emerald-950/70 to-teal-950/50 p-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2 text-emerald-300">
                    <ShieldCheck className="h-5 w-5" />
                    <span className="text-sm font-bold">
                      Signed Scope 3 ESG Certificate Ready ({batch.esg_certificate.certificate_id})
                    </span>
                  </div>
                  <p className="mt-1 font-mono text-[11px] text-emerald-200/75">
                    SHA-256: {batch.esg_certificate.sha256_signature.slice(0, 28)}... •{" "}
                    {batch.esg_certificate.meals_saved} Meals •{" "}
                    {batch.esg_certificate.co2e_avoided_kg} kg CO2e • 100% Zero Landfill
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <a
                    href={`/esg/${batch.esg_certificate.certificate_id}`}
                    target="_blank"
                    rel="noreferrer"
                    className="rounded-lg border border-emerald-400/50 bg-emerald-500/20 px-2.5 py-2 text-xs font-semibold text-emerald-200 hover:bg-emerald-500/30"
                  >
                    Audit Page
                  </a>
                  <a
                    href={batch.esg_certificate.pdf_url}
                    target="_blank"
                    rel="noreferrer"
                    className="flex items-center gap-1.5 rounded-lg bg-emerald-400 px-3 py-2 text-xs font-bold text-slate-950 hover:bg-emerald-300"
                  >
                    <FileDown className="h-3.5 w-3.5" /> Signed PDF
                  </a>
                  <a
                    href={batch.esg_certificate.json_url}
                    target="_blank"
                    rel="noreferrer"
                    className="rounded-lg border border-emerald-500/40 px-2.5 py-2 text-xs font-medium text-emerald-200 hover:bg-emerald-500/15"
                  >
                    ERP JSON
                  </a>
                </div>
              </div>
            </div>
          )}

          {/* Neuro-Symbolic HACCP Per-Tray Triage */}
          <div className="rounded-xl border border-slate-800 bg-[#0b1116] p-4">
            <div className="mb-2.5 flex items-center justify-between">
              <h2 className="text-xs font-semibold tracking-wider text-slate-300 uppercase">
                2. Neuro-Symbolic HACCP Safety Gate (Per-Tray)
              </h2>
              {batch && (
                <span className="text-[11px] text-slate-400">
                  Safe: <strong className="text-emerald-400">{batch.safe_kg} kg</strong> • Compost:{" "}
                  <strong className="text-amber-400">{batch.unsafe_kg} kg</strong>
                </span>
              )}
            </div>

            {!batch ? (
              <div className="rounded-lg border border-dashed border-slate-800 p-6 text-center text-xs text-slate-500">
                Upload a buffet photo, speak a 5-second voice note, or click{" "}
                <strong className="text-emerald-400">Flagship 42 kg Banquet Rescue</strong> on the left to watch all 5 agents execute live.
              </div>
            ) : (
              <div className="space-y-2">
                {batch.english_summary && (
                  <div className="rounded-lg border border-slate-800 bg-slate-950/70 p-2.5 text-[11px] text-slate-300">
                    <span className="font-semibold text-emerald-400">
                      [{batch.detected_language.toUpperCase()} → EN Translation]:{" "}
                    </span>
                    {batch.english_summary}
                  </div>
                )}

                {batch.trays.map((tray) => {
                  const isUnsafe = tray.haccp_status === "UNSAFE";
                  const isBorderline = tray.haccp_status === "BORDERLINE";
                  return (
                    <div
                      key={tray.id}
                      className={`rounded-lg border p-2.5 ${
                        isUnsafe
                          ? "border-rose-500/40 bg-rose-950/20"
                          : isBorderline
                          ? "border-amber-500/40 bg-amber-950/20"
                          : "border-emerald-500/25 bg-emerald-950/10"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          {isUnsafe ? (
                            <ShieldAlert className="h-4 w-4 shrink-0 text-rose-400" />
                          ) : (
                            <ShieldCheck
                              className={`h-4 w-4 shrink-0 ${
                                isBorderline ? "text-amber-400" : "text-emerald-400"
                              }`}
                            />
                          )}
                          <span className="text-xs font-semibold text-slate-100">{tray.name}</span>
                        </div>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                            isUnsafe
                              ? "bg-rose-500/20 text-rose-300"
                              : isBorderline
                              ? "bg-amber-500/20 text-amber-300"
                              : "bg-emerald-500/20 text-emerald-300"
                          }`}
                        >
                          {tray.haccp_status} → TIER {tray.assigned_tier}
                        </span>
                      </div>
                      <p className="mt-1 text-[11px] text-slate-400">{tray.haccp_reason}</p>
                      <div className="mt-1.5 flex flex-wrap gap-2 font-mono text-[10px] text-slate-500">
                        <span>{tray.weight_kg} kg</span>
                        <span>• {tray.temp_c}°C</span>
                        <span>• {tray.hours_held}h held</span>
                        <span>• Rule: {tray.haccp_rule_cited}</span>
                        {tray.allergens.length > 0 && (
                          <span className="text-amber-300/80">
                            • Allergens: {tray.allergens.join(", ")}
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* 3-Tier Allocations & Live Agent Execution Trace */}
          {batch && (
            <div className="rounded-xl border border-slate-800 bg-[#0b1116] p-4">
              <h2 className="mb-2.5 text-xs font-semibold tracking-wider text-slate-300 uppercase">
                3. 3-Tier Dispatches & Agent Trace ({batch.telemetry.length} steps)
              </h2>

              <div className="mb-3 space-y-2">
                {batch.allocations.map((leg) => {
                  const isSuperseded = leg.status === "SUPERSEDED";
                  const isRerouted = leg.status === "REROUTED";
                  return (
                    <div
                      key={leg.id}
                      className={`rounded-lg border p-2.5 text-xs ${
                        isSuperseded
                          ? "border-rose-500/30 bg-rose-950/15 opacity-60 line-through"
                          : isRerouted
                          ? "border-sky-500/40 bg-sky-950/20"
                          : "border-slate-800 bg-slate-950/60"
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <span
                            className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${
                              leg.tier === 1
                                ? "bg-emerald-500/20 text-emerald-300"
                                : leg.tier === 2
                                ? "bg-sky-500/20 text-sky-300"
                                : "bg-amber-500/20 text-amber-300"
                            }`}
                          >
                            TIER {leg.tier}
                          </span>
                          <span className="font-semibold text-slate-100">{leg.recipient_name}</span>
                        </div>
                        <span className="font-mono text-[11px] font-bold text-white">
                          {leg.allocated_kg} kg
                        </span>
                      </div>
                      <div className="mt-1 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400">
                        <span>
                          {leg.courier_provider} • {leg.distance_km} km • ETA {leg.courier_eta_mins}m
                        </span>
                        <span className="font-mono text-[10px] text-emerald-300">
                          {leg.status} | QR:{" "}
                          <a
                            href={`/handoff/${leg.pickup_qr_token}`}
                            target="_blank"
                            rel="noreferrer"
                            className="underline hover:text-emerald-200"
                          >
                            {leg.pickup_qr_token}
                          </a>{" "}
                          →{" "}
                          <a
                            href={`/handoff/${leg.dropoff_qr_token}`}
                            target="_blank"
                            rel="noreferrer"
                            className="underline hover:text-emerald-200"
                          >
                            {leg.dropoff_qr_token}
                          </a>
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Atomic Agent Telemetry Feed */}
              <div className="space-y-1.5 border-t border-slate-800 pt-3">
                {batch.telemetry.map((ev) => (
                  <div
                    key={ev.id}
                    className="flex items-start justify-between gap-2 rounded-md bg-slate-950/70 px-2.5 py-1.5 text-[11px]"
                  >
                    <div>
                      <span
                        className={`font-semibold ${
                          ev.status === "healed"
                            ? "text-sky-400"
                            : ev.status === "blocked"
                            ? "text-rose-400"
                            : "text-emerald-400"
                        }`}
                      >
                        {ev.agent}
                      </span>
                      <span className="text-slate-500"> — {ev.action}: </span>
                      <span className="text-slate-300">{ev.detail}</span>
                    </div>
                    <span className="shrink-0 font-mono text-[10px] text-slate-500">
                      {(ev.duration_ms / 1000).toFixed(2)}s • ${ev.cost_usd.toFixed(4)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>

        {/* RIGHT COLUMN: DUBAI LIVE MAP + BI-DIRECTIONAL WHATSAPP FEED (4 cols) */}
        <section className="space-y-4 lg:col-span-4">
          <DubaiLiveMap recipients={recipients} allocations={batch?.allocations || []} />

          {/* Bi-Directional Live WhatsApp Comms Twin */}
          <div className="rounded-xl border border-slate-800 bg-[#0b1116] p-3.5">
            <div className="mb-2.5 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <MessageSquare className="h-4 w-4 text-emerald-400" />
                <div>
                  <h3 className="text-xs font-semibold tracking-wider text-slate-200 uppercase">
                    Live Bi-Directional WhatsApp Feed
                  </h3>
                  <p className="text-[10px] text-slate-500">
                    Inbound kitchen intake + localized charity alerts (AR / HI / UR / EN)
                  </p>
                </div>
              </div>
              {batch && batch.status === "DISPATCHED" && (
                <button
                  type="button"
                  onClick={sendWhatsAppFullReply}
                  className="rounded-md border border-rose-500/40 bg-rose-500/15 px-2 py-1 text-[10px] font-semibold text-rose-300 hover:bg-rose-500/25"
                >
                  Reply &quot;FULL&quot; via WA
                </button>
              )}
            </div>

            <div className="max-h-[340px] space-y-2 overflow-y-auto pr-1">
              {!batch || batch.whatsapp_messages.length === 0 ? (
                <div className="rounded-lg border border-dashed border-slate-800 p-4 text-center text-xs text-slate-500">
                  Localized WhatsApp dispatch alerts & inbound kitchen messages will stream here in real time.
                </div>
              ) : (
                batch.whatsapp_messages.map((msg) => {
                  const isInbound = msg.direction === "inbound";
                  return (
                    <div
                      key={msg.id}
                      className={`rounded-lg border p-2.5 text-xs ${
                        isInbound
                          ? "mr-4 border-slate-700 bg-slate-900/90"
                          : "ml-4 border-emerald-800/60 bg-emerald-950/35"
                      }`}
                    >
                      <div className="mb-1 flex items-center justify-between text-[10px]">
                        <span className="font-semibold text-emerald-300">
                          {isInbound ? `INBOUND • ${msg.sender_role}` : `TO: ${msg.recipient_name}`}
                        </span>
                        <span className="font-mono text-slate-500">
                          [{msg.language.toUpperCase()}] {msg.timestamp}
                        </span>
                      </div>
                      <p className="leading-relaxed text-slate-100" dir="auto">
                        {msg.body}
                      </p>
                      {msg.translated_en && (
                        <p className="mt-1 border-t border-slate-800 pt-1 text-[10px] text-slate-400">
                          EN: {msg.translated_en}
                        </p>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </section>
      </main>

      {/* NATIVE <dialog> FOR HUMAN-IN-THE-LOOP SUPERVISOR APPROVAL */}
      <dialog
        ref={hitlDialogRef}
        aria-labelledby="hitl-dialog-title"
        className="m-auto w-full max-w-md rounded-2xl border border-amber-500/40 bg-[#0b1116] p-5 text-slate-100 shadow-2xl"
      >
        <div className="flex items-center gap-2 text-amber-400">
          <AlertTriangle className="h-5 w-5" />
          <h1 id="hitl-dialog-title" className="text-sm font-bold">
            Human-in-the-Loop Supervisor Verification Required
          </h1>
        </div>
        <p className="mt-2 text-xs text-slate-300">{batch?.hitl_reason}</p>
        <div className="mt-3">
          <label htmlFor="supervisor-note" className="mb-1 block text-[11px] text-slate-400">
            Supervisor Verification Note (Logged to Scope 3 Audit Trail)
          </label>
          <input
            id="supervisor-note"
            value={supervisorNote}
            onChange={(e) => setSupervisorNote(e.target.value)}
            className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-slate-100"
          />
        </div>
        <div className="mt-4 flex justify-end gap-2">
          <button
            type="button"
            autoFocus
            onClick={() => handleHitl(false)}
            className="rounded-lg border border-rose-500/40 bg-rose-500/15 px-3 py-2 text-xs font-semibold text-rose-300 hover:bg-rose-500/25"
          >
            Reject → Tier 3 Compost
          </button>
          <button
            type="button"
            onClick={() => handleHitl(true)}
            className="rounded-lg bg-emerald-500 px-3 py-2 text-xs font-semibold text-slate-950 hover:bg-emerald-400"
          >
            Approve & Dispatch to Charities
          </button>
        </div>
      </dialog>
    </div>
  );
}

function MetricPill({
  icon,
  label,
  value,
  accent,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  accent: string;
}) {
  return (
    <div className="flex items-center gap-1.5 rounded-lg border border-slate-800 bg-slate-900/80 px-2.5 py-1">
      {icon}
      <span className="text-[10px] text-slate-400">{label}</span>
      <span className={`font-mono text-xs font-bold ${accent}`}>{value}</span>
    </div>
  );
}
