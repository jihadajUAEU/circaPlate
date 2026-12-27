import {time} from "./workspaceApi";

const labels = {
  safety: ["Food Safety Agent · checks", "قواعد السلامة"],
  supervision: ["Supervisor review", "مراجعة المشرف"],
  allocation: ["Matching Agent · allocation", "وكيل المطابقة · التوزيع"],
  replan: ["Matching Agent · revised route", "وكيل المطابقة · إعادة التوزيع"],
  recipient: ["Partner response", "رد المستلم"],
  receipt: ["Delivery verification", "المطابقة"],
  dispatch: ["Dispatch", "النقل"],
  haccp: ["Food Safety Agent · advice", "وكيل سلامة الغذاء"],
  negotiation: ["Negotiation Agent", "وكيل التفاوض"],
  dispatchAdvice: ["Delivery Agent · advice", "وكيل التوصيل"],
};

const actions = {
  advisory: ["Advice provided", "تم تقديم المشورة"],
  review: ["Food decisions recorded", "تم تسجيل القرارات"],
  request_rematch: ["Kitchen confirmation requested","طُلب تأكيد المطبخ"],
  return: ["Correction requested", "طلب التصحيح"],
  correct: ["Corrections submitted", "تم إرسال التصحيحات"],
  full: ["No capacity", "لا توجد سعة"],
  decline: ["Offer declined", "تم رفض العرض"],
  accept: ["Weight accepted", "تم قبول الوزن"],
  partial_accept: ["Partial acceptance", "قبول جزئي"],
  driver_cancel: ["Driver cancelled", "ألغى السائق"],
  book: ["Booking confirmed", "تم تأكيد الحجز"],
  pickup: ["Collected", "تم الاستلام"],
  receive: ["Receipt recorded", "تم تسجيل التسليم"],
  expired: ["Reservation expired", "انتهى الحجز"],
};

export default function AgentTimeline({batch, t, tz, running}) {
  const rows = batch.activity || [];
  if (!rows.length && !running) return null;
  const costs = rows.filter(r => r.usd != null);
  return <details className="agent-history">
    <summary>
      {t("Agent activity", "نشاط الوكلاء")} · LangGraph
      <small aria-live="polite">{running || t("Recent steps", "الخطوات الأخيرة") + " · " + rows.length}</small>
    </summary>
    {costs.length > 0 && <small>{t("Estimated AI cost for metered steps", "تكلفة الذكاء الاصطناعي التقديرية للخطوات المقاسة")} · USD {costs.reduce((n,r)=>n+r.usd,0).toFixed(6)}</small>}
    <ol>
      {[...rows].reverse().map((r,i) => {
        const key = r.node === "dispatch" && r.detail === "advisory" ? "dispatchAdvice" : r.node;
        return <li key={i}>
          <div><strong>{labels[key] ? t(...labels[key]) : key}</strong>
            <div dir="auto">{actions[r.detail] ? t(...actions[r.detail]) : r.detail.replaceAll("_", " ")}</div>
          </div>
          <small>{time(r.at,tz,t)}<br/>{r.ms < 1 ? "<1" : Math.round(r.ms)} ms
            {r.usd != null && <><br/>USD {r.usd.toFixed(6)}</>}
          </small>
        </li>;
      })}
    </ol>
  </details>;
}
