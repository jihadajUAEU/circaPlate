import {useEffect,useRef,useState} from "react";
import Link from "next/link";
import {Button} from "./ui/button";
import {kg,time,terminal,post} from "./Workspace";

const sum=l=>Object.values(l.split).reduce((a,v)=>a+v,0);
const labels={"Shelter A":"ملجأ أ","Shelter B":"ملجأ ب","Shelter C":"ملجأ ج","Creekside banquet kitchen":"مطبخ الخور","Vegetable rice":"أرز بالخضار","Vegetable stew":"يخنة خضار","Flatbread":"خبز","Lentil soup":"شوربة العدس","Dairy sauce":"صلصة الألبان","Tier 2 Canteen":"مقصف المستوى الثاني","Tier 3 Compost":"تسميد المستوى الثالث"};
export const localName=(v,t)=>t(v,labels[v]||v);

export function Recommended({b,ctx:{act,t}}){
  const held=b.lots.filter((_,i)=>!b.eligible[i]);
  const [confirmed,check]=useState(false);
  if(held.length!==1 || b.lots.length<2)return null;
  const grams=b.metrics.total-held[0].grams;
  return <section className="ops"><h2>{t("Recommended decision","القرار المقترح")}</h2>
    <div>{t("Safety rules passed for","اجتاز فحوص السلامة")} {b.lots.filter((_,i)=>b.eligible[i]).map(l=>localName(l.name,t)).join(", ")} · {kg(grams)} {t("kg","كغ")}</div>
    <div className="note">{t("Keep on hold","تعليق")} · {localName(held[0].name,t)} · {kg(held[0].grams)} {t("kg","كغ")}
      <small>{t("Ask the kitchen to recheck this item. The transport budget stays with the approved items.","اطلب إعادة الفحص. تبقى ميزانية النقل مع الأصناف المعتمدة.")}</small></div>
    <label className="tick"><input type="checkbox" checked={confirmed} onChange={e=>check(e.target.checked)}/>{t("I reviewed the eligible items and authorize release","راجعت الأصناف المؤهلة وأوافق على الإفراج")}</label>
    <div className="bar"><Button type="button" variant="primary" disabled={!confirmed}
      onClick={()=>act("split_review",{note:t("Supervisor verified eligible items. Please recheck held item before release.","تم اعتماد المؤهل. يرجى إعادة فحص المعلق.")})}>
      {t("Approve","اعتماد")} {kg(grams)} {t("kg & request checks","كغ وطلب الفحوص")}</Button>
      <a href="#decisions">{t("Review individually","مراجعة فردية")}</a></div>
  </section>
}

function OfferCard({ctx:{t,act},b,l}){
  const [weight,set]=useState(kg(sum(l)));
  const [decline,ask]=useState(false);
  const valid=Number(weight)>0 && Number(weight)<=kg(sum(l));
  const fields={batch:b.id,leg:l.id};
  return <div className="offer">
    <small>{localName(b.site,t)} · {t("Estimated travel","مدة النقل")} {l.eta} {t("min","دقيقة")}</small>
    {Object.entries(l.split).filter(([,g])=>g).map(([i,g])=>{
      const lot=b.lots[i];
      return <div key={i}><b>{localName(lot.name,t)} · {kg(g)} {t("kg","كغ")}</b>
        <small>{[lot.halal&&t("Halal","حلال"),lot.vegetarian&&t("Vegetarian","نباتي")].filter(Boolean).join(" · ")}</small>
        {t("Reported allergens","الحساسية المبلغ عنها")} · {lot.allergens.join(", ")||t("None listed","غير مذكورة")}</div>
    })}
    <label>{t("Accept all or enter a smaller amount (kg)","قبول الكل أو تحديد وزن أقل (كغ)")}<input type="number" step="0.001" min=".001" max={kg(sum(l))} value={weight} onChange={e=>set(e.target.value)}/></label>
    <div className="bar"><Button type="button" variant="primary" disabled={!valid} onClick={()=>act("accept",{...fields,grams:Math.round(weight*1000)})}>{t("Accept","قبول")} {weight} {t("kg","كغ")}</Button>
    <Button type="button" onClick={()=>ask(!decline)}>{t("Decline offer","رفض العرض")}</Button>
    <Link href={"/rescues/"+b.id}>{t("Review offer","مراجعة العرض")}</Link></div>
    {decline && <Button type="button" variant="danger" onClick={()=>act("decline",fields)}>{t("Confirm decline & reassign","تأكيد الرفض وإعادة التوزيع")}</Button>}
  </div>
}

