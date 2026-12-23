"use client";

import React, { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Camera,
  CheckCircle2,
  Database,
  Loader2,
  MessageSquare,
  Mic,
  Send,
  ShieldCheck,
  Square,
  Upload,
} from "lucide-react";

type ChannelTab = "web" | "whatsapp" | "pos";

export default function SurplusIntakeStudioPage() {
  const router = useRouter();
  const [tab, setTab] = useState<ChannelTab>("web");
  const [donorSite, setDonorSite] = useState("Jumeirah Creekside Hotel — Main Banquet Kitchen");
  const [language, setLanguage] = useState("en");
  const [note, setNote] = useState("");
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);
  const [posPayload, setPosPayload] = useState(
    JSON.stringify(
      {
        pos_system: "Oracle Micros Simphony",
        outlet: "Main Banquet Buffet",
        near_expiry_items: [
          { dish: "Halal Chicken Biryani", weight_kg: 22, hold_temp_c: 68, hours_held: 1.2 },
          { dish: "Grilled Veg & Herb Pilaf", weight_kg: 16, hold_temp_c: 64, hours_held: 1.2 },
          { dish: "Creamy Mushroom Dairy Sauce", weight_kg: 4, hold_temp_c: 19.5, hours_held: 3.0 },
        ],
      },
      null,
      2
    )
  );

  // 5-second Voice Recorder
  const [isRecording, setIsRecording] = useState(false);
  const [audioBlob, setAudioBlob] = useState<Blob | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function onPhotoChange(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0] || null;
    setPhotoFile(f);
    if (f) {
      const reader = new FileReader();
      reader.onload = () => setPhotoPreview(reader.result as string);
      reader.readAsDataURL(f);
    } else {
      setPhotoPreview(null);
    }
  }

  async function toggleVoice() {
    setError(null);
    if (isRecording) {
      mediaRecorderRef.current?.stop();
      setIsRecording(false);
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mr = new MediaRecorder(stream);
      chunksRef.current = [];
      mr.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunksRef.current.push(ev.data);
      };
      mr.onstop = () => {
        setAudioBlob(new Blob(chunksRef.current, { type: "audio/webm" }));
        stream.getTracks().forEach((t) => t.stop());
      };
      mr.start();
      mediaRecorderRef.current = mr;
      setIsRecording(true);
      setTimeout(() => {
        if (mr.state === "recording") {
          mr.stop();
          setIsRecording(false);
        }
      }, 6000);
    } catch {
      setError("Microphone access unavailable — you can still upload a photo or type a kitchen note.");
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);

    try {
      const form = new FormData();
      form.append("donor_site", donorSite);
      form.append("source_channel", tab);
      form.append("language", language);

      if (tab === "pos") {
        form.append("text_note", posPayload);
      } else {
        form.append("text_note", note);
      }

      if (photoFile) form.append("photo", photoFile);
      if (audioBlob) form.append("audio", audioBlob, "kitchen-voice.webm");

      const res = await fetch("/api/rescues/start", { method: "POST", body: form });
      if (!res.ok) throw new Error(`Intake failed (${res.status})`);
      const batch = await res.json();
      router.push(`/rescues/${batch.batch_id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to start rescue");
      setSubmitting(false);
    }
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h2 className="text-xl font-bold tracking-tight">New Surplus Rescue</h2>
        <p className="mt-0.5 text-xs text-[var(--text-muted)]">
          Zero-hardware multimodal intake. Snap a buffet photo, speak a 5-second voice note in any language,
          or ingest a WhatsApp / POS expiry feed.
        </p>
      </div>

      {/* Channel Tabs */}
      <div className="grid grid-cols-3 gap-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-1.5">
        {[
          { id: "web", label: "Camera & 5s Voice", icon: Camera },
          { id: "whatsapp", label: "WhatsApp Bot", icon: MessageSquare },
          { id: "pos", label: "POS / ERP Feed", icon: Database },
        ].map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id as ChannelTab)}
              className={`flex items-center justify-center gap-2 rounded-lg py-2.5 text-xs font-semibold transition ${
                active
                  ? "bg-emerald-700 text-white shadow-sm dark:bg-emerald-600"
                  : "text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]"
              }`}
            >
              <Icon className="h-4 w-4" />
              {item.label}
            </button>
          );
        })}
      </div>

      <form
        onSubmit={handleSubmit}
        className="space-y-5 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 shadow-xs"
      >
        {/* Kitchen Site & Language */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="sm:col-span-2">
            <label htmlFor="site-input" className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]">
              Commercial Kitchen Site
            </label>
            <input
              id="site-input"
              value={donorSite}
              onChange={(e) => setDonorSite(e.target.value)}
              className="w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-xs focus:border-emerald-600 focus:outline-none"
            />
          </div>
          <div>
            <label htmlFor="lang-input" className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]">
              Staff Language
            </label>
            <select
              id="lang-input"
              value={language}
              onChange={(e) => setLanguage(e.target.value)}
              className="w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-xs focus:border-emerald-600 focus:outline-none"
            >
              <option value="en">English</option>
              <option value="ar">Arabic (العربية)</option>
              <option value="hi">Hindi (हिन्दी)</option>
              <option value="ur">Urdu (اردو)</option>
              <option value="tl">Tagalog</option>
              <option value="es">Spanish</option>
            </select>
          </div>
        </div>

        {tab === "pos" ? (
          <div>
            <label htmlFor="pos-json" className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]">
              POS / ERP Near-Expiry Webhook Payload (JSON)
            </label>
            <textarea
              id="pos-json"
              rows={9}
              value={posPayload}
              onChange={(e) => setPosPayload(e.target.value)}
              className="w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3 font-mono text-xs focus:border-emerald-600 focus:outline-none"
            />
          </div>
        ) : (
          <>
            {/* Photo Dropzone */}
            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <label htmlFor="photo-file" className="text-xs font-medium text-[var(--text-secondary)]">
                  Tray / Buffet Photo (Azure OpenAI Vision + Automatic EXIF Strip)
                </label>
                <span className="inline-flex items-center gap-1 text-[11px] text-emerald-700 dark:text-emerald-400">
                  <ShieldCheck className="h-3.5 w-3.5" /> UAE PDPL Privacy Compliant
                </span>
              </div>
              <label
                htmlFor="photo-file"
                className="flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-6 text-center transition hover:border-emerald-500/60"
              >
                {photoPreview ? (
                  <div className="space-y-2">
                    <img
                      src={photoPreview}
                      alt="Kitchen tray preview"
                      className="mx-auto max-h-48 rounded-lg object-cover shadow-sm"
                    />
                    <span className="inline-block text-xs font-medium text-emerald-700 dark:text-emerald-400">
                      Photo attached — click to replace
                    </span>
                  </div>
                ) : (
                  <>
                    <div className="flex h-11 w-11 items-center justify-center rounded-full bg-[var(--brand-soft)] text-emerald-700 dark:text-emerald-400">
                      <Upload className="h-5 w-5" />
                    </div>
                    <p className="mt-2.5 text-xs font-semibold">
                      Drop kitchen tray photo or click to open camera
                    </p>
                    <p className="mt-0.5 text-[11px] text-[var(--text-muted)]">
                      Vision model inspects trays, portion weights, packaging seal & printed expiry labels
                    </p>
                  </>
                )}
                <input
                  id="photo-file"
                  type="file"
                  accept="image/*"
                  onChange={onPhotoChange}
                  className="hidden"
                />
              </label>
            </div>

            {/* 5-Second Multilingual Voice Recorder + Note */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div className="sm:col-span-1">
                <span className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]">
                  5-Second Voice Note
                </span>
                <button
                  type="button"
                  onClick={toggleVoice}
                  className={`flex w-full items-center justify-center gap-2 rounded-xl border px-3 py-3 text-xs font-semibold transition ${
                    isRecording
                      ? "animate-pulse border-rose-500 bg-rose-600 text-white"
                      : audioBlob
                      ? "border-emerald-500/50 bg-[var(--brand-soft)] text-emerald-800 dark:text-emerald-300"
                      : "border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-primary)] hover:border-emerald-500/50"
                  }`}
                >
                  {isRecording ? (
                    <>
                      <Square className="h-4 w-4" /> Stop Recording
                    </>
                  ) : audioBlob ? (
                    <>
                      <CheckCircle2 className="h-4 w-4" /> Voice Captured
                    </>
                  ) : (
                    <>
                      <Mic className="h-4 w-4 text-emerald-600" /> Record Voice
                    </>
                  )}
                </button>
              </div>

              <div className="sm:col-span-2">
                <label htmlFor="staff-note" className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]">
                  {tab === "whatsapp"
                    ? "Inbound WhatsApp Message (Chef → CircaPlate Bot)"
                    : "Kitchen Notes (Optional — any language)"}
                </label>
                <textarea
                  id="staff-note"
                  rows={2}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="Describe trays, approximate kg, holding temp & time since prep (e.g. 30 kg Halal Chicken Biryani at 67°C, 4 kg warm cream tray)..."
                  className="w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-2.5 text-xs focus:border-emerald-600 focus:outline-none"
                />
              </div>
            </div>
          </>
        )}

        {error && (
          <div className="rounded-lg border border-rose-500/40 bg-rose-50 p-3 text-xs text-rose-700 dark:bg-rose-950/40 dark:text-rose-300">
            {error}
          </div>
        )}

        <div className="flex items-center justify-between border-t border-[var(--border-hairline)] pt-4">
          <p className="text-[11px] text-[var(--text-muted)]">
            Runs 5-Agent LangGraph Pipeline: Vision/Whisper → HACCP Gate → 3-Tier Split → Chilled Dispatch
          </p>
          <button
            type="submit"
            disabled={submitting}
            className="inline-flex items-center gap-2 rounded-xl bg-emerald-700 px-5 py-2.5 text-xs font-semibold text-white shadow-sm transition hover:bg-emerald-800 disabled:opacity-50 dark:bg-emerald-600 dark:hover:bg-emerald-500"
          >
            {submitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" /> Orchestrating Agents...
              </>
            ) : (
              <>
                <Send className="h-4 w-4" /> Dispatch Autonomous Rescue
              </>
            )}
          </button>
        </div>
      </form>
    </div>
  );
}
