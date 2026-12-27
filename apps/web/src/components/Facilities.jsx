"use client";

import {useState} from "react";
import {api, kg, status} from "./workspaceApi";
import {Locations} from "./Network";
import {Button} from "./ui/button";
import {Sprout, Recycle, Plus} from "lucide-react";

const regions=["Dubai","Abu Dhabi","Sharjah","Ajman","Umm Al Quwain","Ras Al Khaimah","Fujairah"];
const regionAr=["دبي","أبوظبي","الشارقة","عجمان","أم القيوين","رأس الخيمة","الفجيرة"];
const materials=[["produce","Fruit & vegetables","فواكه وخضار"],["bakery","Bakery","مخبوزات"],
  ["prepared_meals","Prepared meals","وجبات جاهزة"],["dairy","Dairy","ألبان"],["beverages","Beverages","مشروبات"]];
const labels={pending:["Pending review","قيد المراجعة"],changes:["Changes requested","مطلوب تعديل"],rejected:["Rejected","مرفوض"]};
const stage=n=>n.approval?"approved":n.review_status||"pending";

async function encode(file) {
  if(!file?.size) return;
  if(file.size>5000000) throw Error();
  const image=await createImageBitmap(file);
  const scale=Math.min(1,1100/Math.max(image.width,image.height));
  const canvas=document.createElement("canvas");
  canvas.width=Math.round(image.width*scale);
  canvas.height=Math.round(image.height*scale);
  canvas.getContext("2d").drawImage(image,0,0,canvas.width,canvas.height);
  image.close();
  const jpeg=canvas.toDataURL("image/jpeg",0.72).split(",")[1];
  if(!jpeg || jpeg.length>350000) throw Error();
  return jpeg;
}

