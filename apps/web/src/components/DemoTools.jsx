"use client";
import {useState,useRef,useEffect} from "react";
import Link from "next/link";
import {Play,Truck,ArrowRight,RotateCcw} from "lucide-react";
import {api,kg,time,status} from "./Workspace";
import {Button} from "./ui/button";
import {Modal} from "./Modal";

const stages=[
  ["intake","Kitchen submitted 42 kg","أرسل المطبخ ٤٢ كغ"],
  ["safety","4 kg dairy held for missing checks","تعليق ٤ كغ من الألبان لنقص الفحوص"],
  ["match","Supervisor cleared rice · offers sent","تم اعتماد الأرز وإرسال العروض"],
  ["reroute","Shelter A full · planner reassigned its share","امتلأ الملجأ الأول وأعيد توزيع حصته"],
  ["accept","Partners accepted the offers","وافق الشركاء على العروض"],
  ["book","Transport booked","تم حجز النقل"],
  ["pickup","Pickup QR handoffs confirmed","تم تأكيد الاستلام بالرمز"],
  ["dropoff","Delivery receipts verified","تم تأكيد التسليم"]
];
const grams=l=>Object.values(l.split).reduce((n,g)=>n+g,0);
function simulation(id,path,data){
  if(sessionStorage.getItem("operator")) throw Error("Demo only");
  return api(path,{headers:{"X-Demo":id,"X-Demo-Role":"demo","Content-Type":"application/json"},
    ...(data?{method:"POST",body:JSON.stringify(data)}:{})});
}
function visit(id,role,partner){
  if(id) sessionStorage.setItem("practice",id);
  else sessionStorage.removeItem("practice");
  sessionStorage.setItem("demoRole",role);
  sessionStorage.setItem("demoPartner",partner||"shelter-a");
  location.assign("/");
}

export function DemoTools({ctx:{w,t,section,setError}}){
  const [open,setOpen]=useState(()=>!section && new URLSearchParams(location.search).get("tour")==="1");
  const [loading,setLoading]=useState(false);
  const practice=sessionStorage.getItem("practice");
  async function seed(){
    setLoading(true);
    const id=crypto.randomUUID();
    try{
      await simulation(id,"actions",{action:"walkthrough",step:"practice",version:0,request:crypto.randomUUID()});
      const sample=await simulation(id,"workspace");
      const target=w.role==="courier"?"booked":"offered";
      visit(id,w.role,sample.batches.flatMap(b=>b.legs).find(l=>l.status===target)?.partner);
    }catch(e){setError(e.message);setLoading(false)}
  }
  return <>
    <section className="tour-launch bar">
      <div><b>{practice?t("Practice workspace","مساحة التدريب"):t("Explore a rescue","استكشف عملية إنقاذ")}</b>
      <small>{t("Choose a role above or follow a simulated delivery. Your current data stays separate.","اختر دوراً أو تابع محاكاة التوصيل. بياناتك تبقى منفصلة.")}</small></div>
      <div className="bar">
        <Button type="button" disabled={loading} onClick={()=>practice?visit(null,w.role,w.partner):seed()}>{practice?t("Exit practice","إنهاء التدريب"):t("Try sample tasks","جرّب المهام")}</Button>
        <Button type="button" className="button" onClick={()=>setOpen(true)}><Play size={15}/>{t("Run demo","بدء العرض")}</Button>
      </div>
    </section>
    <Modal open={open} maxWidth={760} title={t("Live rescue · Simulation","إنقاذ مباشر · محاكاة")} onClose={()=>{setOpen(false);if(location.search.includes("tour=")) history.replaceState(history.state,"",location.pathname)}}>
      {open && <Tour t={t}/>}
    </Modal>
  </>
}

