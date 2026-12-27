import Link from "next/link";
import {kg, status} from "./workspaceApi";

const labels = {
  auto: ["AI decides", "اقتراح ذكي"],
  donation: ["Donation", "تبرع"],
  feed: ["Animal feed", "علف حيواني"],
  compost: ["Compost", "سماد"],
};
export function labelFor(key, t) {
  return t(...(labels[key] || labels.auto));
}

// Local triage uses the same names and categories from camera, POS or keyboard.
// Recommendations only choose which questions to ask. They cannot release a lot.
export function destination(lot) {
  if (lot.destination && lot.destination !== "auto") return lot.destination;
  if (lot.routeHint==="compost") return "compost";
  if (lot.routeHint==="feed" && lot.category==="produce") return "feed";
  if (/\b(peels?|peelings|scraps?|grounds|compost|trimmings)\b|قشور|مخلفات|تفلة/i.test(lot.name)) return "compost";
  if (lot.category === "produce" && /animal feed|livestock|fodder|علف|أعلاف/i.test(lot.name)) return "feed";
  return "donation";
}

export function RouteChoice({value, onChange, t, compact=false}) {
  const title = t("Intended destination", "الوجهة المطلوبة");
  if (compact) return <label>{title}
    <select value={value || "auto"} onChange={e=>onChange(e.target.value)}>
      {Object.keys(labels).map(k=><option key={k} value={k}>{labelFor(k,t)}</option>)}
    </select>
  </label>;
  return <div className="route-choice" role="group" aria-label={title}>
    {Object.keys(labels).map(k=><button key={k} type="button"
      aria-pressed={k===(value||"auto")} onClick={()=>onChange(k)}>{labelFor(k,t)}</button>)}
  </div>;
}

export function LinkedReviews({b,w,t}) {
  if(!b.intake_group) return null;
  const rows = w.batches.filter(r=>r.intake_group===b.intake_group);
  return <section className="linked-reviews">
    <strong>{t("Linked reviews","مراجعات مرتبطة")} · {kg(rows.reduce((sum,r)=>sum+r.metrics.total,0))} {t("kg","كغ")}</strong>
    {rows.map(r=><Link key={r.id} href={"/rescues/"+r.id} aria-current={b.id===r.id?"page":undefined}>
      {labelFor(r.lots[0]?.destination,t)} · {kg(r.metrics.total)} {t("kg","كغ")} · {status(r.status,t)} · {r.id}
    </Link>)}
  </section>;
}
