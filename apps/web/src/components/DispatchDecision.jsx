"use client";
import {useState} from "react";
import Link from "next/link";
import {Button} from "./ui/button";
import {Locations} from "./Network";
import {kg,money} from "./workspaceApi";

export default function DispatchDecision({b,ctx:{w,act,t}}) {
  const [choice,setChoice]=useState("");
  const [review,setReview]=useState(false);
  const options=(b.dispatch_options||[]).map(o=>({...w.partners.find(n=>n.id===o.id),...o}));
  const selected=options.find(o=>o.id===choice);
  const assigned=b.legs.filter(l=>l.status!=="cancelled");
  const partners=w.partners.filter(n=>assigned.some(l=>l.partner===n.id)||options.some(o=>o.id===n.id));
  const amount=leg=>Object.values(leg.split).reduce((sum,v)=>sum+v,0);
  const placed=assigned.reduce((sum,l)=>sum+amount(l),0);
  const total=placed+b.remaining;
  const currency=w.settings?.currency||"AED";
  function pick(id) {setChoice(id);setReview(false);}
  return <section className="question-grid">
    <div>
      <h2>{t("Dispatch decision","قرار التوزيع")}</h2>
      <p>{b.id} · {b.site}</p>
      <Locations nodes={[{name:b.site,lat:b.lat,lng:b.lng,state:"origin"},...partners]} center={[b.lat,b.lng]}/>
      <progress value={placed} max={total}/>
      <div className="bar"><span>{kg(placed)} {t("kg allocated","كغ مخصص")}</span>
        <span>{kg(b.remaining)} {t("kg remaining","كغ متبقي")}</span></div>
    </div>
    <div className="question-panel">
      <h2>{t("Where should the remaining "+kg(b.remaining)+" kg go?","أين نرسل الكمية المتبقية "+kg(b.remaining)+" كغ؟")}</h2>
      {b.balance_held && <p className="attention">{t("Balance on hold. Pickup deadline still applies.","الكمية معلقة وموعد الاستلام لم يتغير.")}</p>}
      {!options.length && !b.matching && <p>{t("No eligible matches in the current window and budget.","لا توجد جهة مناسبة ضمن الوقت والميزانية.")}</p>}
      {options.map(n=><label className="question-row" key={n.id}>
        <input type="radio" name="recipient" checked={n.id===choice} onChange={()=>pick(n.id)}/>
        <span><b>{n.name}</b><small>{kg(n.free)} {t("kg available","كغ متاح")} · {money(n.price,currency)} · {n.eta} {t("min","دقيقة")}</small></span>
      </label>)}
      {!w.shared && <Link href="/network">{t("Find another recipient","البحث عن مستلم آخر")}</Link>}
      {!b.balance_held && <Button type="button" onClick={()=>act("hold_balance")}>{t("Hold unassigned balance","تعليق الكمية المتبقية")}</Button>}
      <h3>{t("Proposed split","التوزيع المقترح")}</h3>
      {assigned.map(l=><div className="bar" key={l.id}>{l.name}<b>{kg(amount(l))} {t("kg","كغ")}</b></div>)}
      {selected && <div className="bar">{selected.name}<b>{kg(selected.grams)} {t("kg","كغ")}</b></div>}
      {b.remaining>(selected?.grams||0) && <small>{t("Unassigned","غير مخصص")} · {kg(b.remaining-(selected?.grams||0))} {t("kg","كغ")}</small>}
      {review && selected ? <>
        <p>{t("Confirm a new offer to","تأكيد عرض جديد إلى")} {selected.name} · {money(selected.price,currency)}</p>
        <Button type="button" variant="primary" onClick={()=>act("replan",{target:selected.id,grams:selected.grams})}>
          {t("Confirm offer","تأكيد العرض")}
        </Button>
        <Button type="button" onClick={()=>setReview(false)}>{t("Back","رجوع")}</Button>
      </>:<Button type="button" variant="primary" disabled={!selected} onClick={()=>setReview(true)}>{t("Review split","مراجعة التوزيع")}</Button>}
    </div>
  </section>;
}
