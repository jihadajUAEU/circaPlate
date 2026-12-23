"use client";
import {useState,useEffect,useRef} from "react";
import {Badge,kg,money,status} from "./Workspace";
function Locations({nodes}){
  const root=useRef();
  useEffect(()=>{
    let map,closed=false;
    import("leaflet").then(({default:L})=>{
      if(closed)return;
      map=L.map(root.current,{scrollWheelZoom:false}).setView([25.2,55.3],10);
      L.tileLayer("https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png",{attribution:"© OpenStreetMap contributors © CARTO"}).addTo(map);
      for(const n of nodes){
        const label=document.createElement("span");label.textContent=n.name;
        L.circleMarker([n.lat,n.lng],{color:n.state==="available"?"#087f5b":"#aa5a20",fillOpacity:.65,radius:8}).bindTooltip(label).addTo(map)
      }
      if(nodes.length)map.fitBounds(nodes.map(n=>[n.lat,n.lng]),{maxZoom:13,padding:[30,30]})
    }).catch(()=>{if(!closed)root.current.hidden=true});
    return ()=>{closed=true;map?.remove()}
  },[nodes]);
  return <div className="map" ref={root}/>
}
export function Network({ctx:{w,t,act,can}}){
  const [edit,set]=useState(null);
  const tiers=[t("Charity","جمعية"),t("Buyer","مشترٍ"),t("Processor","معالج")];
  async function save(e){
    e.preventDefault();
    const f=Object.fromEntries(new FormData(e.target));
    const partner={...f,tier:+f.tier,lat:+f.lat,lng:+f.lng,free:Math.round(f.free*1000),price:Math.round(f.price*100),eta:+f.eta,halal:!!f.halal,vegetarian:!!f.vegetarian,excludes:f.excludes.split(",")};
    if(await act("partner",{partner,id:edit.id}))set(null)
  }
  return <>
  <section><div className="bar"><h2>{t("Receiving sites","مواقع الاستلام")}</h2>{can("partner")&&<button onClick={()=>set({})}>{t("Add recipient","إضافة مستلم")}</button>}</div>
  <p>{t("Available space and journey quotes expire after one hour. Confirm the origin and receiving window before planning.","تنتهي السعة والأسعار بعد ساعة. تحقق من نقطة الانطلاق والوقت.")}</p>
  {edit&&<form key={edit.id||"new"} onSubmit={save}><div className="fields">
    <label>{t("Type","النوع")}<select defaultValue={edit.tier} name="tier">{tiers.map((v,i)=><option key={v} value={i+1}>{v}</option>)}</select></label>
    <label>{t("Status","الحالة")}<select name="state" defaultValue={edit.state}>{["available","full","closed","suspended","unconfirmed"].map(s=><option key={s} value={s}>{status(s,t)}</option>)}</select></label>
    <label>{t("Name","الاسم")}<input name="name" defaultValue={edit.name} required/></label>
    <label>{t("Quote for kitchen","المطبخ المحدد")}<input name="origin" defaultValue={edit.origin} required={!w.demo}/></label>
    <label>WhatsApp<input name="phone" defaultValue={edit.phone} placeholder="+971…"/></label>
    {[["free","Available kg","الكيلوغرامات المتاحة",1000],["price","Quote AED","السعر",100],["eta","Minutes","الدقائق",1],["lat","Latitude","خط العرض",1],["lng","Longitude","خط الطول",1]].map(([k,en,ar,n])=><label key={k}>{t(en,ar)}<input required name={k} type="number" step="any" defaultValue={edit[k]!=null?edit[k]/n:""}/></label>)}
    <label>{t("Excluded allergens","الحساسية")}<input name="excludes" defaultValue={edit.excludes?.join(",")}/></label>
    <label className="tick"><input name="halal" type="checkbox" defaultChecked={edit.halal}/>{t("Halal only","حلال فقط")}</label>
    <label className="tick"><input name="vegetarian" type="checkbox" defaultChecked={edit.vegetarian}/>{t("Vegetarian only","نباتي فقط")}</label>
    </div><button className="button">{t("Confirm","تأكيد")}</button><button type="button" onClick={()=>set(null)}>{t("Cancel","إلغاء")}</button></form>}
  {w.partners.map(n=><article key={n.id}><div><b>{n.name}</b><small>{tiers[n.tier-1]} · {n.id} · {n.origin}</small></div><Badge s={n.state} t={t}/><span>{kg(n.free)} kg</span><span>AED {money(n.price)} · {n.eta} min</span>{can("partner")&&<button onClick={()=>set(n)}>{t("Update","تحديث")}</button>}</article>)}
  </section><Locations nodes={w.partners}/></>
}
