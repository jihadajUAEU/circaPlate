import {useState,useEffect} from "react";
import {api,kg,money} from "./workspaceApi";
import {Button} from "./ui/button";
import {localName} from "./FieldWork";

export default function Impact({ctx:{w,t,setError}}){
  const [period,group]=useState("month"),[carbon,setCarbon]=useState(""),[value,setValue]=useState("");
  const [data,set]=useState(null);
  const path="impact?period="+period+(carbon!==""?"&carbon="+encodeURIComponent(carbon):"")+(value!==""?"&value="+encodeURIComponent(value):"");
  const valid=[carbon,value].every(v=>Number(v)>=0&&Number(v)<=1000000);
  useEffect(()=>{
    let stale=false;
    const timer=setTimeout(()=>{
      if(valid)api(path).then(d=>{if(!stale)set(d)}).catch(e=>{if(!stale)setError(e.message)});
    },250);
    return ()=>{stale=true;clearTimeout(timer)};
  },[path,w.version]);
  async function download(){
    try{
      const a=document.createElement("a");
      a.href=URL.createObjectURL(await api(path+"&pdf=true"));a.download="CircaPlate-impact-"+period+".pdf";a.click();
      setTimeout(()=>URL.revokeObjectURL(a.href),10000);
    }catch(e){setError(e.message)}
  }
  const m=data?.total,unit=t(" kg"," كغ");
  return <section className="ops">
    <div className="bar"><h2>{t("Organization impact","أثر المؤسسة")}</h2>
      <Button type="button" variant="primary" disabled={!data||!valid} onClick={download}>{t("Download impact PDF","تنزيل تقرير الأثر")}</Button></div>
    {m && <>
      <div className="note"><b>{t("Completed rescue diversion","تحويل الطلبات المكتملة")} · {m.diversion==null?"—":m.diversion+"%"}</b>
        <small>{kg(m.settled)} / {kg(m.closed)}{unit} · {t("Only completed cases count here.","للطلبات المكتملة فقط.")}</small></div>
      <div className="bar">
        {m.feed>0 && <span>{t("Animal feed receipts","إيصالات العلف")} <b>{kg(m.feed)}{unit}</b></span>}
        <span>{t("Still pending","قيد المعالجة")} <b>{kg(m.pending)}{unit}</b></span>
        <span>{t("Closed without confirmation","مغلق دون تأكيد")} <b>{kg(m.unverified)}{unit}</b></span>
      </div>
      {Object.entries(data.reasons).map(([reason,g])=><small key={reason}>{reason.replaceAll("_"," ")} · {kg(g)}{unit}</small>)}
      <div className="bar"><h3>{t("Trends by submission date","حسب تاريخ التقديم")+" · "+data.timezone}</h3>
        <select aria-label={t("Period","الفترة")} value={period} onChange={e=>group(e.target.value)}>
          <option value="day">{t("Daily","يومي")}</option><option value="week">{t("Weekly","أسبوعي")}</option><option value="month">{t("Monthly","شهري")}</option>
        </select></div>
      {Object.keys(data.periods).length===0?<p>{t("No submissions yet.","لا توجد طلبات.")}</p>:<div className="scroll"><table>
        <thead><tr>{[t("Period","الفترة"),t("Offered","المعروض"),t("Received","المستلم"),t("Pending","معلق")].map(v=><th key={v}>{v}</th>)}</tr></thead>
        <tbody>{Object.entries(data.periods).map(([label,row])=><tr key={label}><th>{label}</th>
          <td>{kg(row.offered)}{unit}</td><td>{kg(row.received)}{unit}<progress aria-label={label} value={row.received} max={row.offered||1}/></td><td>{kg(row.pending)}{unit}</td></tr>)}</tbody>
      </table></div>}
      <div className="split">{["kitchens","recipients"].map(key=><div key={key}><h3>{key==="kitchens"?t("Received by kitchen of origin","المستلم حسب المطبخ"):t("Received by partner","المستلم حسب الشريك")}</h3>
        {Object.entries(data[key]).map(([name,g])=><div className="measure" key={name}><span>{localName(name,t)}</span><b>{kg(g)}{unit}</b></div>)}</div>)}</div>
      <h3>{t("Financial and carbon scenarios","تقديرات المال والكربون")}</h3>
      <div>{t("Transport quotes for completed rescues","عروض أسعار النقل للمكتمل")} · {money(m.transport,data.currency)}</div>
      <small>{t("Supply your own factors. These estimates are not certified emissions or collected revenue.","أدخل معاملاتك. التقديرات ليست شهادة انبعاثات أو إيرادات محصلة.")}</small>
    </>}
    <div className="fields">
      <label>{t("kg CO₂e per kg donated or sold","كغ مكافئ الكربون لكل كغ مباع أو متبرع به")}<input type="number" min="0" max="1000000" step="any" value={carbon} onChange={e=>setCarbon(e.target.value)}/></label>
      <label>{t("Sale price per kg","السعر لكل كغ")} · {w.settings.currency}<input type="number" min="0" max="1000000" step="any" value={value} onChange={e=>setValue(e.target.value)}/></label>
    </div>
    {!valid?<p role="alert">{t("Use a factor from 0 to 1,000,000.","أدخل قيمة بين صفر ومليون.")}</p>:m&&<div aria-live="polite">
      {carbon!==""&&data.carbon!=null&&<p>{kg(m.food)}{unit} × {carbon} = {data.carbon.toFixed(2)} kg CO₂e</p>}
      {value!==""&&data.value!=null&&<p>{kg(m.sold)}{unit} × {value} = {data.value.toFixed(2)} {data.currency}</p>}
    </div>}
  </section>
}
