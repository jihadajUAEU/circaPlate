"use client";
import {useState} from "react";
import {kg,status,post} from "./workspaceApi";
import {Receipt} from "./Outcomes";
import {Button} from "./ui/button";
import {localName} from "./FieldWork";
import {foodLabel} from "./foodLabels";

const grams=l=>Object.values(l.split).reduce((n,v)=>n+v,0);

import SafetyEvidence from "./SafetyEvidence";
import {RouteChange} from "./RouteChange";
export function DecisionList({rows,t,city}) {
  const topics=rows.flatMap(b=>b.lots.flatMap((lot,i)=>[
    ...(b.lot_issues?.[i]||[]).map(issue=>issue.code),
    ...(lot.temp>=60?["hot"]:[]),
    ...(lot.decision==="recycle"?["compost"]:[]),
    ...(lot.decision==="feed"?["feed"]:[])
  ]));
  return <><div className="decisions">{rows.flatMap(b=>b.lots.map((lot,i)=>{
    const routes=b.legs.filter(l=>l.status!=="cancelled" && l.split[i]>0);
    const issues=b.lot_issues?.[i]||[];
    const verdict=lot.decision==="pending" && issues.length?"paused":lot.decision||"pending";
    return <div key={b.id+i}>
      <div><b>{lot.name} · {kg(lot.grams)} {t("kg","كغ")}</b>
        <small>{t("Allergens","مسببات الحساسية")} · {lot.allergens?.map(a=>foodLabel(a,t)).join(", ")||(lot.allergen_status==="none"?t("None confirmed","لا توجد مسببات مؤكدة"):t("Unknown","غير معروف"))}</small></div>
      <div><b>{status(verdict,t)}</b>
        <small>{issues.length?[...new Set(issues.map(x=>x.rule))].join(" · "):t("No rule flags recorded","لا توجد تنبيهات مسجلة")}</small></div>
      <div>{routes.length?routes.map(l=><small key={l.id}>{kg(l.split[i])} {t("kg","كغ")} → {localName(l.name,t)} · {status(l.status,t)}</small>):t("No route yet","لم يحدد مسار بعد")}</div>
    </div>
  }))}</div>
  <SafetyEvidence t={t} city={city} topics={[...topics,"verification","donation"]}/></>
}

export function Exercise({ctx:{w,act,load,setError,t}}) {
  const [scanning,setScanning]=useState(false);
  const e=w.exercise, find=id=>w.batches.find(b=>b.id===id);
  const b=find(e.id), produce=find(e.produce), farm=e.scenario==="farm_start";
  const rows=[b,...(b.separated||[]).map(find).filter(Boolean)];
  const dairy=rows.slice(1).find(x=>x.lots[0].category==="dairy");
  const m=b.consolidated||b.metrics;
  async function scan(phase){
    setScanning(true);
    try{
      for(const leg of b.legs.filter(l=>l.status===(phase==="pickup"?"booked":"picked"))){
        await post("scan/"+leg[phase],{confirm:true,grams:grams(leg)});
      }
    }catch(err){setError(err.message)}
    finally{await load();setScanning(false)}
  }
  function action(step,en,ar,primary=true){
    return <Button type="button" className={primary?"button":""} onClick={()=>act("walkthrough",{step})}>{t(en,ar)}</Button>
  }
  function decision(){
    if(!farm && b.status==="review")return b.lots.length>1?
      action("safety","Separate lots for review","فصل الدفعات للمراجعة"):
      action("match","Approve 38 kg of rice","اعتماد ٣٨ كغ أرز");
    if(!farm && b.status==="awaiting_recipient" && !e.response)return <>
      <b>{t("Shelter A · 22 kg offered","الملجأ أ · عرض ٢٢ كغ")}</b>
      {action("reroute","No space","لا توجد سعة")}
      {action("take_ten","Accept 10 kg","قبول ١٠ كغ",false)}
      {action("take_all","Accept 22 kg","قبول ٢٢ كغ",false)}</>;
    if(!farm && b.legs.some(l=>l.status==="offered"))return action("accept","Confirm remaining offers","تأكيد العروض المتبقية");
    if(!farm && b.legs.some(l=>l.status==="accepted"))return action("book","Book transport","حجز النقل");
    if(!farm && b.legs.some(l=>l.status==="booked"))return <Button className="button" disabled={scanning} onClick={()=>scan("pickup")}>{t("Scan pickup codes","مسح رموز الجمع")}</Button>;
    if(!farm && b.legs.some(l=>l.status==="picked"))return <Button className="button" disabled={scanning} onClick={()=>scan("dropoff")}>{t("Scan delivery codes","مسح رموز التسليم")}</Button>;
    if(produce && produce.status!=="completed"){
      if(!e.feed)return <>
        <b>{t("Desert Grove Farm · cattle · site reviewed · DEMO-SITE-001","مزرعة ديزرت غروف · أبقار · تمت مراجعة الموقع · DEMO-SITE-001")}</b>
        <p>{t("Review 8 kg of segregated produce for this species. Simulated approval only.","راجع أهلية ٨ كغ خضار مفصولة لهذا النوع. موافقة تجريبية فقط.")}</p>
        {action("feed_approve","Approve simulated feed","اعتماد العلف التجريبي")}
        {action("feed_decline","Decline and hold","رفض وتعليق",false)}</>;
      if(e.feed==="feed_decline")return action("feed_alternative","Approve separate compost review","اعتماد التسميد بشكل منفصل");
      return action("feed_receive","Confirm produce receipt","تأكيد استلام الخضار");
    }
    if(dairy?.status==="correction")return <>
      <b>{t("Kitchen confirms dairy expiry. Processing only.","أكد المطبخ انتهاء الصلاحية. للمعالجة فقط.")}</b>
      {action("processor","Approve processing only","اعتماد المعالجة فقط")}</>;
    if(dairy?.status==="awaiting_recipient")return action("recover","Confirm processor receipt","تأكيد إيصال المعالج");
    if(m.received===m.total)return <Receipt b={b} t={t} setError={setError}/>;
    return <a href="/play">{t("Open the AI rescue","افتح تجربة الإنقاذ بالذكاء الاصطناعي")}</a>
  }
  return <section className="exercise">
    <small>{t("Hands-on simulation · approvals and QR scans simulated · no external messages","تدريب تفاعلي · محاكاة الموافقات والرموز دون رسائل خارجية")}</small>
    <h2 aria-live="polite">{kg(m.received)}/{kg(rows.reduce((n,x)=>n+x.metrics.total,0))} {t("kg confirmed","كغ مؤكدة")}</h2>
    <div className="bar decision-action">{decision()}</div>
    {e.response && <><h3>{t("Rice allocation · before and after","توزيع الأرز قبل وبعد")}</h3>
      <RouteChange b={b} t={t}/>
      {e.response==="reroute" && <p>{t("Shelter C can take 14 kg. Authorized resale covers the last 8 kg.","يستوعب الملجأ ج ١٤ كغ ويسمح ببيع الـ٨ كغ المتبقية.")}</p>}</>}
    <DecisionList rows={rows} t={t} city={w.settings?.city}/>
  </section>
}
