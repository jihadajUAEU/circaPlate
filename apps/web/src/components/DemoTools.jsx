"use client";
import {localName} from "./FieldWork";
import {useState,useRef,useEffect} from "react";
import Link from "next/link";
import {Play,Truck,ArrowRight,RotateCcw} from "lucide-react";
import {api,kg,time,status} from "./Workspace";
import {Button} from "./ui/button";
import {RouteBoard} from "./RouteBoard";

const stages=[
  ["intake","Kitchen submitted 42 kg","أرسل المطبخ ٤٢ كغ"],
  ["safety","4 kg dairy held for missing checks","تعليق ٤ كغ من الألبان لنقص الفحوص"],
  ["match","Supervisor cleared rice · offers sent","تم اعتماد الأرز وإرسال العروض"],
  ["reroute","Shelter A full · planner reassigned its share","امتلأ الملجأ الأول وأعيد توزيع حصته"],
  ["accept","Partners accepted the offers","وافق الشركاء على العروض"],
  ["book","Transport booked","تم حجز النقل"],
  ["pickup","Pickup QR handoffs confirmed","تم تأكيد الاستلام بالرمز"],
  ["dropoff","Delivery receipts verified","تم تأكيد التسليم"],
  ["processor","Dairy restricted to processing","الألبان للمعالجة فقط"],
  ["recover","Processor receipt verified","تم تأكيد استلام المعالج"]
];
const grams=l=>Object.values(l.split).reduce((n,g)=>n+g,0);
function simulation(id,path,data){

  return api(path,{headers:{Authorization:"","X-Demo":id,"X-Demo-Role":"demo","Content-Type":"application/json"},
    ...(data?{method:"POST",body:JSON.stringify(data)}:{})});
}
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
        <Button type="button" disabled={loading} onClick={()=>practice?visit(null,w.role,w.partner):seed()}>{practice?t("Exit practice","إنهاء التدريب"):t("Explore by role","جرّب المهام")}</Button>
        <Link className="button" href="/live"><Play size={15}/>{t("Watch a rescue","شاهد الإنقاذ")}</Link>
      </div>
    </section>

  </>
}

function openPractice(id, path, draft){
  const tab=window.open("about:blank","_blank");
  if(!tab)return false;
  tab.opener=null;
  const storage=tab.sessionStorage;
  storage.removeItem("operator");
  storage.practice=id;
  storage.practiceChoice="manual";
  storage.demoRole="demo";
  storage.removeItem("demoPartner");
  if(draft){
    storage.customRescue=id;
    storage.setItem("liveDraft:"+id,JSON.stringify(draft));
  }
  tab.location.replace(path);
  return true;
}

export function LiveRescue(){
  const [present,setPresent]=useState(false);
  useEffect(()=>{
    function sync(){setPresent(!!document.fullscreenElement)}
    document.addEventListener("fullscreenchange",sync);
    return ()=>document.removeEventListener("fullscreenchange",sync);
  },[]);
  async function toggle(){
    if(document.fullscreenElement)await document.exitFullscreen();
    else if(present)setPresent(false);
    else {
      setPresent(true);
      try{await document.documentElement.requestFullscreen()}catch{}
    }
    window.scrollTo(0,0);
  }
  const [ar,setAr]=useState(false),[ready,setReady]=useState(false);
  const t=(en,arabic)=>ar?arabic:en;
  useEffect(()=>{
    setAr(localStorage.lang==="ar" || new URLSearchParams(location.search).get("lang")==="ar");
    document.documentElement.classList.toggle("dark",localStorage.theme==="dark");
    setReady(true);
  },[]);
  useEffect(()=>{
    if(ready){
      document.documentElement.lang=ar?"ar":"en";
      document.documentElement.dir=ar?"rtl":"ltr";
    }
  },[ar,ready]);
  return <main className={"live-room"+(present?" presenting":"")}>
    <div className="bar"><Link href="/">← CircaPlate</Link>
      <Button aria-pressed={present} onClick={toggle}>{present?t("Exit presentation","إنهاء العرض"):t("Presentation mode","وضع العرض")}</Button>
      <Button onClick={()=>{localStorage.lang=ar?"en":"ar";setAr(!ar)}}>{ar?"English":"عربي"}</Button></div>
    <div className="bar live-title"><div><small>{t("GUIDED SIMULATION","محاكاة موجهة")}</small>
      <h1>{t("Live Rescue Experience","تجربة الإنقاذ المباشر")}</h1></div>
    </div>
    {ready && <Tour t={t}/>}
  </main>
}

