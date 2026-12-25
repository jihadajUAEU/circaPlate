"use client";
import {useEffect, useState} from "react";
import {ArrowRight, CheckCircle2, Sparkles} from "lucide-react";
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
    <small>{t("Separate with commas. Leave empty only if none were identified.","افصل بفاصلة واتركه فارغاً فقط عند عدم وجود مسببات.")}</small>
  </label>;
  return <label className="tick"><input type="checkbox" checked={lot.checked} onChange={e=>change({checked:e.target.checked})}/>
    {t("I verified the measurements, packaging, use-by status and allergens.","تحققت من القياسات والتغليف والصلاحية ومسببات الحساسية.")}</label>;
}

function displayValue(field,lot,t) {
  const v=lot[field];
  if (field==="checked") return v?t("Verified","تم التحقق"):t("Pending","معلق");
  if (missing(v)) return t("Missing","مفقود");
  if (field==="grams") return kg(v)+" "+t("kg","كغ");
  if (field==="temp") return v+" °C";
  if (field==="allergens") return v.map(a=>foodLabel(a,t,a)).join(", ") || "—";
  const choice=choices[field]?.find(([key])=>key===v);
  return choice?t(choice[1],choice[2]):v;
}

export function GuidedChecks({d,t,edit,ai,categories,issues,previewUrl,onReady}) {
  const [current,select]=useState(null);
  const [deferred,skip]=useState([]);
  const [saved,setSaved]=useState(false);
  const all=d.lots.flatMap((lot,i)=>Object.keys(labels).map(field=>({
    i,field,id:i+"-"+field,lot,
    needed:field==="name"?!lot.name.trim():field==="grams"?!(lot.grams>0)||lot._aiWeight:
      field==="checked"?!lot.checked:field==="allergens"?false:missing(lot[field])
  })));
  const pending=all.filter(q=>q.needed && !deferred.includes(q.id));
  const active=all.find(q=>q.id===current) || pending[0];
  useEffect(()=>{onReady(!active);},[!!active,onReady]);
  const {i=0,field,lot=d.lots[0]}=active||{};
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
    edit(i,values);
  }
  function next(defer=false) {
    if (defer) {
      skip(prev=>[...prev,active.id]);
      const unanswered={temp:"",hours:"",packaging:"unknown",expired:null,checked:false};
      edit(i,{[field]:unanswered[field],checked:false});
    }
    if (field==="grams" && !defer) edit(i,{_aiWeight:false});
    select(pending.find(q=>q.id!==active.id)?.id || null);
    setSaved(false);
  }
  const required=["name","grams","allergens"].includes(field);
  const total=all.filter(q=>q.field!=="allergens").length;
  const remaining=pending.length+(active && !pending.includes(active)?1:0);
  const complete=total-remaining;
  const title=active?questions[field]:t("Review before submitting","مراجعة قبل الإرسال");
  return <section className="guided">
    <div className="bar"><h2><Sparkles size={19}/> {t("Kitchen checks","فحوصات المطبخ")}</h2>
      <small>{t("Lot","صنف")} {i+1} / {d.lots.length}</small></div>
    <progress max={total} value={Math.max(0,complete)}/>
    <div className="guided-body">
      <details className="check-history" open={!active}><summary>{t("Review answers","مراجعة الإجابات")}</summary><div className="check-summary">
        {previewUrl && !d.photo_url && <small>{t("Local preview only until analyzed","معاينة محلية حتى التحليل")}</small>}
        <Button type="button" onClick={()=>select(i+"-name")}>{lot.name || t("New lot","صنف جديد")} · {t("Edit","تعديل")}</Button>
        {all.filter(q=>q.i===i && q.field!=="name").map(q=>
          <Button key={q.id} type="button" aria-pressed={q.field===field} onClick={()=>select(q.id)}>
            {t(...labels[q.field])}<strong>{displayValue(q.field,lot,t)}</strong>
          </Button>)}
      </div></details>
      <div className="check-step" key={active?.id||"review"} onKeyDown={event=>{
        if (event.key==="Enter" && event.target.tagName==="INPUT") {
          event.preventDefault();
          event.currentTarget.querySelector("[data-continue]")?.click();
        }
      }}>
        <small aria-live="polite">{active?t(remaining+" checks left",remaining+" متبقية"):t("Summary","ملخص")}</small>
        <h2 aria-live="polite">{title}</h2>
        {field==="temp" && <p>{t("Use a thermometer reading for this batch.","استخدم قراءة ميزان الحرارة لهذه الدفعة.")}</p>}
        {active && <>
          {field!=="checked" && <CheckInput {...{field,lot,change,t,categories,ai}}/>}
          {field==="checked" && <>
            <CheckInput field="allergens" {...{lot,change,t}}/>
            {["halal","vegetarian","resale"].map((k,j)=><label key={k} className="tick"><input type="checkbox" checked={lot[k]}
              onChange={e=>change({[k]:e.target.checked})}/>{t(["Halal","Vegetarian","Resale authorized"][j],["حلال","نباتي","البيع مصرح"][j])}</label>)}
            <CheckInput field="checked" {...{lot,change,t}}/>
          </>}
          {!required && <Button type="button" onClick={()=>next(true)}>{t("I can’t confirm yet · Hold for review","لا يمكنني التأكيد الآن · تعليق للمراجعة")}</Button>}
          <div className="actions">
            <Button type="button" onClick={()=>setSaved(true)}>{t("Save draft","حفظ المسودة")}</Button>
            <Button type="button" variant="primary" data-continue disabled={field==="checked"?!lot.checked:field==="name"?!lot.name.trim():field==="grams"?!lot.grams:missing(lot[field])}
              onClick={e=>{if(e.currentTarget.closest(".check-step").querySelector(":invalid")?.reportValidity()!==false) next();}}>
              {t("Continue","متابعة")}<ArrowRight size={16}/>
            </Button>
          </div>
          {saved && <small role="status">{t("Saved in this tab","حُفظت في علامة التبويب")}</small>}
        </>}
        {!active && d.lots.map((item,j)=><div key={j} className="check-result">
          <b>{item.name} · {kg(item.grams)} {t("kg","كغ")}</b>
          {issues(item,t).length?<p role="status">{issues(item,t).join(" · ")}</p>:<small><CheckCircle2 size={15}/> {t("Checks complete","اكتملت الفحوصات")}</small>}
          <Button type="button" onClick={()=>select(j+"-name")}>{t("Edit item","تعديل الصنف")}</Button>
        </div>)}
      </div>
    </div>
  </section>;
}
