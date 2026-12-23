"use client";
import {useEffect, useState, useRef} from "react";
import {usePathname, useRouter} from "next/navigation";
import Link from "next/link";
import {LayoutDashboard, Truck, Inbox, ClipboardList, Users, Settings, ChartNoAxesCombined, FileText, ClipboardCheck, Plus, ArrowRight, RefreshCw, Moon, Sun, Menu, X, Leaf, Globe, Check, ChevronRight, MapPin, Clock, ArrowUpRight} from "lucide-react";
import Intake from "./Intake";
import {Network} from "./Network";
import Case from "./Case";

const nav=[
  ["","Overview","نظرة عامة",LayoutDashboard],["rescues","Rescues","الطلبات",ClipboardList],
  ["approvals","Approvals","الموافقات",ClipboardCheck],["dispatch","Dispatch","النقل",Truck],
  ["network","Recipients","المستلمون",Users],["messages","Inbox","الرسائل",Inbox],
  ["esg","Impact","الأثر",ChartNoAxesCombined],["reports","Reports","التقارير",FileText],
  ["settings","Settings","الإعدادات",Settings]
];
const labels={
  decisions_recorded:["Review completed","اكتملت المراجعة"],driver_cancel:["Driver cancelled","ألغى السائق"],
  replan:["Replanned","إعادة التخطيط"],pause:["Paused","معلّق"],resume:["Resumed","استئناف"],
  correct:["Corrected","تم التصحيح"],return:["Returned to kitchen","إعادة للمطبخ"],resolve:["Reconciled","تمت التسوية"],
  close_balance:["Unplaced balance documented","توثيق الرصيد"],failed:["Failed","فشل"],
  sending:["Sending","جارٍ الإرسال"],recall:["Recalled","مسترجع"],cancel:["Cancelled","ملغى"],
  simulation:["Simulation","محاكاة"],clarification_required:["Clarification needed","يتطلب توضيحاً"],
  over_budget:["Over budget","فوق الميزانية"],different_origin:["Quote for another kitchen","سعر لمطبخ آخر"],
  late:["Outside window","خارج المهلة"],incompatible:["No compatible lot","لا يوجد صنف متوافق"],
  pending:["Pending","قيد الانتظار"],release:["Released","مسموح"],reject:["Excluded","مستبعد"],recycle:["Processing only","معالجة فقط"],
  sealed:["Sealed","محكم"],open:["Open","مفتوح"],covered:["Covered","مغطى"],unknown:["Unknown","غير معروف"],
  submitted:["Submitted","تم الإرسال"],plan_updated:["Unallocated weight and route cost","الكمية المتبقية والتكلفة"],
  reservation_released:["Reservation released","إلغاء الحجز"],accept:["Accepted","تم القبول"],receive:["Receipt","استلام"],
  pickup:["Pickup","جمع"],book:["Booking recorded","تسجيل الحجز"],decline:["Declined","تم الرفض"],
  review:["Needs review","للمراجعة"],correction:["Needs correction","للتصحيح"],paused:["On hold","معلّق"],
  unplaced:["No route","لا يوجد مسار"],partial:["Partly allocated","تخصيص جزئي"],
  awaiting_recipient:["Awaiting reply","بانتظار الرد"],booking_required:["Book transport","احجز النقل"],
  booked:["Booked","تم الحجز"],in_transit:["In transit","في الطريق"],discrepancy:["Weight mismatch","فرق في الوزن"],
  completed:["Completed","مكتمل"],rejected:["Rejected","مرفوض"],recalled:["Recalled","تم الاسترجاع"],
  cancelled:["Cancelled","ملغى"],accepted:["Accepted","مقبول"],offered:["Offered","عرض مرسل"],
  picked:["Collected","تم الاستلام"],received:["Received","تم التسليم"],available:["Available","متاح"],
  full:["Full","ممتلئ"],closed:["Closed","مغلق"],unconfirmed:["Unconfirmed","غير مؤكد"],suspended:["Suspended","متوقف"]
};
export const terminal=["recalled","completed","rejected","cancelled"];
export const kg=g=>Number((g/1000).toFixed(3));
export const money=v=>(v/100).toLocaleString("en-AE",{maximumFractionDigits:2});
export function status(s,t){return labels[s]?t(...labels[s]):s.replaceAll("_"," ")}
export function time(ts){return new Date(ts*1000).toLocaleString("en-GB",{timeZone:"Asia/Dubai",hour:"2-digit",minute:"2-digit",day:"numeric",month:"short"})}
export function Badge({s,t}){return <span className={"badge "+s}>{status(s,t)}</span>}
export async function api(path,options={}){
  const key=sessionStorage.getItem("operator");
  const demo=localStorage.getItem("demo")||crypto.randomUUID();
  localStorage.setItem("demo",demo);
  const headers=key?{Authorization:"Bearer "+key}:{"X-Demo":demo};
  const r=await fetch("/api/"+path,{cache:"no-store",signal:AbortSignal.timeout(45000),...options,headers:{...headers,...options.headers}});
  if(!r.ok){const err=await r.json().catch(()=>null);throw new Error(typeof err?.detail==="string"?err.detail:"Request failed ("+r.status+")")}
  return r.headers.get("Content-Type")?.includes("json")?r.json():r.blob()
}
export const post=(path,body)=>api(path,{method:"POST",body:JSON.stringify(body),headers:{"Content-Type":"application/json"}});
function Ledger({rows,t,empty}){
  return !rows.length?<p className="empty">{empty||t("No matching collections.","لا توجد طلبات مطابقة.")}</p>:
    <div className="scroll"><table><thead><tr>{[t("Kitchen / rescue","المطبخ والطلب"),t("Deadline","الموعد"),t("Offered","المعروض"),t("Received","المستلم"),t("Status","الحالة"),""].map(x=><th key={x}>{x}</th>)}</tr></thead>
    <tbody>{rows.map(b=><tr key={b.id}><td><Link href={"/rescues/"+b.id}>{b.site}<small>{b.id} · {b.lots.map(l=>l.name).join(", ")}</small></Link></td>
    <td>{time(b.deadline)}</td><td>{kg(b.metrics.total)} kg</td><td>{kg(b.metrics.received)} kg</td><td><Badge s={b.status} t={t}/></td><td><Link aria-label={b.id} href={"/rescues/"+b.id}><ChevronRight size={17}/></Link></td></tr>)}</tbody></table></div>
}
function Dashboard({ctx}){
  const {w,t,section,can}=ctx;
  const [filter,setFilter]=useState(""),[search,setSearch]=useState("");
  const rows=w.batches;
  const sum=k=>rows.reduce((n,b)=>n+b.metrics[k],0);
  const pending=rows.filter(b=>!terminal.includes(b.status)).sort((a,b)=>a.deadline-b.deadline);
  const queue=pending.filter(b=>b.deadline-w.now<900||["review","paused","correction","partial","discrepancy","unplaced","booking_required"].includes(b.status));
  const diversion=sum("total")?(100*sum("received")/sum("total")).toFixed(1)+"%":"—";
  const stats=[[t("Surplus offered","الفائض المعروض"),kg(sum("total")),"kg"],[t("Donation receipts","التبرعات المستلمة"),kg(sum("donated")),"kg"],[t("Meal equivalents","ما يعادل وجبات"),Math.floor(sum("donated")/400),""],[t("Confirmed diversion","نسبة التحويل المؤكدة"),diversion,""]];
  const list=section==="dispatch"?pending.filter(b=>b.legs.some(l=>!["cancelled","received"].includes(l.status))):section==="approvals"?pending.filter(b=>["review","paused","correction","discrepancy"].includes(b.status)):rows;
  if(section==="reports")return <section><h2>{t("Reconciled collections","الطلبات المكتملة")}</h2><Ledger rows={rows.filter(b=>b.status==="completed")} t={t}/></section>;
  if(section==="messages")return <section><h2>{t("Partner messages","رسائل الشركاء")}</h2>{!w.messages.length&&<p className="empty">{t("No messages yet.","لا توجد رسائل.")}</p>}{[...w.messages].reverse().map((m,i)=><article key={i}><div>{m.batch?<Link href={"/rescues/"+m.batch}>{m.body}</Link>:m.body}<small>{time(m.at)} · {status(m.status,t)}</small></div>{can("notify")&&["pending","failed"].includes(m.status)&&rows.some(b=>b.id===m.batch&&b.legs.some(l=>l.id===m.leg&&l.status==="offered"))&&<button onClick={()=>ctx.act("notify",{batch:m.batch,leg:m.leg})}>{t("Send offer","إرسال العرض")}</button>}</article>)}</section>;
  if(section&&section!=="esg")return <section><div className="bar"><input type="search" placeholder={t("Find kitchen, food or ID","البحث بالمطبخ أو الطعام")} value={search} onChange={e=>setSearch(e.target.value)}/><select aria-label="Status" value={filter} onChange={e=>setFilter(e.target.value)}><option value="">{t("All statuses","كل الحالات")}</option>{[...new Set(list.map(b=>b.status))].map(s=><option value={s} key={s}>{status(s,t)}</option>)}</select></div><Ledger t={t} rows={list.filter(b=>(!filter||filter===b.status)&&[b.site,b.id,...b.lots.map(l=>l.name)].join(" ").toLowerCase().includes(search.toLowerCase()))}/></section>;
  return <>
    <div className="stats">{stats.map(([title,num,unit])=><div key={title}><span>{title}</span><strong>{num} <em>{unit}</em></strong></div>)}</div>
    {section==="esg"?<section><h2>{t("Receipt breakdown","تفاصيل الاستلام")}</h2>
      {[[t("Donations","التبرعات"),sum("donated")],[t("Commercial sales","المبيعات"),sum("sold")],[t("Organic recovery","إعادة التدوير"),sum("recycled")],[t("Without receipt","بدون إيصال"),sum("total")-sum("received")]].map(([label,v])=><article key={label}>{label}<progress value={v} max={sum("total")||1}/><b>{kg(v)} kg</b></article>)}<p>{t("One meal equivalent represents 400 g received by a charity. Recalled receipts are excluded. Carbon estimates require a verified baseline.","تعادل الوجبة ٤٠٠ غرام من التبرعات المستلمة. نستبعد الطلبات المسترجعة.")}</p></section>:
    <div className="split"><section><h2>{t("Needs attention","بحاجة إلى متابعة")} <em>{queue.length}</em></h2>
      {!queue.length&&<div className="blank"><Check/><h3>{t("No decisions waiting","لا قرارات معلقة")}</h3><p>{t("Requests for review and unplaced food appear here.","ستظهر طلبات المراجعة والكميات المتبقية هنا.")}</p>{w.demo&&!rows.length&&<Link className="button" href="/intake?sample=1">{t("Try a sample banquet","جرّب مثالاً")} <ArrowRight size={16}/></Link>}</div>}
      {queue.slice(0,4).map(b=><Link className="task" key={b.id} href={"/rescues/"+b.id}><div><b>{b.site}</b><small>{b.deadline<=w.now?t("Window closed · ","انتهت المهلة · "):b.deadline-w.now<900?t("Due soon · ","عاجل · "):""}{b.remaining?kg(b.remaining)+" kg · ":""}{time(b.deadline)} · {b.id}</small></div><Badge s={b.status} t={t}/><ChevronRight size={17}/></Link>)}</section>
      <section><div className="bar"><h2>{t("Receiving capacity","سعة الاستقبال")}</h2><Link href="/network"><ArrowUpRight size={18}/></Link></div>
      {w.partners.filter(n=>n.tier===1).map(n=><div className="capacity" key={n.id}><div className="bar"><span>{n.name}</span><b>{n.state==="available"?kg(n.free)+" kg":status(n.state,t)}</b></div><progress value={n.state==="available"?n.free:0} max={Math.max(1,...w.partners.filter(x=>x.tier===1).map(x=>x.free))}/></div>)}
      {!w.partners.length&&<Link href="/network">{t("Set up recipients","أضف المستلمين")}</Link>}</section></div>}
    <section><div className="bar"><h2>{t("Recent collections","أحدث الطلبات")}</h2><Link href="/rescues">{t("View all","عرض الكل")}</Link></div><Ledger t={t} rows={rows.slice(0,6)}/></section>
  </>
}
export default function Workspace(){
  const path=usePathname(),router=useRouter();
  const [,section,id]=path.split("/");
  const [w,setW]=useState(null),[error,setError]=useState(""),[busy,setBusy]=useState(false),[open,setOpen]=useState(false),[ar,setAr]=useState(false),[dark,setDark]=useState(false),[health,setHealth]=useState(null);
  const lock=useRef(false), retry=useRef({});
  const t=(en,arabic)=>ar?arabic:en;
  async function load(){
    try{setW(await api("workspace"));setError("")}catch(e){setError(e.message)}
    api("health").then(setHealth).catch(()=>setHealth(null))
  }
  useEffect(()=>{setAr(localStorage.lang==="ar");setDark(localStorage.theme==="dark")},[]);
  useEffect(()=>{setOpen(false);load()},[path]);
  useEffect(()=>{
    if(section==="intake"||section==="settings")return;
    const timer=setInterval(async()=>{
      if(lock.current||document.hidden)return;
      try{
        const next=await api("workspace");
        if(!lock.current)setW(old=>old&&next.version>=old.version?next:old)
      }catch{setError(t("Connection interrupted. Refresh to check current status.","انقطع الاتصال. قم بالتحديث."))}
    },30000);
    return ()=>clearInterval(timer)
  },[section,ar]);
  useEffect(()=>{document.documentElement.lang=ar?"ar":"en";document.documentElement.dir=ar?"rtl":"ltr";document.documentElement.classList.toggle("dark",dark)},[ar,dark]);
  async function act(action,fields={}){
    if(lock.current)return;
    lock.current=true;setBusy(true);setError("");
    const data={version:w.version,batch:id,action,...fields};
    const fingerprint=JSON.stringify(data);
    retry.current[fingerprint] ||= crypto.randomUUID();
    try{
      const result=await post("actions",{...data,request:retry.current[fingerprint]});
      await load();
      if(["submit","correct"].includes(action))router.push("/rescues/"+result.id);
      return result
    }catch(e){
      if(action==="submit"&&!fields.distinct&&e.message.startsWith("Possible duplicate")&&confirm(e.message+"\n"+t("Submit as a separate batch?","إرسال كطلب مستقل؟"))){
        lock.current=false;return await act(action,{...fields,distinct:true})
      }
      setError(e.message);window.scrollTo(0,0)
    }
    finally{lock.current=false;setBusy(false)}
  }
  const can=a=>["demo","admin"].includes(w?.role)||w?.permissions.includes(a);
  const ctx={w,t,ar,can,section,id,act,router,setError,load};
  const title=section==="handoff"?t("Handoff","التسليم"):id||t(...(nav.find(n=>n[0]===section)?.slice(1,3)||["New rescue","طلب جديد"]));
  function changeKey(key){Object.keys(sessionStorage).filter(k=>k.startsWith("draft:")).forEach(k=>sessionStorage.removeItem(k));sessionStorage.setItem("operator",key);location.assign("/")}
  return <div className="workspace">
    <aside className={open?"open":""}><div className="brand"><Leaf/>CircaPlate<button className="mobile" onClick={()=>setOpen(false)}><X/></button></div>
      <nav>{nav.map(([url,en,arabic,Icon])=><Link key={url} href={"/"+url} className={url===section?"current":""}><Icon size={18}/>{t(en,arabic)}{url==="approvals"&&w?.batches.some(b=>b.status==="review")&&<i/>}</Link>)}</nav>
      <footer><MapPin size={16}/> Dubai · GST <small>{w?.role}</small></footer>
    </aside>
    <main><header><button className="mobile" onClick={()=>setOpen(!open)}><Menu/></button>
      <span className="mode">{w?.demo?t("Demo workspace","مساحة تجريبية"):w?t("Operations","العمليات"):"…"}</span>
      <span className="spacer"/><button onClick={load} title="Refresh"><RefreshCw size={17}/></button><button onClick={()=>{setDark(!dark);localStorage.theme=dark?"light":"dark"}} title="Theme">{dark?<Sun size={18}/>:<Moon size={18}/>}</button><button onClick={()=>{setAr(!ar);localStorage.lang=ar?"en":"ar"}}><Globe size={16}/>{ar?"EN":"عربي"}</button></header>
      <div className="content"><div className="bar heading"><div><h1>{title}</h1><small>{w&&time(w.now)+" GST"} {w?.demo&&t(" · Simulated operations"," · محاكاة العمليات")}</small></div>
        {w&&can("submit")&&section!=="intake"&&<Link className="button" href="/intake"><Plus size={17}/>{t("New rescue","طلب جديد")}</Link>}</div>
        {error&&<div className="alert" role="alert">{error} <button onClick={load}>{t("Refresh","تحديث")}</button>{!w&&<button onClick={()=>changeKey("")}>Demo</button>}</div>}
        {w?<fieldset disabled={busy}>
          {section==="settings"?<section><h2>{t("Workspace access","الدخول")}</h2><form onSubmit={e=>{e.preventDefault();changeKey(e.currentTarget.elements.key.value)}}><label>{t("Operator key","مفتاح الدخول")}<input required name="key" type="password" autoComplete="off"/></label><button className="button">{t("Sign in","دخول")}</button></form>
          {w.demo?<button onClick={()=>confirm(t("Clear this demo?","مسح التجربة؟"))&&act("reset")}>{t("Reset demo","إعادة ضبط التجربة")}</button>:<button onClick={()=>changeKey("")}>{t("Sign out","خروج")}</button>}
          <h3>{t("Service configuration","إعدادات الخدمة")}</h3><p>{health?health.database+" · "+(health.extraction?t("AI configured","الذكاء الاصطناعي مهيأ"):t("Manual intake","إدخال يدوي"))+" · "+health.messaging:t("Status unknown","الحالة غير معروفة")}</p></section>:
          section==="network"?<Network ctx={ctx}/>:section==="intake"?<Intake ctx={ctx}/>:id?<Case ctx={ctx}/>:<Dashboard ctx={ctx}/>}
        </fieldset>:!error&&<p>{t("Opening workspace…","جار التحميل…")}</p>}
      </div></main></div>
}
