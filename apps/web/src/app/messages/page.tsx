"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Loader2, MessageSquare, Send } from "lucide-react";
import type { RescueBatchState, WhatsAppMessage } from "@/types/rescue";

export default function WhatsAppInboxPage() {
  const [batch, setBatch] = useState<RescueBatchState | null>(null);
  const [messages, setMessages] = useState<WhatsAppMessage[]>([]);
  const [inputText, setInputText] = useState("");
  const [lang, setLang] = useState("ar");
  const [sending, setSending] = useState(false);

  async function loadLatest() {
    const res = await fetch("/api/rescues/latest");
    if (res.ok) {
      const data = await res.json();
      if (data && data.batch_id) {
        setBatch(data);
        setMessages(data.whatsapp_messages || []);
      }
    }
  }

  useEffect(() => {
    loadLatest();
  }, []);

  async function sendInbound(e: React.FormEvent) {
    e.preventDefault();
    if (!inputText.trim()) return;
    setSending(true);
    try {
      const res = await fetch("/api/webhooks/whatsapp/inbound", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          from: "+971501112201",
          language: lang,
          body: inputText.trim(),
        }),
      });
      if (res.ok) {
        const data = await res.json();
        if (data.batch) {
          setBatch(data.batch);
          setMessages(data.batch.whatsapp_messages || []);
        }
        setInputText("");
      }
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold tracking-tight">WhatsApp Operations Inbox</h2>
          <p className="mt-0.5 text-xs text-[var(--text-muted)]">
            Bi-directional Twilio / Meta Cloud webhook stream — multilingual kitchen intake, localized charity dispatch alerts & instant &quot;FULL&quot; self-healing replies.
          </p>
        </div>
        {batch && (
          <Link
            href={`/rescues/${batch.batch_id}`}
            className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 py-1.5 font-mono text-xs font-medium hover:border-emerald-500/50"
          >
            Active Thread: {batch.batch_id}
          </Link>
        )}
      </div>

      <div className="grid grid-cols-1 overflow-hidden rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] lg:grid-cols-12">
        {/* Left Conversation Sidebar */}
        <div className="border-b border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-4 lg:col-span-4 lg:border-r lg:border-b-0">
          <div className="mb-3 text-[11px] font-semibold tracking-wider text-[var(--text-muted)] uppercase">
            Connected Channels
          </div>
          <div className="space-y-2">
            {[
              { name: "Jumeirah Creekside Kitchen", role: "Donor Staff (HI / AR / EN)", badge: "Inbound Intake" },
              { name: "Al Barsha Community Shelter", role: "Tier 1 Charity (Arabic)", badge: "Auto-Dispatch" },
              { name: "Deira Emirates Food Bank", role: "Tier 1 Charity (Arabic)", badge: "Auto-Dispatch" },
              { name: "Al Quoz Workers Kitchen", role: "Tier 1 Backup (Hindi)", badge: "Self-Heal" },
            ].map((ch) => (
              <div
                key={ch.name}
                className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold">{ch.name}</span>
                  <span className="rounded bg-[var(--brand-soft)] px-1.5 py-0.5 text-[10px] font-medium text-emerald-800 dark:text-emerald-300">
                    {ch.badge}
                  </span>
                </div>
                <p className="mt-0.5 text-[11px] text-[var(--text-muted)]">{ch.role}</p>
              </div>
            ))}
          </div>
        </div>

        {/* Right Live Message Thread */}
        <div className="flex h-[520px] flex-col lg:col-span-8">
          <div className="flex-1 space-y-3 overflow-y-auto p-5">
            {messages.length === 0 ? (
              <div className="flex h-full flex-col items-center justify-center text-center text-xs text-[var(--text-muted)]">
                <MessageSquare className="mb-2 h-8 w-8 opacity-40" />
                <p className="font-medium text-[var(--text-primary)]">No WhatsApp messages in this session yet</p>
                <p className="mt-1 max-w-sm">
                  Send a kitchen surplus message below (in Arabic, Hindi, Urdu, or English) or dispatch a rescue to see localized alerts stream live.
                </p>
              </div>
            ) : (
              messages.map((m) => {
                const isInbound = m.direction === "inbound";
                return (
                  <div
                    key={m.id}
                    className={`max-w-[85%] rounded-2xl border p-3.5 text-xs ${
                      isInbound
                        ? "mr-auto border-[var(--border-hairline)] bg-[var(--bg-canvas)]"
                        : "ml-auto border-emerald-600/25 bg-[var(--brand-soft)]"
                    }`}
                  >
                    <div className="mb-1 flex items-center justify-between gap-4 text-[10px] text-[var(--text-muted)]">
                      <span className="font-semibold text-[var(--text-primary)]">
                        {isInbound ? m.sender_role : `CircaPlate Bot → ${m.recipient_name}`}
                      </span>
                      <span className="font-mono">
                        [{m.language.toUpperCase()}] {m.timestamp}
                      </span>
                    </div>
                    <p className="leading-relaxed" dir="auto">
                      {m.body}
                    </p>
                    {m.translated_en && (
                      <p className="mt-1.5 border-t border-[var(--border-hairline)] pt-1.5 text-[11px] text-[var(--text-muted)]">
                        EN: {m.translated_en}
                      </p>
                    )}
                  </div>
                );
              })
            )}
          </div>

          {/* Inbound Webhook Composer */}
          <form
            onSubmit={sendInbound}
            className="flex flex-wrap items-center gap-2 border-t border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3"
          >
            <select
              value={lang}
              onChange={(e) => setLang(e.target.value)}
              aria-label="Message language"
              className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 py-2 text-xs"
            >
              <option value="ar">AR</option>
              <option value="hi">HI</option>
              <option value="ur">UR</option>
              <option value="en">EN</option>
            </select>
            <input
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              placeholder='Send inbound WhatsApp surplus note, or type "FULL" to trigger shelter self-healing...'
              className="min-w-[200px] flex-1 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 py-2 text-xs focus:border-emerald-600 focus:outline-none"
            />
            <button
              type="submit"
              disabled={sending}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-800 disabled:opacity-50"
            >
              {sending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />}
              Send Webhook
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