function Application({ctx,kind,site,close}) {
  const {t,w,act}=ctx, farm=kind==="farm";
  const center=[site.lat??w.settings.lat,site.lng??w.settings.lng];
  const [coords,position]=useState(site.id?center:["",""]);
  const [error,report]=useState("");
  const [working,start]=useState(false);
  async function submit(e){
    e.preventDefault();
    if(working)return;
    report("");
    const form=new FormData(e.currentTarget);
    const {image,capacity,eta,price,...fields}=Object.fromEntries(form);
    const selected=form.getAll("materials");
    if(!selected.length)return report(t("Choose at least one material.","اختر مادة واحدة على الأقل."));
    start(true);
    try{
      const document=await encode(image);
      const partner={...fields,kind,tier:3,state:"unconfirmed",lat:Number(coords[0]),lng:Number(coords[1]),
        price:Math.round(price*100),free:Math.round(capacity*1000),eta:Number(eta),materials:selected};
      if(await act("facility",{partner,id:site.id,document}))close(true);
    }catch{report(t("Use a smaller JPG or PNG document image.","استخدم صورة مستند أصغر."))}
    finally{start(false)}
  }
  return <section className="facility-form">
    <div className="bar"><h2>{site.id?t("Update application","تعديل الطلب"):farm?t("Register farm","تسجيل مزرعة"):t("Register compost plant","تسجيل مصنع سماد")}</h2>
      <Button type="button" onClick={()=>close(false)}>{t("Cancel","إلغاء")}</Button></div>
    <p>{w.demo?t("Simulation only. Use fictional contact details and sample documents.","محاكاة فقط. استخدم بيانات ووثائق تجريبية."):t("Only authorized staff can review documents.","يمكن للموظفين المخولين فقط مراجعة المستندات.")}</p>
    <form onSubmit={submit}>
      <div className="fields">
        <label>{t("Facility name","اسم المنشأة")}<input name="name" maxLength={90} required defaultValue={site.name}/></label>
        <label>{t("Registration number","رقم التسجيل")}<input name="registration" minLength={2} maxLength={80} required defaultValue={site.registration}/></label>
        <label>{t("Contact person","مسؤول التواصل")}<input name="contact" required maxLength={90} defaultValue={site.contact}/></label>
        <label>{t("WhatsApp number","رقم واتساب")}<input type="tel" name="phone" dir="ltr" placeholder="+971…" required pattern="[+][1-9][0-9]{6,14}" defaultValue={site.phone}/></label>
        <label>{t("Emirate","الإمارة")}<select name="emirate" defaultValue={site.emirate}>{regions.map((r,i)=><option key={r} value={r}>{t(r,regionAr[i])}</option>)}</select></label>
        <label>{t("Receiving address","عنوان الاستلام")}<input name="address" maxLength={200} required defaultValue={site.address}/></label>
      </div>
      <Pin center={center} coords={coords} position={position} t={t}/>
      <div className="fields">
        {["Latitude","Longitude"].map((n,i)=><label key={n}>{t(n,i?"خط الطول":"خط العرض")}
          <input type="number" required step="any" min={i?-180:-90} max={i?180:90} value={coords[i]}
            onChange={e=>position(i?[coords[0],e.target.value]:[e.target.value,coords[1]])}/></label>)}
        <label>{t("Pickup kitchen","مطبخ الجمع")}<select name="origin" required defaultValue={site.origin||""}>
          <option value="">{t("Choose a kitchen","اختر مطبخاً")}</option>
          {w.kitchens.map(k=><option key={k.id} value={k.name}>{k.name}</option>)}</select></label>
        <label>{t("Daily capacity (kg)","السعة اليومية (كغ)")}<input name="capacity" required type="number" min="1" max="100000" defaultValue={site.id?(site.capacity??site.free)/1000:undefined}/></label>
        <label>{t("Transport cost","تكلفة النقل")} · {w.settings.currency}<input name="price" type="number" required min="0" step=".01" defaultValue={(site.price||0)/100}/></label>
        <label>{t("Travel time (min)","مدة الرحلة (دقيقة)")}<input type="number" min="1" max="1440" name="eta" required defaultValue={site.eta??30}/></label>
      </div>
      {farm&&<label>{t("Animal species (comma separated)","أنواع الحيوانات مفصولة بفواصل")}<input name="species" required maxLength={80} defaultValue={site.species}/></label>}
      <h3>{t("Accepted materials","المواد المقبولة")}</h3>
      <div className="actions">{materials.slice(0,farm?1:materials.length).map(([value,en,ar])=><label key={value} className="tick">
        <input type="checkbox" name="materials" value={value} required={farm} defaultChecked={farm||site.materials?.includes(value)}/>{t(en,ar)}</label>)}</div>
      <label>{t("Supporting document · optional JPG or PNG","مستند داعم · صورة اختيارية")}<input type="file" name="image" accept="image/jpeg,image/png"/></label>
      <p>{t("Every submission requires review. Animal feed also needs separate lot approval.","كل طلب يخضع للمراجعة. تتطلب الأعلاف موافقة مستقلة لكل صنف.")}</p>
      {error&&<p role="alert">{error}</p>}
      <Button type="submit" className="button" disabled={working}>{t("Submit for review","إرسال للمراجعة")}</Button>
    </form>
  </section>;
}

function Pin({center,coords,position,t}){
  const [open,toggle]=useState(false);
  return <><Button type="button" onClick={()=>toggle(!open)}>{open?t("Close map","إغلاق الخريطة"):t("Pick location on map","اختر الموقع على الخريطة")}</Button>
    {open&&<Locations nodes={[]} center={center} picking pin={coords.every(v=>v!=="")?coords.map(Number):null} onPick={(lat,lng)=>position([lat,lng])}/>}</>;
}

