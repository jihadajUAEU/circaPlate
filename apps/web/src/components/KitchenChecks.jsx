"use client";
import {useEffect, useRef, useState} from "react";
import {ArrowRight, CheckCircle2} from "lucide-react";
import {VoiceReading} from "./VoiceReading";
import {Button} from "./ui/button";
import {kg} from "./workspaceApi";
import {foodLabel} from "./foodLabels";

export const labels = {
  name:["Food / Dish","الطعام"], grams:["Measured weight (kg)","الوزن المقاس (كغ)"],
  temp:["Measured temperature (°C)","الحرارة المقاسة (°م)"], hours:["Holding time (hours)","مدة الحفظ بالساعات"],
  packaging:["Packaging","التغليف"], expired:["Use-by check","الصلاحية"],
  allergens:["Allergens","مسببات الحساسية"], checked:["Kitchen verification","تحقق المطبخ"]
};
const limits = {grams:[0.001,10000],temp:[-80,150],hours:[0,10000]};
const choices = {
  packaging:[["sealed","Sealed","محكم"],["covered","Covered","مغطى"],["open","Open","مفتوح"]],
  expired:[[false,"In date","صالح"],[true,"Expired","منتهي"]]
};
const missing = v => v==null || v==="" || v==="unknown";

export function CheckInput({field,lot,change,t,categories,ai}) {
  const value = lot[field];
  const title = t(...labels[field]);
  if (field==="name") return <>
    <label>{title}<input required maxLength={100} value={value} onChange={e=>change({name:e.target.value})}/></label>
    <label>{t("Category","الفئة")}<select value={lot.category} onChange={e=>change({category:e.target.value})}>
      {categories.map(([v,en,ar])=><option key={v} value={v}>{t(en,ar)}</option>)}
    </select></label>
  </>;
  if (limits[field]) return <><label>{title}
    <input type="number" required min={limits[field][0]} max={limits[field][1]} step={field==="grams"?0.001:"any"}
      value={missing(value)?"":field==="grams"?value/1000:value}
      onChange={e=>change({[field]:e.target.value===""?"":field==="grams"?Math.round(e.target.valueAsNumber*1000):e.target.valueAsNumber})}/>
  </label>{ai && <VoiceReading t={t} apply={v=>change({[field]:field==="grams"?Math.round(v*1000):v})}/>}</>;
  if (choices[field]) return <fieldset className="check-options"><legend>{title}</legend>
    {choices[field].map(([v,en,ar])=><label key={String(v)} className="tick">
      <input type="radio" required name={field} checked={value===v} onChange={()=>change({[field]:v})}/>{t(en,ar)}
    </label>)}
  </fieldset>;
  if (field==="allergens") return <label>{title}
    <input key={lot.name} defaultValue={lot.allergens.join(", ")} placeholder={t("Milk, nuts…","حليب، مكسرات…")}
      onChange={e=>change({allergens:e.target.value.split(/[,،]/).map(a=>a.trim().toLowerCase()).filter(Boolean)})}/>
    <small>{t("Separate with commas. Confirm below or choose unknown.","افصل بفاصلة ثم أكّد أدناه أو اختر غير معروف.")}</small>
  </label>;
  return <label className="tick"><input type="checkbox" checked={lot.checked} onChange={e=>change({checked:e.target.checked})}/>
    {t("I verified the measurements, packaging, use-by status and allergens.","تحققت من القياسات والتغليف والصلاحية ومسببات الحساسية.")}</label>;
}

export function displayValue(field,lot,t) {
  const v=lot[field];
  if (field==="checked") return v?t("Verified","تم التحقق"):t("Pending","معلق");
  if (missing(v)) return t("Missing","مفقود");
  if (field==="grams") return kg(v)+" "+t("kg","كغ");
  if (field==="temp") return v+" °C";
  if (field==="allergens") return v.map(a=>foodLabel(a,t,a)).join(", ") || (lot.allergen_status==="none"?t("None confirmed","لا توجد مسببات مؤكدة"):t("Unknown","غير معروف"));
  const choice=choices[field]?.find(([key])=>key===v);
  return choice?t(choice[1],choice[2]):v;
}

