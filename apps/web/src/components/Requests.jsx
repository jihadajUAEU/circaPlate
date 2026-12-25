"use client";
import Link from "next/link";
import {useState} from "react";
import {ChevronRight, MessageSquare} from "lucide-react";
import {Button} from "./ui/button";
import {FoodThumbnail} from "./FoodThumbnail";
import {CheckInput,labels,Declaration} from "./KitchenChecks";
import {kg} from "./workspaceApi";

const byIssue={missing_temp:"temp",danger_zone:"temp",missing_hours:"hours",packaging:"packaging",
  expired:"expired",expiry_unknown:"expired",allergens:"allergens",unchecked:"checked"};
const options=["temp","hours","packaging","expired","allergens","checked"];

function RequestForm({b,index,ctx:{t,act}}) {
  const item=b.lots[index];
  const initial=b.lot_issues[index].map(issue=>byIssue[issue.code]).filter(Boolean);
  const [fields,setFields]=useState([...new Set([...initial,"checked"])]);
  const [note,setNote]=useState("");
  const [separate,setSeparate]=useState(false);
  const message=t("Please verify the selected checks for ","يرجى تأكيد الفحوصات المحددة لصنف ")+item.name;
  return <form className="question-panel" onSubmit={async e=>{
    e.preventDefault();
    await act("request_checks",{index,fields,note:note.trim()||message,separate});
  }}>
    <h2>{t("Request kitchen checks","طلب فحوصات المطبخ")}</h2>
    <p>{item.name} · {kg(item.grams)} {t("kg","كغ")}</p>
    {options.map(field=><label className="tick" key={field}>
      <input type="checkbox" checked={fields.includes(field)} onChange={e=>setFields(e.target.checked?
        [...fields,field]:fields.filter(f=>f!==field))}/>{t(...labels[field])}
    </label>)}
    <label>{t("Message to chef","رسالة للطاهي")}
      <textarea maxLength={500} rows={2} placeholder={message} value={note} onChange={e=>setNote(e.target.value)}/>
    </label>
    {b.lots.length>1 && <label className="tick"><input type="checkbox" checked={separate}
      onChange={e=>setSeparate(e.target.checked)}/>{t("Review the other items separately","مراجعة باقي الأصناف بشكل منفصل")}</label>}
    <small>{separate?t("This item moves to a linked rescue on hold with no transport budget. The original keeps its budget.",
      "ينتقل هذا الصنف إلى طلب مرتبط ومعلّق دون ميزانية نقل. تبقى الميزانية للطلب الأصلي."):
      t("The entire rescue will wait for the chef.","سيبقى الطلب بأكمله معلقاً حتى يرد الطاهي.")}</small>
    <Button type="submit" variant="primary" disabled={!fields.length}>{t("Send request to chef","إرسال الطلب للطاهي")}</Button>
  </form>;
}

export function SafetyReview({b,ctx}) {
  const {t}=ctx;
  const [index,choose]=useState(Math.max(0,b.eligible.indexOf(false)));
  return <section className="question-grid">
    <div><div className="bar"><h2>{t("Safety review","مراجعة السلامة")}</h2>
      <a href="#decisions">{t("Go to decisions","انتقل للقرارات")}</a></div>
      {b.lots.map((lot,i)=><Button type="button" className="question-row" data-held={!b.eligible[i]} key={i}
        aria-pressed={i===index} onClick={()=>choose(i)}>
        <FoodThumbnail batch={{...b,photo_url:b.lots.length===1?b.photo_url:null,lots:[lot]}}/>
        <span><b>{lot.name} · {kg(lot.grams)} {t("kg","كغ")}</b>
        <small>{b.eligible[i]?t("Checks complete","اكتملت الفحوصات"):t("On hold","معلق")+" · "+b.lot_issues[i].map(x=>labels[byIssue[x.code]]?t(...labels[byIssue[x.code]]):x.code).join(", ")}</small></span>
        <ChevronRight size={16}/>
      </Button>)}
    </div>
    <RequestForm key={index} index={index} b={b} ctx={ctx}/>
  </section>;
}