export function PartnerDesk({ctx}){
  const {w,t,act}=ctx, site=w.partners[0];
  const [space,set]=useState(""),[saved,done]=useState(false);
  const deliveries=w.batches.flatMap(b=>b.legs.filter(l=>l.status!=="cancelled").map(l=>({b,l})));
  const active=deliveries.filter(({b})=>!terminal.includes(b.status)&&b.status!=="paused");
  const grams=w.batches.reduce((n,b)=>n+b.metrics.received,0);
  return <section className="ops">
    <h2>{t("Receiving desk","مكتب الاستلام")} · {localName(site?.name,t)}</h2>
    <div className="bar"><b>{kg(grams)} {t("kg received to date","كغ مستلمة حتى الآن")}</b>
    <Link href="/rescues">{t("Receipt history","سجل الاستلام")}</Link></div>
    {site && <details><summary>{t("Update free capacity","تحديث السعة")} · {kg(site.free)} {t("kg","كغ")}</summary>
      <form onSubmit={async e=>{e.preventDefault();if(await act("capacity",{grams:Math.round(space*1000)})){done(true);set("")}}}>
        <label>{t("Free kg after existing reservations","السعة بعد الحجوزات بالكيلوغرام")}<input type="number" required min="0" max="100000" step=".001" value={space} onChange={e=>{set(e.target.value);done(false)}}/></label>
        <Button type="submit">{t("Save capacity","حفظ السعة")}</Button>
        {saved&&<p role="status">{t("Capacity saved. Existing reservations and quote expiry are unchanged.","حُفظت السعة دون تغيير الحجوزات أو صلاحية السعر.")}</p>}
      </form></details>}
    {active.map(({b,l})=>l.status==="offered"?<OfferCard key={l.id} ctx={ctx} l={l} b={b}/>:
      ["booked","accepted","picked"].includes(l.status)&&<article key={l.id}><div>{localName(b.site,t)} · {kg(sum(l))} {t("kg","كغ")}
      <small>{l.status==="picked"?t("In transit · estimated arrival","في الطريق · الوصول المتوقع")+" "+time(l.collected+60*l.eta,w.settings.timezone,t):t("Awaiting pickup","بانتظار الجمع")}</small></div>
      <Link href={"/rescues/"+b.id}>{t("View delivery","عرض التسليم")}</Link></article>)}
    {!active.length && <small>{t("New offers appear here when dispatch reserves space.","تظهر العروض عند حجز السعة.")}</small>}
  </section>
}

function Scanner({b,l,temperature,ctx:{t,load}}){
  const video=useRef(),[on,start]=useState(false),[error,fail]=useState("");
  useEffect(()=>{
    if(!on)return;
    let stopped=false,stream,timer;
    const stop=()=>{stream?.getTracks().forEach(track=>track.stop());clearTimeout(timer)};
    async function run(){
      try{
        const detector=new BarcodeDetector({formats:["qr_code"]});
        stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:"environment"}});
        if(stopped)return stop();
        video.current.srcObject=stream;
        await video.current.play();
        async function tick(){
          try{
            if(stopped)return;
            const [code]=await detector.detect(video.current);
            if(stopped)return;
            if(!code){timer=setTimeout(tick,300);return}
            stop();
            const token=new URL(code.rawValue).pathname.match(/^\/handoff\/([\w-]+)$/)?.[1];
            if(!token)throw Error();
            const info=await post("scan/"+token,{confirm:false});
            if(stopped || info.batch!==b.id || info.leg!==l.id || info.name!==l.name || info.action!=="pickup" || info.grams!==sum(l))throw Error();
            await post("scan/"+token,{confirm:true,temperature:temperature===""?null:Number(temperature)});
            if(!stopped){start(false);await load()}
          }catch{if(!stopped){start(false);fail(t("Check the pickup QR and try again.","تحقق من رمز الجمع."))}}
        }
        tick();
      }catch{if(!stopped){start(false);fail(t("Camera scanning unavailable. Use the phone camera to open the handoff link or confirm manually.","امسح بكاميرا الهاتف أو أكد يدوياً."))}}
    }
    run();
    return ()=>{stopped=true;stop()};
  },[on]);
  return <div><Button type="button" onClick={()=>{fail("");start(!on)}}>{on?t("Stop camera","إيقاف الكاميرا"):t("Scan pickup QR","مسح رمز الجمع")}</Button>
    {on&&<video ref={video} muted playsInline/>}{error&&<p role="alert">{error}</p>}</div>
}