function Tour({t}){
  const [session,setSession]=useState(()=>crypto.randomUUID());
  const [history,setHistory]=useState([]),[busy,setBusy]=useState(false);
  const [playing,play]=useState(false),[error,fail]=useState("");
  const running=useRef(false);
  const index=history.length, last=history.at(-1), batch=last?.batch;
  const finished=index===stages.length;
  async function advance(){
    if(running.current || finished) return;
    running.current=true;setBusy(true);
    const step=stages[index][0], start=performance.now();
    try{
      let id=batch?.id;
      if(step==="pickup" || step==="dropoff"){
        for(const leg of batch.legs.filter(l=>l.status!=="cancelled")){
          await simulation(session,"scan/"+leg[step],{confirm:true,grams:grams(leg)});
        }
      }else{
        const result=await simulation(session,"actions",{action:"walkthrough",version:last?.version||0,step,request:session+"-"+step});
        id=result.id;
      }
      const snapshot=await simulation(session,"workspace");
      const current=snapshot.batches.find(b=>b.id===id);
      if(!current || (step==="dropoff" && current.status!=="completed")) throw Error(t("Restart to refresh offers.","أعد التشغيل لتحديث العروض"));
      setHistory(prev=>[...prev,{batch:current,version:snapshot.version,ms:Math.round(performance.now()-start),index}]);
      if(step==="dropoff") play(false);
    }catch(e){fail(e.message);play(false)}
    finally{running.current=false;setBusy(false)}
  }
  useEffect(()=>{
    if(!playing || busy || finished) return;
    const timer=setTimeout(advance,index?2300:50);
    return ()=>clearTimeout(timer);
  },[index,busy,playing,finished]);
  async function download(){
    try{
      const a=document.createElement("a");
      a.href=URL.createObjectURL(await simulation(session,"report/"+batch.id));
      a.download=batch.id+"-simulation.pdf";a.click();
      setTimeout(()=>URL.revokeObjectURL(a.href),10000);
    }catch(e){fail(e.message)}
  }
  const m=batch?.metrics;
  const metered=batch?.activity?.filter(row=>row.usd!=null) || [];
  const cost=metered.reduce((sum,row)=>sum+row.usd,0);
  return <div className="tour">
    <small>{t("Real routing rules · simulated approvals, capacity changes and QR scans. No external messages.","قواعد توزيع حقيقية مع محاكاة الاعتماد والسعة والرموز دون رسائل خارجية.")}</small>
    <div className="tour-metrics">
      {[[t("Request time","زمن الطلبات"),(history.reduce((a,x)=>a+x.ms,0)/1000).toFixed(2)+" s"],
        [t("Metered AI calls","طلبات الذكاء المقاسة"),metered.length+" · $"+(cost?cost.toFixed(5):"0")],
        [t("Received","المستلم"),kg(m?.received||0)+" / 42 kg"],
        [t("Meals","وجبات"),m?.meals||0]].map(([name,v])=><div key={name}><small>{name}</small><strong>{v}</strong></div>)}
    </div>
    <progress max={stages.length} value={index}/>
    <div aria-live="polite">
      <h2>{last?t(...stages[index-1].slice(1)):t("42 kg at the end of service","٤٢ كغ في نهاية الخدمة")}</h2>
      {index<3?<p>{t("38 kg vegetable rice · 4 kg dairy sauce","٣٨ كغ أرز بالخضار · ٤ كغ صلصة ألبان")}</p>:
        batch.legs.filter(l=>l.status!=="cancelled").map(l=><div className="bar" key={l.id}><b>{l.name}</b><span>{t("Tier","المستوى")} {l.tier} · {kg(grams(l))} kg · {status(l.status,t)}</span></div>)}
      {index>=2 && <small>{t("Dairy remains on hold. Only donation receipts count toward meals (400 g each).","الألبان معلقة. كل ٤٠٠ غرام من التبرعات المستلمة تعادل وجبة.")}</small>}
    </div>
    {error && <p role="alert">{error}</p>}
    <div className="bar">
      {!finished && !error && <>
        <Button type="button" className="button" onClick={()=>play(!playing)}>{playing?t("Pause","إيقاف مؤقت"):t("Play automatically","تشغيل تلقائي")}</Button>
        <Button type="button" disabled={busy || playing} onClick={advance}>{index===3?t("Simulate Shelter A full","محاكاة امتلاء الملجأ"):t("Next step","الخطوة التالية")} <ArrowRight size={14}/></Button>
      </>}
      {finished && <Button type="button" className="button" onClick={download}>{t("Download impact PDF","تنزيل تقرير الأثر")}</Button>}
      <Button type="button" disabled={busy} onClick={()=>{play(false);setHistory([]);setSession(crypto.randomUUID());fail("")}}><RotateCcw size={14}/>{t("Restart","إعادة")}</Button>
    </div>
    <b>{t("Decision log","سجل القرارات")} · {index}/8</b>
    <div className="tour-log">{[...history].reverse().map(row=><div className="bar" key={row.index}><span>{row.index+1}. {t(...stages[row.index].slice(1))}</span><small>{row.ms} ms</small></div>)}</div>
  </div>
}

export function MyRuns({ctx:{w,t},rows}){
  return <section><h2><Truck size={18}/> {t("My runs","رحلاتي")}</h2>
    <p>{t("Assigned stops in deadline order. Confirm pickup, then ask the recipient to verify delivery.","المحطات حسب الموعد. أكد الاستلام ثم اطلب تأكيد التسليم من المستلم.")}</p>
    {!rows.length && <p>{t("Booked runs for this site will appear here.","ستظهر رحلات هذا الموقع بعد الحجز.")}</p>}
    {rows.flatMap(b=>b.legs.filter(l=>["picked","booked"].includes(l.status)).map(l=>
      <article key={l.id}><div><b>{b.site} → {l.name}</b><small>{kg(grams(l))} kg · {time(b.deadline,w.settings.timezone,t)}</small>
      <span>{l.status==="picked"?t("✓ Collected · Delivery pending","تم الجمع · بانتظار التسليم"):t("Pickup pending","بانتظار الجمع")}</span></div>
      <Link href={"/rescues/"+b.id}>{l.status==="picked"?t("View delivery","عرض التسليم"):t("Start pickup","بدء الاستلام")}</Link></article>))}
  </section>
}
