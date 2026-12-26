"use client";
import {useEffect, useState} from "react";
import {BookOpen, ExternalLink} from "lucide-react";
import styles from "./SafetyEvidence.module.css";

function Sources({url,t}) {
  const [data,setData]=useState(null);
  const [retry,again]=useState(0);
  useEffect(()=>{
    const controller=new AbortController();
    const timer=setTimeout(()=>controller.abort(),8000);
    let live=true;
    fetch(url,{signal:controller.signal,credentials:"omit"})
      .then(res=>res.ok?res.json():null)
      .then(value=>{if(live)setData(value?.records?.length?value:false)})
      .catch(()=>{if(live)setData(false)})
      .finally(()=>clearTimeout(timer));
    return ()=>{live=false;clearTimeout(timer);controller.abort()};
  },[url,retry]);
  if(data===null)return <small role="status">{t("Finding sources…","جارٍ البحث…")}</small>;
  if(!data)return <div role="status">{t("References unavailable. Keep existing holds.","المراجع غير متاحة. أبقِ التعليق الحالي.")} <button type="button" onClick={()=>{setData(null);again(retry+1)}}>{t("Retry","إعادة المحاولة")}</button></div>;
  return <>
    <small>{t("Reference only · Supervisor review required","للاستدلال فقط · يلزم تقييم المشرف")} · <bdi>{data.version}</bdi></small>
    {data.records.map(r=><div className={styles.row} key={r.rule_code}>
      <strong>{t(r.title,r.ar)}</strong>
      <div>{t(r.content,r.arabic)}</div>
      {r.url?<a href={r.url} target="_blank" rel="noopener noreferrer"><bdi>{r.edition} · {r.rule_code}</bdi> <ExternalLink size={13}/></a>:
        <small>{t("Application policy","سياسة التطبيق")} · <bdi>{r.rule_code}</bdi></small>}
    </div>)}
  </>;
}

export default function SafetyEvidence({topics,city="",t=en=>en,expanded=false}) {
  const [show,setShow]=useState(expanded);
  // Send only public topic codes and the regional scope. Never send a site name or lot data.
  const area=/^(dubai|دبي)$/i.test(city.trim())?"Dubai":/^(abu dhabi|أبو ?ظبي)$/i.test(city.trim())?"Abu Dhabi":"";
  const url="/api/safety/evidence?"+new URLSearchParams({city:area,topics:[...new Set(topics)].sort().join(",")});
  return <details className={styles.panel} open={show} onToggle={e=>setShow(e.currentTarget.open)}>
    <summary><BookOpen size={16}/> {t("Safety evidence","أدلة سلامة الغذاء")}</summary>
    {show&&<Sources key={url} url={url} t={t}/>}
  </details>;
}
