"use client";
import {useState,useEffect} from "react";
import Intake from "./Intake";
import {api,post,kg,time,money,terminal,Badge,status} from "./Workspace";
function Scan({ctx:{id,t,setError}}){
  const [info,set]=useState(),[weight,change]=useState("");
  async function scan(confirm){
    try{const r=await post("scan/"+encodeURIComponent(id),{confirm,grams:Math.round(weight*1000)});set(r);change(kg(r.grams))}
    catch(e){setError(e.message)}
  }
  useEffect(()=>{scan(false)},[id]);
  return info?<section><h2>{info.name} · {info.batch}</h2><p>{kg(info.grams)} kg</p>
    {info.confirmed?t("Recorded","تم التسجيل"):<>{info.action==="receive"&&<label>{t("Received kg","المستلم")}<input type="number" value={weight} onChange={e=>change(e.target.value)}/></label>}
    <button className="button" disabled={weight===""} onClick={()=>scan(true)}>{info.action==="pickup"?t("Confirm pickup","تأكيد الجمع"):t("Confirm receipt","تأكيد الاستلام")}</button></>}</section>:null
}
function Route({ctx:{w,t,can,act,setError},l,b}){
  const total=Object.values(l.split).reduce((a,v)=>a+v,0);
  const [weight,set]=useState(kg(total)),[image,show]=useState("");
  useEffect(()=>{set(kg(total));show("")},[l.status,total]);
  useEffect(()=>()=>{if(image)URL.revokeObjectURL(image)},[image]);
  async function qr(){
    try{show(URL.createObjectURL(await api("qr/"+b.id+"/"+l.id+"/"+(l.status==="booked"?"pickup":"dropoff"))))}
    catch(e){setError(e.message)}
  }
  const active=!terminal.includes(b.status)&&b.status!=="paused";
  const button=(a,en,ar,primary=false)=>can(a)&&<button className={primary?"button":""} disabled={["accept","receive"].includes(a)&&weight===""} onClick={()=>{
    const note=a==="book"?prompt(t("Carrier confirmation reference","رقم تأكيد الناقل"),w.demo?"SIM-"+l.id:""):"";
    if(note!==null)act(a,{leg:l.id,grams:Math.round(weight*1000),note})
  }}>{t(en,ar)}</button>;
  return <div className="route"><div className="bar"><b>{l.name} · {kg(total)} kg</b><Badge s={l.status} t={t}/></div>
    <p>{Object.entries(l.split).filter(([,v])=>v).map(([i,v])=>b.lots[i].name+" "+kg(v)+" kg").join(", ")} · AED {money(l.price)} · {l.eta} min · {l.distance} {t("km straight line","كم مباشرة")}</p>
    {l.delivered&&<p>{t("Received","المستلم")} {kg(l.received)} kg · {time(l.delivered)}</p>}
    {active&&<div className="actions">
      {((l.status==="offered"&&can("accept"))||(l.status==="picked"&&can("receive")))&&<label>kg<input type="number" step=".001" min="0" max={kg(total)} value={weight} onChange={e=>set(e.target.value)}/></label>}
      {l.status==="offered"&&<>{button("accept","Accept","قبول",true)}{button("full","No space","ممتلئ")}{button("decline","Decline","رفض")}</>}
      {l.status==="accepted"&&<>{button("book","Record confirmed booking","سجل تأكيد الحجز",true)}{button("decline","Decline","رفض")}</>}
      {l.status==="booked"&&button("pickup","Confirm pickup","تأكيد الجمع",true)}
      {l.status==="picked"&&button("receive","Confirm receipt","تأكيد التسليم",true)}
      {["picked","booked"].includes(l.status)&&<>{button("driver_cancel","Driver cancelled","ألغى السائق")}{["admin","demo","operations"].includes(w.role)&&<button onClick={qr}>{t("Show QR","رمز التسليم")}</button>}</>}
      {l.status==="discrepancy"&&can("resolve")&&<button onClick={()=>{const note=prompt(t("Account for the missing weight","سبب الفرق"));if(note)act("resolve",{leg:l.id,note})}}>{t("Reconcile","تسوية")}</button>}
    </div>}
    {image&&<img width="180" alt="QR" src={image}/>}
  </div>
}
export default function Case({ctx}){
  const {id,w,t,act,can,setError,section}=ctx;
  const [choices,choose]=useState({}),[note,setNote]=useState("");
  const b=w.batches.find(x=>x.id===id);
  if(section==="handoff")return <Scan ctx={ctx}/>;
  if(!b)return <p>{t("This record is unavailable in this workspace.","هذا السجل غير متاح.")}</p>;
  if(b.status==="correction"&&can("correct"))return <Intake ctx={ctx} correction={b}/>;
  const review=b.status==="review",active=!terminal.includes(b.status);
  async function pdf(){
    try{const a=document.createElement("a");a.href=URL.createObjectURL(await api("report/"+id));a.download=id+".pdf";a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000)}
    catch(e){setError(e.message)}
  }
  function reason(action){const text=prompt(t("Record the reason or reference","سجل السبب أو المرجع"));if(text)act(action,{note:text})}
  return <>
    <section><div className="bar"><h2>{b.site}</h2><Badge t={t} s={b.status}/></div>
    <p>{t("Deliver by","الموعد")} {time(b.deadline)} GST · {kg(b.metrics.total)} kg · AED {money(b.metrics.cost)} / {money(b.budget)}</p>
    {b.status==="recalled"&&<div className="alert">{t("Stop distribution. Notify each carrier and recipient directly and log the recall with the site coordinator.","أوقف التوزيع وأبلغ الناقلين والمستلمين مباشرة.")}</div>}
    {b.status==="paused"&&<div className="alert">{t("Dispatch suspended. Contact the site supervisor before taking further action.","تم تعليق النقل. تواصل مع المشرف.")}</div>}
    {b.remaining>0&&active&&<div className="alert">{kg(b.remaining)} kg {t("still need a destination","تحتاج إلى وجهة")} {can("replan")&&b.status!=="paused"&&<button onClick={()=>{const v=prompt(t("Maximum total AED","ميزانية النقل"),b.budget/100);if(v)act("replan",{budget:Math.round(v*100)})}}>{t("Replan","أعد التخطيط")}</button>}</div>}
    {b.status==="completed"&&["admin","demo","operations","supervisor","analyst"].includes(w.role)&&<button className="button" onClick={pdf}>{t("Download receipt report","تحميل التقرير")}</button>}
    <div className="actions">
    {["partial","unplaced"].includes(b.status)&&can("close_balance")&&<button onClick={()=>reason("close_balance")}>{t("Document unplaced balance","توثيق الكمية المتبقية")}</button>}
    {active&&can("pause")&&b.status!=="correction"&&b.status!=="paused"&&<button onClick={()=>reason("pause")}>{t("Put on hold","تعليق")}</button>}
    {b.status==="paused"&&can("resume")&&<button onClick={()=>reason("resume")}>{t("Resume after review","متابعة")}</button>}
    {active&&b.legs.every(l=>["accepted","offered","cancelled"].includes(l.status))&&can("cancel")&&<button onClick={()=>reason("cancel")}>{t("Cancel rescue","إلغاء الطلب")}</button>}
    {(active||b.status==="completed")&&can("recall")&&<button onClick={()=>reason("recall")}>{t("Recall and stop","استرجاع وإيقاف")}</button>}</div>
    </section>
    <div className="split"><div><section><h2>{t("Food lots","الأصناف")}</h2>
    {b.lots.map((l,i)=><div className="route" key={i}><b>{l.name} · {kg(l.grams)} kg</b>
    <p>{l.temp??"—"} °C · {l.hours??"—"} h · {status(l.packaging,t)} · {l.allergens.join(", ")||t("No allergens listed","لم تُدرج مسببات حساسية")}</p>
    <small>{l.checked?t("Records checked","تم التحقق"):t("Missing verification","بانتظار التحقق")} · {l.expired===true?t("Expired","منتهي"):l.expired===false?t("In date","صالح"):t("Expiry unknown","صلاحية مجهولة")} · {l.resale?t("Resale allowed","البيع مسموح"):t("No resale","ممنوع البيع")}</small>
    {!b.eligible[i]&&<p className="alert">{t("Release blocked. Check temperature, packaging, expiry and handling records.","الإفراج محظور. راجع سجلات السلامة.")}</p>}
    {review&&can("review")?<select aria-label={l.name} value={choices[i]||""} onChange={e=>choose({...choices,[i]:e.target.value})}>
    <option value="">{t("Choose a decision","اختر قراراً")}</option>{b.eligible[i]&&<option value="release">{t("Release for distribution","السماح بالتوزيع")}</option>}
    <option value="reject">{t("Exclude from dispatch","استبعاد")}</option><option value="recycle">{t("Approved for processing only","للمعالجة فقط")}</option></select>:<small>{status(l.decision,t)}</small>}</div>)}
    {review&&can("review")&&<><label>{t("Supervisor record or reason","مرجع المشرف أو السبب")}<input value={note} onChange={e=>setNote(e.target.value)}/></label>
    <div className="actions"><button className="button" disabled={!note.trim()||b.lots.some((_,i)=>!choices[i])} onClick={()=>act("review",{note,decisions:b.lots.map((_,i)=>choices[i])})}>{t("Confirm decisions","تأكيد")}</button>
    <button disabled={!note.trim()} onClick={()=>act("return",{note})}>{t("Request correction","طلب تصحيح")}</button>
    <button disabled={!note.trim()} onClick={()=>act("reject",{note})}>{t("Reject batch","رفض الطلب")}</button></div></>}
    </section>
    {b.legs.length>0&&<section><h2>{t("Routes","المسارات")}</h2>{b.legs.map(l=><Route key={l.id} ctx={ctx} l={l} b={b}/>)}</section>}</div>
    <div><section><h2>{t("Planning details","تفاصيل التخطيط")}</h2><p>{t("Charities have priority. The planner checks fit, time and budget, then favors lower quotes for equal weight.","الأولوية للجمعيات مع مراعاة الوقت والميزانية.")}</p>
      {b.alternatives?.length>0&&<><h3>{t("Other options at planning time","خيارات أخرى عند التخطيط")}</h3>{b.alternatives.map((n,i)=><article key={i}>{n.name}<small>{kg(n.grams)} kg · AED {money(n.price)} · {n.eta} min</small></article>)}</>}
      {b.reasons.length>0&&<h3>{t("Excluded from this plan","خيارات مستبعدة")}</h3>}
      {b.reasons.map(([n,r])=><article key={n}>{n}<small>{status(r,t)}</small></article>)}
      <p>{t("Confirmed receipts","الاستلام المؤكد")} · {kg(b.metrics.received)} kg</p></section>
    <section><h2>{t("Activity","النشاط")}</h2>{[...b.events].reverse().map((e,i)=><div className="event" key={i}><b>{status(e.action,t)}</b> {e.note}<small>{e.actor} · {time(e.at)}</small></div>)}</section></div></div>
  </>
}
