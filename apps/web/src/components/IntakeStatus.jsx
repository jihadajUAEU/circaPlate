"use client";
import AgentTimeline from "./AgentTimeline";
import {LinkedReviews} from "./Destinations";
import Link from "next/link";
import {useState} from "react";
import {Button} from "./ui/button";
import {ConfirmDialog} from "./Modal";
import {kg, time, status} from "./workspaceApi";
import {localName} from "./localName";

export function draftKey(w, sample = false) {
  return "draft_v3:" + (w.shared ? w.partner+":" : "") + (localStorage.demo || "live") + ":" + w.demo + ":" + (sample ? "sample" : "");
}

export function ResumeDraft({w, t}) {
  const [, refresh] = useState(0);
  const [confirmKey, setConfirmKey] = useState(null);
  const key = draftKey(w, false);
  let draft;
  try { draft = JSON.parse(sessionStorage.getItem(key))?.d; } catch { return null; }
  if (!draft?.lots?.length) return null;
  const first = draft.lots[0];
  return (
    <>
      <section className="bar" style={{padding: "16px 24px"}}>
        <div>
          <strong>{t("Saved draft", "مسودة محفوظة")} · {first.name || t("New item", "صنف جديد")}</strong>
          <small>{kg(draft.lots.reduce((sum, l) => sum + Number(l.grams || 0), 0))} {t("kg", "كغ")}</small>
        </div>
        <div className="bar">
          <Link className="button" href="/intake">{t("Resume", "متابعة")}</Link>
          <Button className="btn-ghost" onClick={() => setConfirmKey(key)}>{t("Discard", "حذف")}</Button>
        </div>
      </section>
      <ConfirmDialog
        open={!!confirmKey}
        onClose={() => setConfirmKey(null)}
        onConfirm={() => { sessionStorage.removeItem(confirmKey); setConfirmKey(null); refresh(x => x + 1); }}
        title={t("Discard draft?", "حذف المسودة؟")}
        message={t("Your unsaved kitchen draft will be cleared.", "سيتم مسح المسودة غير المحفوظة.")}
        confirmLabel={t("Discard", "حذف")}
        cancelLabel={t("Cancel", "إلغاء")}
        danger
      />
    </>
  );
}

export function Submitted({b, w, t, view}) {
  const offers = b.legs.filter(l => l.status === "offered");
  const tz = w.settings.timezone;
  return (
    <section className="intake-wrap" role="status">
      <h1>{t("Surplus submitted", "تم إرسال الطلب")} ✓</h1>
      <p>{localName(b.site, t)} · {kg(b.intake_group ? w.batches.filter(x=>x.intake_group===b.intake_group).reduce((sum,x)=>sum+x.metrics.total,0) : b.metrics.total)} {t("kg", "كغ")} · {status(b.status, t)}</p>
      <LinkedReviews b={b} w={w} t={t}/>
      <AgentTimeline batch={b} t={t} tz={tz}/>
      {offers.map(l => (
        <div className="bar" key={l.id} style={{padding: "10px 0", borderTop: "1px solid var(--line)"}}>
          <strong>{localName(l.name, t)}</strong>
          <small style={{margin: 0}}>{t("Reply by", "الرد قبل")} {time(l.expires, tz, t)}</small>
        </div>
      ))}
      <div className="actions">
        <Link className="button" href="/intake">{t("Log another", "إرسال جديد")}</Link>
        <Button onClick={view}>{t("View rescue", "عرض الطلب")}</Button>
      </div>
    </section>
  );
}