function Site({ctx,site:n,edit}){
  const {t,act,can,busy,setError}=ctx;
  const pending=stage(n)==="pending";
  async function view(){
    try{
      const url=URL.createObjectURL(await api("facilities/"+n.id+"/document"));
      const link=document.createElement("a");
      link.href=url;link.download="sample.jpg";link.click();
      setTimeout(()=>URL.revokeObjectURL(url),30000);
    }catch(e){setError(e.message)}
  }
  return <details className="site-review">
    <summary><strong>{n.name}</strong> · {n.emirate||n.address} · {kg(n.free)} {t("kg","كغ")}
      <span className={"badge "+n.state}>{n.approval?status(n.state,t):t(...(labels[stage(n)]||labels.pending))}</span>
    </summary>
    <p>{n.registration} · {n.address} · {n.contact} {n.phone}</p>
    <p>{n.origin} · {n.species} {(n.materials||[]).map(key=>materials.find(m=>m[0]===key)).filter(Boolean).map(m=>t(m[1],m[2])).join(", ")}</p>
    {n.approval&&<p>{t("Approved","معتمد")} · {n.approval.reference}</p>}
    {!n.approval&&n.review_note&&<p>{n.review_note}</p>}
    {n.has_document&&<Button type="button" onClick={view}>{t("Download sample document","تنزيل نموذج المستند")}</Button>}
    {can("facility")&&<Button type="button" onClick={()=>edit(n)}>{t("Edit and resubmit","تعديل وإعادة الإرسال")}</Button>}
    {pending&&can("farm_review")&&<form onSubmit={async e=>{
      e.preventDefault();
      const data=Object.fromEntries(new FormData(e.currentTarget));
      await act("farm_review",{id:n.id,...data});
    }}>
      <label>{t("Decision","القرار")}<select required name="decision" defaultValue="">
        <option value="">{t("Choose decision","اختر القرار")}</option>
        <option value="approved">{t("Approve","اعتماد")}</option>
        <option value="changes">{t("Request changes","طلب تعديلات")}</option>
        <option value="rejected">{t("Reject","رفض")}</option>
      </select></label>
      <label>{t("Review reference or reason","مرجع المراجعة أو السبب")}<input name="reference" required minLength={4} maxLength={100}/></label>
      <Button className="button" type="submit" disabled={busy}>{t("Save decision","حفظ القرار")}</Button>
    </form>}
  </details>
}

export default function Facilities({ctx,kind}){
  const {w,t,can}=ctx, farm=kind==="farm", Icon=farm?Sprout:Recycle;
  const [site,edit]=useState(()=>can("facility")&&new URLSearchParams(location.search).get("register")==="1"?{}:null);
  const [submitted,notify]=useState(false);
  const sites=w.partners.filter(n=>n.kind===kind).sort((a,b)=>Number(stage(b)==="pending")-Number(stage(a)==="pending")||b.applied-a.applied||a.name.localeCompare(b.name));
  if(site)return <Application ctx={ctx} kind={kind} site={site} close={ok=>{
    edit(null);notify(ok);history.replaceState(history.state,"","?tab="+(farm?"farms":"compost"));
  }}/>;
  return <section>
    <div className="bar"><h2><Icon size={20}/> {farm?t("Farms","المزارع"):t("Compost Plants","مصانع السماد")}</h2>
      {can("facility")&&<Button type="button" className="button" onClick={()=>edit({})}><Plus size={16}/>{farm?t("Register farm","تسجيل مزرعة"):t("Register compost plant","تسجيل مصنع سماد")}</Button>}</div>
    <p>{sites.filter(n=>n.state==="available"&&n.approval).length} {t("available","متاح")} · {sites.filter(n=>stage(n)==="pending").length} {t("pending review","قيد المراجعة")}</p>
    {farm&&<p>{t("Each lot needs a separate animal feed review.","كل دفعة أعلاف تتطلب مراجعة مستقلة.")}</p>}
    {submitted&&<p role="status">{t("Application submitted for review.","أُرسل الطلب للمراجعة.")}</p>}
    {submitted&&w.shared&&<button type="button" onClick={()=>ctx.switchRole("supervisor",undefined,"/settings?tab="+(farm?"farms":"compost"))}>{t("Switch to Food Safety","انتقل لسلامة الغذاء")} {t("→","←")}</button>}
    {sites.map(n=><Site key={n.id} ctx={ctx} site={n} edit={edit}/>)}
  </section>;
}
