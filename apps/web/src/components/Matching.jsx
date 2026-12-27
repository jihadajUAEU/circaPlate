"use client";
import {useEffect, useState} from "react";
import {api, kg} from "./workspaceApi";
import {destination, labelFor} from "./Destinations";

const messages = {
  preparation:["Confirm preparation for compatible recipients","أكّد التحضير للجهات المتوافقة"],
  restricted:["Ingredient conflicts with halal requirements","مكوّن يتعارض مع متطلبات الحلال"],
  halal:["Halal confirmation required","يلزم تأكيد الحلال"],
  vegetarian:["Vegetarian confirmation required","يلزم تأكيد أن الطعام نباتي"],
  allergen_conflict:["Recipient allergen restrictions","قيود مسببات الحساسية"],
  full:["No remaining capacity","لا توجد سعة متبقية"],
  capacity:["Only partial capacity available","السعة المتاحة جزئية"],
  late:["Pickup window too short","مهلة الاستلام قصيرة"],
  expired_window:["Pickup window closed","انتهت مهلة الاستلام"],
  over_budget:["Transport budget insufficient","ميزانية النقل غير كافية"],
  declined:["Declined or previous offer expired","تم الرفض أو انتهى العرض"],
  unavailable:["Currently unavailable","غير متاح حالياً"],
  no_farm:["No approved farm for this kitchen","لا توجد مزرعة معتمدة لهذا المطبخ"],
  no_compost:["No approved compost plant for this kitchen","لا توجد منشأة سماد معتمدة لهذا المطبخ"],
  material:["Plant does not accept this material","المنشأة لا تقبل هذه المواد"],
  contamination:["Contamination check unresolved","يلزم التحقق من التلوث"],
  farm_review:["Separate farm authorization required","يلزم تصريح منفصل للمزرعة"],
  no_recipient:["No suitable recipient registered","لا توجد جهة مستلمة مناسبة"],
  available:["Potential matches","جهات محتملة"],
};
export const explanation = (code,t) => t(...(messages[code] || messages.unavailable));

export function usePreview(d, enabled, correction, now) {
  const [response, setResponse] = useState(null);
  const lots = d.lots.map((l,index)=>({index,l})).filter(({l})=>l.category && Number(l.grams)>0);
  const indices = lots.map(x=>x.index).join(",");
  const body = enabled && lots.length && JSON.stringify({
    site:d.site, lat:d.lat, lng:d.lng, budget:d.budget, minutes:d.minutes,
    batch:correction?.id,
    lots:lots.map(({l})=>({name:l.name?.trim() || "Unspecified",category:l.category,grams:Number(l.grams),
      preparation:l.preparation || null,allergen_status:l.allergen_status || null,
      destination:destination(l),halal:!!l.halal,vegetarian:!!l.vegetarian,
      allergens:l.allergens,contamination:destination(l)==="donation"?null:l.contamination||null}))
  });
  useEffect(()=>{
    if (!body) return;
    const controller = new AbortController();
    const timer = setTimeout(async()=>{
      try {
        const rows = await api("matching-preview", {method:"POST",body,headers:{"Content-Type":"application/json"},signal:controller.signal});
        const preview = {};
        indices.split(",").forEach((index,i)=>{preview[index]=rows[i];});
        if (!controller.signal.aborted) setResponse({body,indices,preview});
      } catch {
        if (!controller.signal.aborted) setResponse({body,indices,preview:null});
      }
    },350);
    return ()=>{clearTimeout(timer);controller.abort();};
  },[body,indices,now]);
  return body && response?.body===body && response.indices===indices ? response.preview : {};
}

export function MatchHint({row,lot,t,edit}) {
  if (!row) return null;
  const dietary = ["halal","vegetarian"].includes(row.reason) && !(row.reason==="vegetarian" && row.dietary?.kind==="animal");
  return <div className="match-hint">
    <strong>{t("Matching Agent","وكيل المطابقة")}</strong> · {explanation(row.reason,t)}
    {!!row.counts[row.reason] && " ("+row.counts[row.reason]+")"}
    {dietary && <>
      <small>{row.dietary?.compatible && row.reason==="halal" ? t("These recipients require separate kitchen verification.","تشترط هذه الجهات تحقق المطبخ بشكل منفصل.") : lot.category==="produce"
        ? t("Fresh produce · check ingredients and handling before confirming.","منتجات طازجة · تحقق من المكونات والتداول قبل التأكيد.")
        : t("Confirm only what the kitchen has verified.","أكّد فقط ما تحقق منه المطبخ.")}</small>
      <button type="button" onClick={()=>edit(row.reason)}>{t("Review dietary information","مراجعة المعلومات الغذائية")}</button>
    </>}
  </div>;
}

export function Recovery({b,ctx}) {
  const {act,can,t,w} = ctx;
  if(!b.matching?.length) return null;
  const dietary=b.matching.some(x=>["halal","vegetarian","preparation"].includes(x.reason));
  const editable=b.status==="unplaced" && b.deadline>w.now && b.legs.every(l=>l.status==="cancelled")
    && b.lots.every(l=>l.left===l.grams && l.decision!=="reject");
  return <section className="match-hint">
    <strong>{t("Matching Agent","وكيل المطابقة")} · {kg(b.remaining)} {t("kg awaiting placement","كغ بانتظار التوزيع")}</strong>
    {b.matching.map((x,i)=><div key={i}>
      <p>{x.name} · {kg(x.grams)} {t("kg","كغ")} · <b>{explanation(x.reason,t)}</b></p>
      <small>{Object.entries(x.counts).map(([code,count])=>explanation(code,t)+" ("+count+")").join(" · ")}</small>
      {x.alternatives?.length>0 && <small>{t("Other routes for separate review","مسارات تتطلب مراجعة منفصلة")} · {x.alternatives.map(k=>labelFor(k,t)).join(" / ")}</small>}
    </div>)}
    {editable && can("request_rematch") && <>
      <p>{t("Kitchen verifies the details or changes the destination. Food Safety reviews before matching retries.","يتحقق المطبخ من البيانات أو يغير الوجهة ثم تراجع سلامة الغذاء الطلب قبل إعادة المطابقة.")}</p>
      <button type="button" className="button" onClick={()=>act("request_rematch",{batch:b.id})}>
        {dietary?t("Request kitchen confirmation","طلب تأكيد المطبخ"):t("Request kitchen review","طلب مراجعة المطبخ")}
      </button>
    </>}
    {b.status==="partial" && <small>{t("Existing assignments are protected. Dispatch can retry the remaining weight.","التخصيصات الحالية محفوظة. يمكن إعادة محاولة توزيع الكمية المتبقية.")}</small>}
    {can("replan") && b.deadline>w.now && !b.balance_held && <button type="button" onClick={()=>act("replan",{batch:b.id})}>
      {t("Retry matching","إعادة المطابقة")}
    </button>}
  </section>;
}