export function AnswerRequest({b,ctx:{t,act,ai}}) {
  const req=b.kitchen_request;
  const item=b.lots[req.index];
  const [values,setValues]=useState({...item,allergen_status:"",temp:"",hours:"",packaging:"unknown",expired:null,checked:false});
  const [later,setLater]=useState(false);
  function change(v) { setValues(prev=>({...prev,checked:false,...v,...(v.allergens?{allergen_status:""}:{})})); setLater(false); }
  const fields=options.filter(k=>req.fields.includes(k));
  return <form className="question-panel" onSubmit={async e=>{
    e.preventDefault();
    const answers=Object.fromEntries(fields.map(k=>[k,values[k]]));
    await act("answer_checks",{batch:b.id,question:req.id,answers});
  }}>
    <h2>{item.name} <span className="pill warn">{t("On hold","معلّق")}</span></h2>
    <small>{b.id} · {b.site} · {kg(item.grams)} {t("kg","كغ")}</small>
    <p className="request-message"><MessageSquare size={16}/> {req.message}</p>
    {fields.includes("allergens")&&<Declaration lot={values} change={change} t={t} allowUnknown={false}/>}
    {fields.map(field=><CheckInput key={field} ai={ai} field={field} lot={values} change={change} t={t}/>)}
    <small>{t("Recorded details","البيانات المسجلة")} · {item.temp==null?"—":item.temp+" °C"} · {item.hours??"—"} h · {item.packaging} · {item.expired==null?t("Use-by unknown","الصلاحية غير مؤكدة"):item.expired?t("Expired","منتهي"):t("In date","صالح")} · {item.allergens.join(", ")||t("No allergens listed","لا توجد مسببات مسجلة")}</small>
    <Button type="submit" variant="primary" disabled={fields.includes("allergens")&&!values.allergen_status||fields.includes("checked") && !values.checked}>{t("Send answers for review","إرسال الإجابات للمراجعة")}</Button>
    <Button type="button" onClick={()=>setLater(true)}>{t("I can’t confirm yet","لا يمكنني التأكيد الآن")}</Button>
    {later && <p role="status">{t("Still on hold. Return here when you have the information.","لا يزال معلّقاً. عد عند توفر المعلومات.")}</p>}
  </form>;
}

export function Requests({ctx}) {
  const {w,t}=ctx;
  const [resolved,showResolved]=useState(false);
  const [selected,choose]=useState(null);
  const open=w.batches.filter(b=>b.status==="correction" && b.kitchen_request);
  const history=w.batches.flatMap(b=>(b.answered_checks||[]).map(req=>({b,req})));
  const current=open.find(b=>b.id===selected)||open[0];
  if (!open.length && !history.length) return null;
  return <section id="questions">
    <div className="bar"><h2>{t("Needs your input","بانتظار ردك")}</h2>
      <div className="mode-switch">
        <Button aria-pressed={!resolved} onClick={()=>showResolved(false)}>{t("Open","مفتوح")} · {open.length}</Button>
        <Button aria-pressed={resolved} onClick={()=>showResolved(true)}>{t("Resolved","تم الرد")}</Button>
      </div>
    </div>
    {resolved ? history.length ? history.map(({b,req})=><Link key={req.id} className="question-row" href={"/rescues/"+b.id}>
      {req.dish} · {b.id} · {req.by} <ChevronRight size={16}/></Link>):<p>{t("No replies yet.","لا ردود بعد.")}</p> :
      current ? <div className="question-grid">
        <div>{open.map(b=>{
          const req=b.kitchen_request, lot=b.lots[req.index];
          return <Button type="button" key={b.id} className="question-row" aria-pressed={current.id===b.id} onClick={()=>choose(b.id)}>
            <FoodThumbnail batch={{...b,photo_url:b.lots.length===1?b.photo_url:null,lots:[lot]}}/><span><b>{lot.name} · {kg(lot.grams)} {t("kg","كغ")}</b>
              <small>{b.site} · {req.fields.map(k=>t(...labels[k])).join(", ")}</small></span><ChevronRight size={16}/>
          </Button>;
        })}</div>
        <AnswerRequest b={current} ctx={ctx} key={current.kitchen_request.id}/>
      </div>:<p role="status">{t("All requests answered.","تم الرد على جميع الطلبات.")}</p>}
  </section>;
}
