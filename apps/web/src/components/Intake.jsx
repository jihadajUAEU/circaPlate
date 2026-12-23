"use client";
import {useState,useRef,useEffect} from "react";
import {Plus,Mic,Trash2} from "lucide-react";
import {api} from "./Workspace";
const lot=()=>({name:"",grams:"",category:"prepared_meals",hours:"",temp:"",expired:null,packaging:"unknown",allergens:[],checked:false,halal:false,vegetarian:false,resale:false});
const draft=()=>({site:"",lat:"",lng:"",minutes:40,budget:6500,lots:[lot()]});
const sample=()=>({...draft(),site:"Creekside banquet kitchen",lat:25.2425,lng:55.3412,lots:[
  {...lot(),name:"Vegetable rice",grams:38000,temp:67,hours:1,expired:false,packaging:"sealed",vegetarian:true,halal:true,checked:true},
  {...lot(),name:"Dairy sauce",grams:4000,category:"dairy",hours:3,allergens:["milk"]}
]});
export default function Intake({ctx,correction}){
  const {t,w,act,can,setError}=ctx;
  const [d,set]=useState(draft),[ready,setReady]=useState(false),[note,setNote]=useState(""),[channel,setChannel]=useState("manual"),[working,wait]=useState(false),[recording,record]=useState(false),[sound,setSound]=useState(null);
  const photo=useRef(),rec=useRef();
  const key="draft:"+localStorage.getItem("demo")+":"+w.demo+":"+(correction?.id||"");
  useEffect(()=>{
    const data=sessionStorage.getItem(key);
    if(correction){
      const {site,lat,lng,minutes,budget,lots}=correction;
      set({site,lat,lng,minutes,budget,lots:lots.map(({left,decision,...l})=>({...l,temp:l.temp??"",hours:l.hours??""}))});
    }else if(w.demo&&new URLSearchParams(location.search).has("sample")) set(sample());
    else if(data){const old=JSON.parse(data);set(old.d);setNote(old.note)}
    setReady(true);
    return ()=>rec.current?.stream.getTracks().forEach(x=>x.stop())
  },[]);
  useEffect(()=>{if(ready)sessionStorage.setItem(key,JSON.stringify({d,note}))},[ready,d,note]);
  function patch(values){set(prev=>({...prev,...values}))}
  function edit(i,v){patch({lots:d.lots.map((l,j)=>i===j?{...l,...v}:l)})}
  async function voice(){
    if(recording){rec.current.stop();return}
    try{
      const stream=await navigator.mediaDevices.getUserMedia({audio:true});
      const r=new MediaRecorder(stream);rec.current=r;
      const chunks=[];r.ondataavailable=e=>chunks.push(e.data);
      r.onstop=()=>{stream.getTracks().forEach(x=>x.stop());setSound(new Blob(chunks,{type:r.mimeType}));record(false)};
      r.start();record(true);setTimeout(()=>{if(r.state==="recording")r.stop()},30000);
    }catch{setError(t("Microphone unavailable. Type a note instead.","الميكروفون غير متاح."))}
  }
  async function extract(){
    wait(true);setError("");
    try{
      let rows;
      if(channel==="pos"){
        rows=JSON.parse(note).near_expiry_items;
        if(!Array.isArray(rows)||!rows.length||rows.some(x=>typeof x.dish!=="string"||!(x.weight_kg>0)))throw Error("Expected near_expiry_items with dish and weight_kg");
      }else{
        const f=new FormData();f.append("note",note);
        if(photo.current.files[0])f.append("photo",photo.current.files[0]);
        if(sound)f.append("audio",sound,"voice.webm");
        rows=(await api("extract",{method:"POST",body:f})).trays
      }
      patch({lots:rows.map(x=>({...lot(),name:x.name||x.dish,grams:x.weight_kg?Math.round(1000*x.weight_kg):"",temp:x.temp_c??x.hold_temp_c??"",hours:x.hours_held??"",allergens:x.allergens||[]}))});
      setChannel("manual");setSound(null);setNote("")
    }catch(e){setError(e.message)}finally{wait(false)}
  }
  async function submit(e){
    e.preventDefault();
    const offer={...d,lots:d.lots.map(l=>({...l,temp:l.temp===""?null:l.temp,hours:l.hours===""?null:l.hours}))};
    const result=await act(correction?"correct":"submit",{offer});
    if(result)sessionStorage.removeItem(key)
  }
  if(!can("submit"))return <p>{t("Kitchen access required","يتطلب صلاحية المطبخ")}</p>;
  const number=(label,v,fn,min,max,step=1,required=true)=><label>{label}<input type="number" value={v} required={required} min={min} max={max} step={step} onChange={e=>fn(e.target.value===""?"":Number(e.target.value))}/></label>;
  return <>
    {w.demo&&!correction&&<div className="bar hint">{t("Use fictional data in this workspace.","استخدم بيانات تجريبية فقط.")}<button onClick={()=>{set(sample());setChannel("manual")}}>{t("Load sample banquet","تحميل المثال")}</button></div>}
    <section><h2>{t("Intake method","طريقة الإدخال")}</h2><div className="actions">{[["manual","Enter lots","يدوي"],["ai","Photo, voice or note","صورة أو صوت"],["pos","POS import","نقاط البيع"]].map(([v,en,ar])=><button key={v} className={channel===v?"button":""} disabled={working||recording} onClick={()=>{if(channel!==v){setChannel(v);setNote("");setSound(null)}}}>{t(en,ar)}</button>)}</div>
      {channel!=="manual"&&<><textarea aria-label="Input" rows={4} placeholder={channel==="pos"?'{"near_expiry_items":[{"dish":"Rice","weight_kg":5}]}':t("Describe the food and measured quantities","صف الطعام والكميات")} value={note} onChange={e=>setNote(e.target.value)}/>
        {channel==="ai"&&<><input ref={photo} type="file" accept="image/*"/><button onClick={voice}><Mic size={16}/>{recording?t("Stop","إيقاف"):sound?t("Record again","تسجيل مجدد"):t("Record","تسجيل")}</button><p>{t("Extraction sends this input to the configured AI service. Verify the draft against records.","تحقق من البيانات المستخرجة قبل الإرسال.")}</p></>}
        <button disabled={working||recording} onClick={extract}>{working?"…":t("Replace lots with draft","استبدال الأصناف بالمسودة")}</button></>}
    </section>
    <form onSubmit={submit}><section><h2>{t("Collection details","بيانات الاستلام")}</h2>
      <label>{t("Kitchen","المطبخ")}<input required value={d.site} onChange={e=>patch({site:e.target.value,lat:"",lng:""})}/></label>
      <div className="fields">{number(t("Latitude","خط العرض"),d.lat,lat=>patch({lat}),-90,90,"any")}{number(t("Longitude","خط الطول"),d.lng,lng=>patch({lng}),-180,180,"any")}
      {number(t("Minutes remaining","الدقائق المتبقية"),d.minutes,minutes=>patch({minutes}),1,1440)}
      {number(t("Transport limit (AED)","ميزانية النقل"),d.budget===""?"":d.budget/100,v=>patch({budget:v===""?"":Math.round(v*100)}),0,100000,.01)}</div></section>
      {d.lots.map((l,i)=><section key={i}><div className="bar"><h2>{t("Lot","صنف")} {i+1}</h2>{d.lots.length>1&&<button type="button" aria-label="Remove" onClick={()=>patch({lots:d.lots.filter((_,j)=>j!==i)})}><Trash2 size={16}/></button>}</div>
        <div className="fields"><label>{t("Food","الطعام")}<input required value={l.name} onChange={e=>edit(i,{name:e.target.value})}/></label>
        <label>{t("Category","الفئة")}<select value={l.category} onChange={e=>edit(i,{category:e.target.value})}>{["prepared_meals","dairy","protein_meat","seafood","produce","bakery","beverages"].map((c,j)=><option value={c} key={c}>{t(c.replace("_"," "),["وجبات","ألبان","لحوم","بحريات","خضار","مخبوزات","مشروبات"][j])}</option>)}</select></label>
        {number(t("Weight (kg)","الوزن"),l.grams===""?"":l.grams/1000,v=>edit(i,{grams:v===""?"":Math.round(v*1000)}),.001,10000,.001)}
        {number(t("Measured °C","الحرارة"),l.temp,temp=>edit(i,{temp}),-80,150,.1,false)}
        {number(t("Hours held","ساعات الحفظ"),l.hours,hours=>edit(i,{hours}),0,10000,.01,false)}
        <label>{t("Packaging","التغليف")}<select value={l.packaging} onChange={e=>edit(i,{packaging:e.target.value})}>{["unknown","sealed","covered","open"].map((x,j)=><option value={x} key={x}>{t(x,["غير معروف","محكم","مغطى","مفتوح"][j])}</option>)}</select></label>
        <label>{t("Use-by check","الصلاحية")}<select value={String(l.expired)} onChange={e=>edit(i,{expired:JSON.parse(e.target.value)})}><option value="null">{t("Unknown","غير معروف")}</option><option value="false">{t("In date","صالح")}</option><option value="true">{t("Expired","منتهي")}</option></select></label>
        <label>{t("Allergens, comma separated","مسببات الحساسية")}<input value={l.allergens.join(",")} onChange={e=>edit(i,{allergens:e.target.value.split(",")})}/></label></div>
        <div className="actions">{[["halal","Halal","حلال"],["vegetarian","Vegetarian","نباتي"],["resale","Resale authorized","بيع مصرح"],["checked","Handling and allergens verified","تأكدت من السجلات والحساسية"]].map(([k,en,ar])=><label className="tick" key={k}><input type="checkbox" checked={l[k]} onChange={e=>edit(i,{[k]:e.target.checked})}/>{t(en,ar)}</label>)}</div></section>)}
      <div className="bar"><button type="button" onClick={()=>patch({lots:[...d.lots,lot()]})}><Plus size={16}/>{t("Add lot","إضافة صنف")}</button><button className="button" disabled={working||recording||channel!=="manual"}>{t("Submit for review","إرسال للمراجعة")}</button></div>
    </form></>
}