export function Declaration({lot,change,t,allowUnknown=true}) {
  return <label>{t("Allergen declaration","إقرار مسببات الحساسية")}
    <select value={lot.allergen_status||""} onChange={e=>change({allergen_status:e.target.value,checked:false})}>
      <option value="">{t("Choose one","اختر إجابة")}</option>
      {lot.allergens.length?<option value="listed">{t("I confirm the listed allergens","أؤكد المسببات المذكورة")}</option>:
        <option value="none">{t("None confirmed","تأكدت من عدم وجود مسببات")}</option>}
      {allowUnknown && <option value="unknown">{t("Unknown · hold for review","غير معروف · تعليق للمراجعة")}</option>}
    </select>
  </label>
}

export function AnswerSummary({item,t,categories}){
  const category=categories.find(([v])=>v===item.category);
  return <dl className="answers">{[
    [t("Category","الفئة"),category?t(category[1],category[2]):item.category],
    ...Object.keys(labels).slice(1).map(k=>[t(...labels[k]),displayValue(k,item,t)]),
    ...[["halal","Halal","حلال"],["vegetarian","Vegetarian","نباتي"],["resale","Resale authorized","البيع مصرح"]].map(([k,en,ar])=>[t(en,ar),item[k]?t("Yes","نعم"):t("Not confirmed","غير مؤكد")])
  ].map(([k,v])=><div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
}

export function GuidedChecks({d,t,edit,ai,categories,issues,previewUrl,onReady,remove,onExit}) {
  const [current,select]=useState(null);
  const [trail,remember]=useState([]);
  const [saved,setSaved]=useState(false);
  const all=d.lots.flatMap((lot,i)=>Object.keys(labels).map(field=>({
    i,field,id:i+"-"+field,lot,
    needed:field==="name"?!lot.name.trim():field==="grams"?!(lot.grams>0)||lot._aiWeight:
      field==="checked"?(!lot.checked || !lot.allergen_status || lot._sampleReview):field==="allergens"?false:missing(lot[field])
  })));
  const pending=all.filter(q=>q.needed && !q.lot._held?.includes(q.field));
  const active=all.find(q=>q.id===current) || pending[0];
  useEffect(()=>{onReady(!active);},[!!active,onReady]);
  const {i=0,field,lot=d.lots[0]}=active||{};
  const stepRef=useRef(null);
  const previous=useRef(active?.id);
  useEffect(()=>{
    if(previous.current!==active?.id){
      previous.current=active?.id;
      stepRef.current?.focus({preventScroll:true});
      stepRef.current?.closest(".guided")?.scrollIntoView({block:"start"});
    }
  },[active?.id]);
  const dish=lot.name || t("this item","هذا الصنف");
  const questions={
    name:t("What food are you rescuing?","ما الطعام الذي تريد إنقاذه؟"),
    grams:t("How much does "+dish+" weigh?","ما وزن "+dish+"؟"),
    temp:t("What is the measured temperature of "+dish+"?","ما درجة الحرارة المقاسة لصنف "+dish+"؟"),
    hours:t("How long has this food been held?","كم مضى على حفظ الطعام؟"),
    packaging:t("How is this food packaged?","كيف تم تغليف الطعام؟"),
    expired:t("Is this item still in date?","هل الصنف ضمن تاريخ الصلاحية؟"),
    allergens:t("Which allergens are present?","ما مسببات الحساسية الموجودة؟"),
    checked:t("Can you verify these details?","هل يمكنك تأكيد هذه التفاصيل؟")
  };
  function change(values) {
    select(active.id);
    setSaved(false);
    edit(i,{...values,_held:lot._held?.filter(k=>k!==field)});
  }
  function next(defer=false) {
    if (defer) {

      const unanswered={temp:"",hours:"",packaging:"unknown",expired:null,checked:false};
      edit(i,{[field]:unanswered[field],checked:false,_held:[...(lot._held||[]),field],
        ...(field==="checked"?{allergen_status:lot.allergen_status||"unknown",_sampleReview:false}:{})});
    }
    if(!defer && lot._held?.includes(field))edit(i,{_held:lot._held.filter(k=>k!==field)});
    if (field==="grams" && !defer) edit(i,{_aiWeight:false});
    if(field==="checked"&&!defer)edit(i,{_sampleReview:false});
    remember(prev=>[...prev,active.id]);
    const others=pending.filter(q=>q.id!==active.id);
    select((others.find(q=>q.i===i)||others[0])?.id || null);
    setSaved(false);
  }
  const required=["name","grams","allergens"].includes(field);
  const steps=Object.keys(labels).filter(k=>k!=="allergens");
  const step=steps.indexOf(field)+1;
  const value=lot[field];
  const reason=!active?"":field==="name"&&!value.trim()?t("Enter a dish name.","أدخل اسم الصنف."):
    field==="grams"&&(!(value>0)||value>10000000)?t("Enter a weight above 0 kg and up to 10,000 kg.","أدخل وزناً أكبر من صفر وحتى ١٠٠٠٠ كغ."):
    field==="checked"&&!lot.allergen_status?t("Confirm the allergen declaration.","أكّد إقرار مسببات الحساسية."):
    field==="checked"&&lot.allergen_status==="unknown"?t("Hold this item for review.","علّق هذا الصنف للمراجعة."):
    field==="checked"&&!lot.checked?t("Verify the details or hold for review.","تحقق من التفاصيل أو علّق للمراجعة."):
    missing(value)?t("Enter or select an answer, or hold for review.","أدخل إجابة أو علّق للمراجعة."):
    limits[field]&&(value<limits[field][0]||value>limits[field][1])?t("Outside the input range.","خارج النطاق المسموح."):"";
  function back(){
    if(!trail.length){if(active&&step>1)select(i+"-"+steps[step-2]);else if(!active)select((d.lots.length-1)+"-checked");else onExit();return}
    select(trail.at(-1));remember(trail.slice(0,-1));
  }
  const title=active?questions[field]:t("Review before submitting","مراجعة قبل الإرسال");
  return <section className="guided">
    <div className="bar">
      <Button type="button" onClick={back}>{t("Back","رجوع")}</Button>
      <small>{active?t("Item","الصنف")+" "+(i+1)+" / "+d.lots.length:t("Review all items","مراجعة جميع الأصناف")}</small>
    </div>
    {d.lots.length>1 && <div className="actions item-tabs">{d.lots.map((item,j)=><Button key={j} type="button" aria-pressed={!!active&&i===j} onClick={()=>select(pending.find(q=>q.i===j)?.id||j+"-checked")}>{j+1} · {item.name||t("Item","صنف")}</Button>)}</div>}
    <progress max={7} value={active?step:7}/>
    <div className="guided-body">
      {active && <details className="check-history"><summary>{t("Review answers","مراجعة الإجابات")}</summary><div className="check-summary">
        {previewUrl && !d.photo_url && <small>{t("Local preview only until analyzed","معاينة محلية حتى التحليل")}</small>}
        <Button type="button" onClick={()=>select(i+"-name")}>{lot.name || t("New lot","صنف جديد")} · {t("Edit","تعديل")}</Button>
        {all.filter(q=>q.i===i && q.field!=="name"&&q.field!=="allergens").map(q=>
          <Button key={q.id} type="button" aria-pressed={q.field===field} onClick={()=>select(q.id)}>
            {t(...labels[q.field])}<strong>{displayValue(q.field,lot,t)}</strong>
          </Button>)}
      </div></details>}
      <div className="check-step" key={active?.id||"review"} onKeyDown={event=>{
        if (event.key==="Enter" && event.target.tagName==="INPUT") {
          event.preventDefault();
          event.currentTarget.querySelector("[data-continue]")?.click();
        }
      }}>
        <small aria-live="polite">{active?t("Step "+step+" of 7","الخطوة "+step+" من ٧")+" · "+t(...labels[field]):t("Summary","ملخص")}</small>
        {active && d.sample && i===0 && lot._sampleReview && <><img className="sample-dish" src="/demo-rice.jpg" alt={t("Sample rice","أرز تجريبي")}/><b>{lot.name} · {kg(lot.grams)} {t("kg","كغ")}</b><AnswerSummary item={lot} t={t} categories={categories}/></>}
        <h2 tabIndex={-1} ref={stepRef} aria-live="polite">{title}</h2>
        {field==="temp" && <p>{t("Use a thermometer reading for this batch.","استخدم قراءة ميزان الحرارة لهذه الدفعة.")}</p>}
        {field==="hours" && <p>{t("Time since preparation or removal from controlled storage, in hours.","عدد الساعات منذ التحضير أو إخراج الطعام من التخزين المتحكم به.")}</p>}
        {field==="temp" && <p>{t("For prepared meals, dairy, meat and seafood the app flags readings above 5°C and below 60°C.","ينبّه التطبيق عند تجاوز ٥° وأقل من ٦٠° للوجبات الجاهزة والألبان واللحوم والمأكولات البحرية.")}</p>}
        {field==="temp" && value!=="" && issues(lot,t).some(x=>!issues({...lot,temp:4},t).includes(x)) && <p role="alert">{t("This reading blocks automatic release.","هذه القراءة تمنع الإرسال التلقائي.")}</p>}
        {active && <>
          {field!=="checked" && <CheckInput {...{field,lot,change,t,categories,ai}}/>}
          {field==="checked" && <>
            <CheckInput field="allergens" {...{lot,change,t}}/>
            <Declaration {...{lot,change,t}}/>
            <small>{t("Some partners require confirmed Halal food. Only authorize resale with kitchen permission.","بعض الشركاء يشترطون طعاماً حلالاً مؤكداً. البيع يتطلب إذن المطبخ.")}</small>
            {["halal","vegetarian","resale"].map((k,j)=><label key={k} className="tick"><input type="checkbox" checked={lot[k]}
              onChange={e=>change({[k]:e.target.checked})}/>{t(["Halal","Vegetarian","Resale authorized"][j],["حلال","نباتي","البيع مصرح"][j])}</label>)}
            <CheckInput field="checked" {...{lot,change,t}}/>
          </>}
          {reason && <small role="status">{reason}</small>}
          {!required && <Button type="button" onClick={()=>next(true)}>{t("I can’t confirm yet · Hold for review","لا يمكنني التأكيد الآن · تعليق للمراجعة")}</Button>}
          <div className="actions">
            <Button type="button" disabled={!d.lots.some(l=>l.name.trim()||l.grams)} onClick={()=>setSaved(true)}>{t("Save draft","حفظ المسودة")}</Button>
            <Button type="button" variant="primary" data-continue disabled={!!reason}
              onClick={e=>{if(e.currentTarget.closest(".check-step").querySelector(":invalid")?.reportValidity()!==false) next();}}>
              {t("Continue","متابعة")}<ArrowRight size={16}/>
            </Button>
          </div>
          {d.lots.length>1 && <Button type="button" onClick={()=>remove(i)}>{t("Remove item","إزالة الصنف")}</Button>}
          {saved && <small role="status">{t("Saved in this tab","حُفظت في علامة التبويب")}</small>}
        </>}
        {!active && d.lots.map((item,j)=><div key={j} className="check-result">
          <b>{item.name} · {kg(item.grams)} {t("kg","كغ")}</b>
          {issues(item,t).length?<p role="status">{issues(item,t).join(" · ")}</p>:<small><CheckCircle2 size={15}/> {t("Checks complete","اكتملت الفحوصات")}</small>}
          <AnswerSummary item={item} t={t} categories={categories}/>
          {d.lots.length>1 && <Button type="button" onClick={()=>remove(j)}>{t("Remove item","إزالة الصنف")}</Button>}
          <Button type="button" onClick={()=>select(j+"-name")}>{t("Edit item","تعديل الصنف")}</Button>
        </div>)}
      </div>
    </div>
  </section>;
}
