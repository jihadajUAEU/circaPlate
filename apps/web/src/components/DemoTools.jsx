"use client";
import {localName} from "./localName";
import {useState} from "react";
import Link from "next/link";
import {Play,Truck} from "lucide-react";
import {kg,time,status} from "./workspaceApi";
import {Button} from "./ui/button";
import {Practice,simulation} from "./Practice";
const grams=l=>Object.values(l.split).reduce((n,g)=>n+g,0);
function visit(id,role,partner){
  sessionStorage.setItem("practiceChoice","manual");
  if(id) sessionStorage.setItem("practice",id);
  else sessionStorage.removeItem("practice");
  sessionStorage.setItem("demoRole",role);
  sessionStorage.setItem("demoPartner",partner||"shelter-a");
  location.assign("/");
}

export function DemoTools({ctx:{w,t,section,setError}}){
  const [loading,setLoading]=useState(false);
  const practice=sessionStorage.getItem("practice");
  const samples=w.batches.filter(b=>b.illustration!=null && b.status==="completed");
  async function seed(historyOnly=false){
    setLoading(true);
    const id=crypto.randomUUID();
    try{
      await simulation(id,"actions",{action:"walkthrough",step:"practice",version:0,request:crypto.randomUUID()});
      const sample=await simulation(id,"workspace");
      const target=w.role==="courier"?"booked":"offered";
      if(historyOnly){
        sessionStorage.practiceChoice="manual";
        sessionStorage.practice=id;
        location.assign("/reports");
        return;
      }
      visit(id,w.role,sample.batches.flatMap(b=>b.legs).find(l=>l.status===target)?.partner);
    }catch(e){setError(e.message);setLoading(false)}
  }
  return <>
    <section className="tour-launch bar">
      <div><b>{practice?t("Practice workspace","مساحة التدريب"):t("Explore a food rescue","استكشف عملية إنقاذ")}</b>
      <small>{t("Seven agent roles · Simulated deliveries in a separate workspace.","سبعة أدوار للوكلاء · محاكاة التوصيل في مساحة منفصلة.")}</small></div>
      <div className="bar">
        <Button type="button" disabled={loading} onClick={()=>practice?visit(null,w.role,w.partner):seed()}>{practice?t("Exit practice","إنهاء التدريب"):t("Explore by role","جرّب المهام")}</Button>
        {w.role==="demo" && (samples.length ? <Link prefetch={false} href="/reports">{samples.length} {t("simulated rescues","عملية إنقاذ تجريبية")} · {kg(samples.reduce((n,b)=>n+b.metrics.received,0))} {t("kg","كغ")}</Link> :
          <Button type="button" disabled={loading} onClick={()=>seed(true)}>{t("Explore 24 simulated rescues","استكشف ٢٤ عملية إنقاذ تجريبية")}</Button>)}
        <Practice t={t}/><Link prefetch={false} className="button" href="/live"><Play size={15}/>{t("Narrated food rescue","شاهد الإنقاذ")}</Link>
        <Link prefetch={false} className="button" href="/play">{t("Start the AI rescue","جرّب الإنقاذ بالإنجليزية")}</Link>
      </div>
    </section>

  </>
}

export function MyRuns({ctx:{w,t},rows}){
  return <section><h2><Truck size={18}/> {t("My runs","رحلاتي")}</h2>
    <p>{t("Assigned stops in deadline order. Confirm pickup, then ask the recipient to verify delivery.","المحطات حسب الموعد. أكد الاستلام ثم اطلب تأكيد التسليم من المستلم.")}</p>
    {!rows.length && <p>{t("Your assigned bookings will appear here.","ستظهر رحلات هذا الموقع بعد الحجز.")}</p>}
    {rows.flatMap(b=>b.legs.filter(l=>["picked","booked"].includes(l.status)).map(l=>
      <article key={l.id}><div><b>{localName(b.site,t)} {t("→","←")} {localName(l.name,t)}</b><small>{kg(grams(l))} {t("kg","كغ")} · {time(b.deadline,w.settings.timezone,t)}</small>
      <span>{l.status==="picked"?t("✓ Collected · Delivery pending","تم الجمع · بانتظار التسليم"):t("Pickup pending","بانتظار الجمع")}</span></div>
      <Link prefetch={false} href={"/rescues/"+b.id}>{l.status==="picked"?t("View delivery","عرض التسليم"):t("Start pickup","بدء الاستلام")}</Link></article>))}
  </section>
}