function Tour({t}){
  const [session,setSession]=useState(()=>crypto.randomUUID());
  const [history,setHistory]=useState([]),[busy,setBusy]=useState(false);
  const [playing,play]=useState(false),[error,fail]=useState("");
  const [advice,showAdvice]=useState(null),[aiError,showAIError]=useState("");
  const running=useRef(false),startAt=useRef(null);
  const [elapsed,setElapsed]=useState(0);
  useEffect(()=>{
    if(!busy && !playing)return;
    const timer=setInterval(()=>{if(startAt.current)setElapsed(performance.now()-startAt.current)},200);
    return ()=>clearInterval(timer);
  },[busy,playing]);
  const index=history.length, last=history.at(-1), batch=last?.batch;
  const finished=index>=8;
  const [slow,pace]=useState(false),[panel,open]=useState(false),[draft,preview]=useState(null);
  const [usage,record]=useState([]);
  function launch(custom){
    if(!openPractice(custom?crypto.randomUUID():session,custom?"/intake?liveAI=1":"/rescues/"+batch.id,custom?draft:null))
      showAIError(t("Allow a new tab to open this practice.","اسمح بفتح نافذة جديدة للتدريب."));
  }
  const current=useRef(null),outcome=useRef(null);
  useEffect(()=>{
    if(index && matchMedia("(max-width: 760px)").matches)(index>=8?outcome:current).current?.scrollIntoView({block:"start"});
  },[index]);
  async function extract(event){
    event.preventDefault();
    if(running.current)return;
    const body=new FormData(event.currentTarget);
    for(const key of ["photo","audio"])if(!body.get(key)?.size)body.delete(key);
    body.set("preview","true");
    running.current=true;setBusy(true);showAIError("");preview(null);
    try{
      const sample=body.get("example");
      if(sample){
        const r=await fetch("/demo-rice."+sample);
        if(!r.ok)throw Error(t("Sample unavailable","العينة غير متاحة"));
        body.set(sample==="wav"?"audio":"photo",await r.blob(),"rice."+sample);
      }
      if(!body.has("photo")&&!body.has("audio")&&!body.get("note")?.trim())throw Error(t("Add a file, sample or note first.","أضف ملفاً أو عينة أو ملاحظة أولاً."));
      const result=await api("extract",{method:"POST",headers:{Authorization:"","X-Demo":session,"X-Demo-Role":"demo"},body});
      preview(result);record(prev=>[...prev,{usd:result.estimated_usd||0}]);
    }catch(e){showAIError(e.message)}
    finally{running.current=false;setBusy(false)}
  }
  async function advise(){
    if(running.current || index!==1)return;
    running.current=true;setBusy(true);play(false);showAIError("");
    try{
      const result=await simulation(session,"agents/haccp-advise",{batch:batch.id,
        question:t("Explain which item needs another check, and why.","اشرح بالعربية أي صنف يحتاج فحصاً إضافياً ولماذا.")});
      showAdvice(result);
    }catch(e){showAIError(e.message)}
    finally{running.current=false;setBusy(false)}
  }
  async function advance(choice){
    if(running.current || index===stages.length) return;
    startAt.current ??= performance.now();
    running.current=true;setBusy(true);
    const step=index===3 && typeof choice==="string"?choice:stages[index][0], start=performance.now();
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
      setElapsed(performance.now()-startAt.current);
      setHistory(prev=>[...prev,{batch:current,step,child:snapshot.batches.find(b=>b.parent===id),version:snapshot.version,ms:Math.round(performance.now()-start),index}]);
      if(step==="dropoff") play(false);
    }catch(e){fail(e.message);play(false)}
    finally{running.current=false;setBusy(false)}
  }
  useEffect(()=>{
    if(!playing || busy || finished || panel) return;
    const timer=setTimeout(advance,index?(slow?9500:2300):50);
    return ()=>clearTimeout(timer);
  },[index,busy,playing,finished,slow,panel]);
  async function download(){
    try{
      const a=document.createElement("a");
      a.href=URL.createObjectURL(await simulation(session,"report/"+batch.id));
      a.download=batch.id+"-simulation.pdf";a.click();
      setTimeout(()=>URL.revokeObjectURL(a.href),10000);
    }catch(e){fail(e.message)}
  }
  const m=batch?.consolidated||batch?.metrics;
  const routes=index>=9 && last.child?{...batch,legs:[...batch.legs,...last.child.legs]}:batch;
  const response=history[3]?.step;
  const decision=row=>row.step==="take_all"?t("Shelter A accepted all 22 kg","قبل الملجأ أ ٢٢ كغ"):row.step==="take_ten"?t("Shelter A accepted 10 kg · 12 kg reassigned","قبل الملجأ أ ١٠ كغ وأعيد توزيع ١٢ كغ"):t(...stages[row.index].slice(1));
  const agent=i=>i<3?t("Safety Agent","وكيل السلامة"):i<7?t("Matching & Dispatch Agent","وكيل التوزيع"):t("Impact Agent","وكيل الأثر");
  const why=row=>[
    t("Kitchen input · verify each item separately.","بيانات المطبخ · تحقق من كل صنف على حدة."),
    t("Safety rules · missing dairy checks require a kitchen response.","قواعد السلامة · نقص بيانات الألبان يتطلب رداً من المطبخ."),
    t("Supervisor approved rice. Charity capacity covers all 38 kg.","اعتمد المشرف الأرز وتستوعب الجمعيات ٣٨ كغ."),
    row.step==="take_all"?t("Capacity confirmed. Both reservations stand.","تأكدت السعة وبقي الحجزان."):row.step==="take_ten"?t("Only 10 kg fit at A. C can cover the remaining 12 kg.","يستوعب أ ١٠ كغ وينتقل الباقي إلى ج."):t("14 kg fit at C. Resale is allowed for the remaining 8 kg.","يستوعب ج ١٤ كغ ويسمح ببيع ٨ كغ."),
    t("Acceptance reserves capacity. Receipts are still pending.","القبول يحجز السعة بانتظار الاستلام."),
    t("Each booking requires separate pickup and delivery codes.","لكل حجز رمزان للجمع والتسليم."),
    t("Pickup alone adds no confirmed weight.","الجمع وحده لا يؤكد الوزن."),
    t("Only confirmed donations count toward meals.","تُحتسب التبرعات المستلمة فقط ضمن الوجبات."),
    t("Kitchen confirms expiry. Reviewer restricts dairy to processing.","أكد المطبخ انتهاء الصلاحية وأجاز المراجع المعالجة فقط."),
    t("Processor weight closes the balance without adding meals.","استلام المعالج يغلق الرصيد دون زيادة الوجبات.")
  ][row.index];
  const metered=advice?[...usage,{usd:advice.estimated_usd ?? 0}]:usage;
  const cost=metered.reduce((sum,row)=>sum+row.usd,0);
  return <div className="tour" data-step={index}>
    <small>{t("Real routing rules · simulated approvals, capacity changes and QR scans. No external messages.","قواعد توزيع حقيقية مع محاكاة الاعتماد والسعة والرموز دون رسائل خارجية.")}</small>
    {!index && <p className="opening">{t("Dubai · 10:45 pm. The hotel buffet just closed. The chef has one hour to place 38 kg of rice and check 4 kg of dairy sauce. Who can take it?","دبي · ١٠:٤٥ مساءً. انتهى بوفيه الفندق وأمام الطاهي ساعة لتوزيع ٣٨ كغ من الأرز وفحص ٤ كغ من صلصة الألبان. من يستطيع الاستلام؟")}</p>}
    <div className="bar live-controls">
      {!finished && !error && <>
        <select aria-label={t("Playback speed","سرعة العرض")} disabled={playing} value={slow?"stage":"quick"} onChange={e=>pace(e.target.value==="stage")}>
          <option value="quick">{t("Quick · ~20s","سريع · ٢٠ ثانية")}</option>
          <option value="stage">{t("Championship · ~70s","البطولة · ٧٠ ثانية")}</option>
        </select>
        <Button className="button" disabled={busy&&!playing} onClick={()=>{open(false);play(!playing)}}>{playing?t("Pause","إيقاف مؤقت"):t("Play automatically","تشغيل تلقائي")}</Button>
        <Button disabled={busy||playing} onClick={()=>{open(false);advance()}}>{index===3?t("Simulate Shelter A full","محاكاة امتلاء الملجأ"):t("Next step","الخطوة التالية")} <ArrowRight size={14}/></Button>
      </>}
      {finished && <Button className="button" onClick={download}>{t("Download impact PDF","تنزيل تقرير الأثر")}</Button>}
      {finished && index<10 && !error && <Button disabled={busy} onClick={()=>advance()}>{index===8?t("Review held dairy","مراجعة الألبان المعلقة"):t("Confirm processor receipt","تأكيد استلام المعالج")}</Button>}
      <Button className="try-ai" aria-expanded={panel} disabled={busy} onClick={()=>{play(false);open(!panel)}}>{t("Try live AI","جرّب الذكاء المباشر")}</Button>
      <Button disabled={busy} onClick={()=>{open(false);preview(null);record([]);showAdvice(null);showAIError("");startAt.current=null;setElapsed(0);play(false);setHistory([]);setSession(crypto.randomUUID());fail("")}}><RotateCcw size={14}/>{t("Restart","إعادة")}</Button>
    </div>
    {panel && <form className="live-ai" onSubmit={extract}>
      <b>{t("Send a food photo, voice memo or note to Azure AI","أرسل صورة طعام أو تسجيلاً أو ملاحظة إلى ذكاء أزور")}</b>
      <small>{t("Use samples without personal data. Shared daily allowance. Review your draft in a separate practice or continue the fixed 42 kg simulation.","استخدم عينات بلا بيانات شخصية ضمن الحصة اليومية المشتركة. راجع المسودة في تدريب منفصل أو تابع محاكاة ٤٢ كغ.")}</small>
      <label>{t("Example","عينة")}<select name="example"><option value="">{t("Use my input","استخدام مدخلاتي")}</option><option value="jpg">{t("Sample rice photo","صورة أرز")}</option><option value="wav">{t("English voice sample · 6 kg","عينة صوت إنجليزية · ٦ كغ")}</option></select></label>
      <label>{t("Voice language","لغة التسجيل")}<select name="language"><option value="">{t("Detect automatically","اكتشاف تلقائي")}</option>{Object.entries({en:"English",ar:"العربية",hi:"हिन्दी",ml:"മലയാളം",ur:"اردو",tl:"Tagalog"}).map(([v,n])=><option key={v} value={v}>{n}</option>)}</select></label>
      <label>{t("Food photo","صورة الطعام")}<input name="photo" type="file" accept="image/jpeg,image/png"/></label>
      <label>{t("Voice memo","تسجيل صوتي")}<input name="audio" type="file" accept="audio/*"/></label>
      <label>{t("Kitchen note","ملاحظة المطبخ")}<input name="note" maxLength={8000} placeholder={t("Two trays of vegetable rice, 6 kg each","صينيتان من الأرز بالخضار، ٦ كغ لكل منهما")}/></label>
      <Button type="submit" disabled={busy}>{busy?t("Working…","جارٍ التحليل"):t("Analyze with Azure AI","حلّل باستخدام أزور")}</Button>
      <a href="/intake?liveAI=1" target="_blank" rel="noopener noreferrer">{t("Open AI intake","فتح الإدخال الذكي")}</a>
      {draft && <div role="status"><b>{t("AI draft · verify all readings","مسودة ذكية · تحقق من كل القياسات")}</b>
        <p dir="auto">{draft.transcript||draft.scene_summary}</p>
        {draft.trays?.map((lot,i)=><p dir="auto" key={i}>{lot.name} · {lot.weight_kg??"?"} {t("kg","كغ")}</p>)}
        <small>{draft.elapsed_ms} ms</small>
        {draft.trays?.length?<Button type="button" onClick={()=>launch(true)}>{t("Try your own rescue","جرّب إنقاذك الخاص")}</Button>:<p>{t("No items found. Add a description or retry.","لم نجد أصنافاً. أضف وصفاً أو أعد المحاولة.")}</p>}</div>}
    </form>}
    {aiError && <small role="alert">{aiError}</small>}
    {error && <p role="alert">{error}</p>}
    {finished && m && <div ref={outcome} className="rescue-result" role="status">
      <strong>{m.meals} {t("meal equivalents","وجبة مكافئة")}</strong>
      <span>{kg(m.donated)} {t("kg donated","كغ تبرعات")} · {kg(m.sold)} {t("kg sold","كغ مبيعات")} · {kg(m.recycled)} {t("kg processed","كغ معالجة")}</span>
      <b>{m.receipts?.length} {t("receipts","إيصالات")} · {index===8?t("4 kg held","٤ كغ معلقة"):index===9?t("4 kg awaiting receipt","٤ كغ بانتظار الاستلام"):t("4 kg processed","٤ كغ للمعالجة")}</b>
      <Button onClick={()=>launch(false)}>{t("View this rescue in dashboard","عرض الإنقاذ في اللوحة")}</Button>
      <a href="/" target="_blank" rel="noopener noreferrer">{t("Separate role practice ↗","تدريب منفصل ↖")}</a>
      <div aria-hidden="true" className="outcome-track">{[m.donated,m.sold,m.recycled,m.pending].map((n,i)=>n>0?<i key={i} style={{flex:n,background:["#ffc463","#72bdff","#bcabff","#788597"][i]}}/>:null)}</div>
    </div>}
    <div className="tour-metrics">
      {[[t("Elapsed","الوقت"),(elapsed/1000).toFixed(1)+" s"],[t("Request time","زمن الطلبات"),(history.reduce((a,x)=>a+x.ms,0)/1000).toFixed(2)+" s"],
        [t("AI requests · est.","طلبات الذكاء · تقدير"),metered.length+" · $"+(cost?cost.toFixed(5):"0")],
        [t("Received","المستلم"),kg(m?.received||0)+t(" / 42 kg"," / ٤٢ كغ")],
        [t("Meals","وجبات"),m?.meals||0],[t("Confirmed","المؤكد"),((m?.received||0)/420).toFixed(1)+"%"]].map(([name,v])=><div key={name}><small>{name}</small><strong>{v}</strong></div>)}
    </div>
    <progress aria-label={t("Rescue progress","تقدم الإنقاذ")} max={8} value={Math.min(index,8)}/>
    <div ref={current} className="live-grid" data-start={index===0}><RouteBoard index={index} response={response} batch={routes} t={t}/><section className="live-panel"><div aria-live="polite">
      <b className="agent-caption">{agent(Math.max(0,index-1))} · {index}/{Math.max(8,index)} {last && " · "+last.ms+" ms"}</b>
      <h2>{last?decision(last):t("42 kg at the end of service","٤٢ كغ في نهاية الخدمة")}</h2>
      {last && <p className="agent-reason">{why(last)}</p>}
      {index<3?<p>{t("38 kg vegetable rice · 4 kg dairy sauce","٣٨ كغ أرز بالخضار · ٤ كغ صلصة ألبان")}</p>:
        routes.legs.filter(l=>l.status!=="cancelled").map(l=><div className="bar" key={l.id}><b>{localName(l.name,t)}</b><span>{t("Tier","المستوى")} {l.tier} · {kg(grams(l))} {t("kg","كغ")} · {status(l.status,t)}</span></div>)}
      {index>=2 && index<=8 && <small>{t("Dairy remains on hold. Only donation receipts count toward meals (400 g each).","الألبان معلقة. كل ٤٠٠ غرام من التبرعات المستلمة تعادل وجبة.")}</small>}
    </div>
    {index===3 && <div className="sample-chat"><b>{t("You are Shelter A · 22 kg offered","أنت الملجأ أ · عرض ٢٢ كغ")}</b><p>{t("Choose how much you can store. The planner reassigns the balance.","حدد السعة المتاحة لإعادة توزيع الباقي.")}</p><div className="bar">{[["take_all",22],["take_ten",10],["reroute",0]].map(([k,n])=><Button key={k} disabled={busy} onClick={()=>{play(false);advance(k)}}>{n?t("Accept "+n+" kg","قبول "+n+" كغ"):t("No capacity","ممتلئ")}</Button>)}</div></div>}
    {response==="reroute" && index===4 && <div className="sample-chat"><small>{t("Simulated WhatsApp · Shelter C","محاكاة واتساب · ملجأ ج")}</small>
      <p>{t("Can you receive 14 kg of vegetable rice? Please confirm free space.","هل يمكنكم استلام ١٤ كغ من الأرز؟ يرجى تأكيد السعة.")}</p></div>}
    {response==="reroute" && index===5 && <div className="sample-chat"><small>{t("Simulated reply · Shelter C","رد محاكاة · ملجأ ج")}</small>
      <p>{t("Confirmed. We have space for all 14 kg.","تم التأكيد. تتوفر سعة لـ١٤ كغ.")}</p></div>}
    {index===1 && !advice && <Button type="button" disabled={busy} onClick={advise}>{t("Ask live AI about these items · metered","استشارة الذكاء المباشر · مدفوع")}</Button>}
    {advice && <details open={index===1}><summary>{t("AI advisory only","استشارة الذكاء فقط")} · {advice.model}</summary>
      <p dir="auto">{advice.summary}</p><small>{advice.disclaimer}</small></details>}
    </section></div>
    <b>{t("Decision log","سجل القرارات")} · {index}/{Math.max(8,index)}</b>
    {!index && <small>{t("Choose Next step to pause after intake and optionally request a live AI assessment.","اختر الخطوة التالية للتوقف بعد الإدخال وطلب تقييم ذكي اختياري.")}</small>}
    <div className="tour-log">{[...history].reverse().map(row=><div className="bar" key={row.index}><span>{row.index+1}. {agent(row.index)} · {decision(row)}<small>{why(row)}</small></span><small>{row.ms} ms</small></div>)}</div>
  </div>
}

export function MyRuns({ctx:{w,t},rows}){
  return <section><h2><Truck size={18}/> {t("My runs","رحلاتي")}</h2>
    <p>{t("Assigned stops in deadline order. Confirm pickup, then ask the recipient to verify delivery.","المحطات حسب الموعد. أكد الاستلام ثم اطلب تأكيد التسليم من المستلم.")}</p>
    {!rows.length && <p>{t("Your assigned bookings will appear here.","ستظهر رحلات هذا الموقع بعد الحجز.")}</p>}
    {rows.flatMap(b=>b.legs.filter(l=>["picked","booked"].includes(l.status)).map(l=>
      <article key={l.id}><div><b>{localName(b.site,t)} {t("→","←")} {localName(l.name,t)}</b><small>{kg(grams(l))} {t("kg","كغ")} · {time(b.deadline,w.settings.timezone,t)}</small>
      <span>{l.status==="picked"?t("✓ Collected · Delivery pending","تم الجمع · بانتظار التسليم"):t("Pickup pending","بانتظار الجمع")}</span></div>
      <Link href={"/rescues/"+b.id}>{l.status==="picked"?t("View delivery","عرض التسليم"):t("Start pickup","بدء الاستلام")}</Link></article>))}
  </section>
}
