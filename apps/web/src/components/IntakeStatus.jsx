import Link from "next/link";
import {useState} from "react";
import {Button} from "./ui/button";
import {kg,time,money,status} from "./workspaceApi";
import {localName} from "./localName";

export function draftKey(w,sample=false){
  return "draft_v3:"+(sessionStorage.practice||localStorage.demo)+":"+w.demo+":"+(sample?"sample":"");
}
export function ResumeDraft({w,t}){
  const [,refresh]=useState(0);
  return [false,true].map(sample=>{
    const key=draftKey(w,sample);
    let draft;
    try{draft=JSON.parse(sessionStorage.getItem(key))?.d}catch{return null}
    if(!draft?.lots?.length)return null;
    const first=draft.lots[0];
    return <section className="bar resume-draft" key={key}>
      <div><b>{draft.sample?t("Sample draft","مسودة تجريبية"):t("Kitchen draft","مسودة المطبخ")} · {first.name||t("New item","صنف جديد")}</b>
        <small>{kg(draft.lots.reduce((sum,l)=>sum+Number(l.grams||0),0))} {t("kg · Saved in this tab","كغ · محفوظة في علامة التبويب")}</small></div>
      <Link href={sample?"/intake?sample=1":"/intake"}>{t("Resume","متابعة")}</Link>
      <Button onClick={()=>{if(confirm(t("Discard the saved draft?","حذف المسودة؟"))){sessionStorage.removeItem(key);refresh(x=>x+1)}}}>{t("Discard","حذف")}</Button>
    </section>
  })
}

export function Submitted({b,w,t,view}){
  const offers=b.legs.filter(l=>l.status==="offered");
  const tz=w.settings.timezone,cur=w.settings.currency;
  const review=b.status==="review",correction=b.status==="correction";
  const unplaced=["partial","unplaced","paused"].includes(b.status);
  return <section className="submitted" role="status">
    <small>{w.demo?t("Simulation · No external messages","محاكاة · لا رسائل خارجية"):t("Kitchen","المطبخ")} · <bdi>{b.id}</bdi></small>
    <h2>{t("Rescue submitted","تم إرسال الطلب")} ✓</h2>
    <b>{b.site} · {kg(b.metrics.total)} {t("kg","كغ")} · {status(b.status,t)}</b>
    {review?<p>{t("Your supervisor reviews the items next. Keep the food on hold until it is cleared.","سيراجع المشرف الأصناف. احتفظ بالطعام حتى الموافقة.")}</p>:
      correction?<p>{t("The kitchen needs to answer a question. Open this rescue to respond.","يلزم رد المطبخ. افتح الطلب للإجابة.")}</p>:
      unplaced?<p>{t("Dispatch needs to review the remaining food. Keep it on hold.","يلزم أن يراجع فريق النقل الكمية المتبقية. أبقها معلّقة.")}</p>:
      offers.length?<p>{t("Partners reply next. You do not need to contact them or submit again.","الرد الآن لدى الشركاء. لا حاجة للاتصال بهم أو إعادة الإرسال.")}</p>:
      <p>{t("Open this rescue for the latest handoff instructions.","افتح الطلب لأحدث تعليمات التسليم.")}</p>}
    {unplaced&&b.lots.some(l=>!l.halal)&&<p>{t("Some partners require confirmed Halal food. Dispatch can check dietary requirements and available space.","يشترط بعض الشركاء تأكيد الحلال. يمكن لفريق النقل فحص المتطلبات والسعة.")}</p>}
    {offers.map(l=><div className="bar offer-time" key={l.id}><b>{localName(l.name,t)}</b>
      <span>{t("Reply by","الرد قبل")} {time(l.expires,tz,t)}</span></div>)}
    {offers.length>0&&<p>{t("When an offer expires, the planner checks for another eligible partner. A replacement is not guaranteed.","عند انتهاء العرض يبحث النظام عن بديل مؤهل حسب التوافر.")}</p>}
    <p>{t("Delivery deadline","موعد التسليم")} · {time(b.deadline,tz,t)} · {tz} ({b.minutes} {t("min from submission","دقيقة من الإرسال")})</p>
    {w.role!=="chef" && <p>{t("Transport quotes / kitchen budget","تكلفة النقل المقدرة / ميزانية المطبخ")} · {money(b.metrics.cost,cur)} / {money(b.budget,cur)}</p>}
    <p>{t("Check Rescues for updates. Ask your supervisor about corrections or cancellation before pickup.","تابع التحديثات في الطلبات. تواصل مع المشرف للتعديل أو الإلغاء قبل الاستلام.")}</p>
    <div className="actions"><Link className="button" href="/intake">{t("Start another rescue","ابدأ طلباً جديداً")}</Link>
      <Button onClick={view}>{t("View rescue","عرض الطلب")}</Button></div>
  </section>
}