function Stop({ctx,b,l}){
  const {t,act,w}=ctx;
  const [temp,set]=useState(""),[issue,ask]=useState(false);
  const valid=temp==="" || (+temp>=-80 && +temp<=150);
  const nav=(coords)=>coords?.every(Number.isFinite)&&<a target="_blank" rel="noopener noreferrer" href={"https://www.google.com/maps/dir/?api=1&destination="+coords.join(",")}>{t("Navigate ↗","الاتجاهات ↗")}</a>;
  const active=!terminal.includes(b.status)&&b.status!=="paused";
  return <section className="ops">
    <div className="bar"><b>{kg(sum(l))} {t("kg","كغ")} · {l.eta} {t("min","دقيقة")}</b><span>{t("Deliver by","موعد التسليم")} {time(b.deadline,w.settings.timezone,t)}</span></div>
    <h2>01 · {t("Pickup","الجمع")} {l.collected?"✓":""}</h2>
    <div>{localName(b.site,t)}<small>{b.address || [b.lat,b.lng].join(", ")}</small>{nav([b.lat,b.lng])}</div>
    {active && l.status==="booked" && <>
      <label>{t("Pickup temperature (°C, optional)","حرارة الجمع (اختياري)")}<input type="number" min="-80" max="150" step=".1" value={temp} onChange={e=>set(e.target.value)}/></label>
      {valid?<div className="bar"><Scanner key={temp} b={b} l={l} temperature={temp} ctx={ctx}/>
      <Button variant="primary" type="button" onClick={()=>act("pickup",{leg:l.id,temperature:temp===""?null:+temp})}>{t("Confirm pickup","تأكيد الجمع")}</Button></div>:<p role="alert">{t("Check temperature","تحقق من الحرارة")}</p>}
    </>}
    <h2>02 · {t("Delivery","التسليم")} {l.delivered?"✓":""}</h2>
    <div>{localName(l.name,t)}<small>{l.address||l.destination?.join(", ")}</small>{nav(l.destination)}</div>
    <p>{l.delivered?t("Receipt recorded","تم الاستلام"):t("Ask the recipient to verify weight and sign on their device.","اطلب من المستلم تأكيد الوزن والتوقيع على جهازه.")}</p>
    {active && ["booked","picked"].includes(l.status)&&<details><summary>{t("Report a problem","الإبلاغ عن مشكلة")}</summary>
      <Button type="button" onClick={()=>ask(true)}>{t("Carrier cancellation","إلغاء الناقل")}</Button>
      {issue&&<Button type="button" variant="danger" onClick={()=>act("driver_cancel",{leg:l.id,note:"Carrier cancelled"})}>{t("Confirm cancellation","تأكيد الإلغاء")}</Button>}
    </details>}
  </section>
}

export function Driver({ctx,b}){
  return <>{b.legs.filter(l=>l.status!=="cancelled").map(l=><Stop key={l.id} ctx={ctx} b={b} l={l}/>)}<Link href="/dispatch">{ctx.t("My runs","رحلاتي")}</Link></>
}
