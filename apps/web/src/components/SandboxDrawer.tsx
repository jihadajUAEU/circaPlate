"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { FlaskConical, MessageSquare, RefreshCw, ShieldAlert, Sparkles, X } from "lucide-react";

interface Props {
  open: boolean;
  onClose: () => void;
}

export function SandboxDrawer({ open, onClose }: Props) {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  if (!open) return null;

  async function runScenario(opts: {
    id: string;
    preset: string;
    channel: "web" | "whatsapp";
    lang: string;
    note?: string;
  }) {
    setBusy(opts.id);
    setNotice(null);
    try {
      const form = new FormData();
      form.append("donor_site", "Jumeirah Creekside Hotel — Main Banquet Kitchen");
      form.append("source_channel", opts.channel);
      form.append("language", opts.lang);
      form.append("preset_scenario", opts.preset);
      if (opts.note) form.append("text_note", opts.note);

      const res = await fetch("/api/rescues/start", { method: "POST", body: form });
      if (!res.ok) throw new Error("Failed to launch scenario");
      const batch = await res.json();
      onClose();
      router.push(`/rescues/${batch.batch_id}`);
    } catch {
      setNotice("Could not reach API — please retry.");
    } finally {
      setBusy(null);
    }
  }

  async function resetDubaiNetwork() {
    setBusy("reset");
    await fetch("/api/network/reset", { method: "POST" });
    setNotice("Dubai shelter fridge capacities reset to default.");
    setBusy(null);
  }

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div className="flex-1 bg-slate-900/40 backdrop-blur-xs" onClick={onClose} />
      <div className="flex h-full w-full max-w-sm flex-col border-l border-[var(--border-hairline)] bg-[var(--bg-surface)] shadow-2xl">
        <div className="flex items-center justify-between border-b border-[var(--border-hairline)] px-5 py-4">
          <div className="flex items-center gap-2">
            <FlaskConical className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
            <h2 className="text-sm font-semibold">Live Sandbox & Test Triggers</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close sandbox drawer"
            className="rounded-md p-1 text-[var(--text-muted)] hover:bg-[var(--bg-subtle)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto p-5">
          <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
            Trigger realistic commercial hospitality surplus events against the live Azure OpenAI,
            PostGIS, pgvector, and Redis pipeline—without cluttering production screens.
          </p>

          <div className="space-y-2.5">
            <button
              type="button"
              disabled={!!busy}
              onClick={() =>
                runScenario({
                  id: "flagship",
                  preset: "flagship",
                  channel: "web",
                  lang: "hi",
                })
              }
              className="w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3.5 text-left transition hover:border-emerald-500/60"
            >
              <div className="flex items-center gap-2 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                <Sparkles className="h-3.5 w-3.5" />
                {busy === "flagship" ? "Dispatching..." : "42 kg Banquet Surplus (Hindi Voice)"}
              </div>
              <p className="mt-1 text-[11px] text-[var(--text-muted)]">
                38 kg safe split across Shelter A & B + 4 kg warm dairy blocked to Tier 3 Compost.
              </p>
            </button>

            <button
              type="button"
              disabled={!!busy}
              onClick={() =>
                runScenario({
                  id: "wa",
                  preset: "flagship",
                  channel: "whatsapp",
                  lang: "ar",
                  note: "لدينا 42 كجم فائض بوفيه: 22 كجم برياني دجاج ساخن 68°C، 16 كجم خضار مشوية، و4 كجم صينية كريمة خارج الثلاجة منذ 3 ساعات.",
                })
              }
              className="w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3.5 text-left transition hover:border-sky-500/60"
            >
              <div className="flex items-center gap-2 text-xs font-semibold text-sky-700 dark:text-sky-400">
                <MessageSquare className="h-3.5 w-3.5" />
                {busy === "wa" ? "Processing Webhook..." : "Inbound WhatsApp Kitchen Bot (Arabic)"}
              </div>
              <p className="mt-1 text-[11px] text-[var(--text-muted)]">
                Simulates chef sending photo & Arabic message directly via WhatsApp webhook.
              </p>
            </button>

            <button
              type="button"
              disabled={!!busy}
              onClick={() =>
                runScenario({
                  id: "hitl",
                  preset: "borderline_hitl",
                  channel: "web",
                  lang: "ar",
                })
              }
              className="w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3.5 text-left transition hover:border-amber-500/60"
            >
              <div className="flex items-center gap-2 text-xs font-semibold text-amber-700 dark:text-amber-400">
                <ShieldAlert className="h-3.5 w-3.5" />
                {busy === "hitl" ? "Evaluating..." : "Borderline Allergen HITL Pause (<95%)"}
              </div>
              <p className="mt-1 text-[11px] text-[var(--text-muted)]">
                Pauses LangGraph for Kitchen Supervisor 1-tap sign-off on an obscured nut label.
              </p>
            </button>
          </div>

          <div className="border-t border-[var(--border-hairline)] pt-4">
            <button
              type="button"
              disabled={!!busy}
              onClick={resetDubaiNetwork}
              className="flex w-full items-center justify-center gap-2 rounded-lg border border-[var(--border-hairline)] px-3 py-2 text-xs font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Reset Dubai Fridge Capacities
            </button>
          </div>

          {notice && (
            <p className="rounded-lg bg-[var(--brand-soft)] p-2.5 text-xs text-emerald-800 dark:text-emerald-300">
              {notice}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
