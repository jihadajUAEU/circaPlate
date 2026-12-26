"use client";
import {draftKey} from "./IntakeStatus";
import {Practice} from "./Practice";
import {GuidedChecks,Declaration} from "./KitchenChecks";
import {Measurement} from "./Measurement";
import {Button} from "./ui/button";
import {useState, useRef, useEffect} from "react";
import {
  Plus, Mic, Trash2, Camera, Upload, Sparkles, ShieldAlert,
  CheckCircle2, FileJson, ChevronDown, Clock, Thermometer
} from "lucide-react";
import {foodLabel} from "./foodLabels";
import {api, kg, money} from "./workspaceApi";
import {Modal} from "./Modal";

const COMMON_ALLERGENS = ["milk", "gluten", "nuts", "eggs", "soy", "fish", "shellfish", "sesame"];
const CATEGORIES = [
  ["prepared_meals", "Prepared meals", "وجبات جاهزة"],
  ["protein_meat", "Meat & poultry", "لحوم ودواجن"],
  ["seafood", "Seafood", "بحريات"],
  ["dairy", "Dairy", "ألبان"],
  ["produce", "Produce", "خضار وفواكه"],
  ["bakery", "Bakery", "مخبوزات"],
  ["beverages", "Beverages", "مشروبات"],
];
const WINDOW_PRESETS = [30, 45, 60, 120, 240];

const HIGH_RISK_CATS = new Set(["prepared_meals", "protein_meat", "seafood", "dairy"]);

function previewSafetyIssues(l, t = en => en) {
  const issues = [];
  const temp = l.temp === "" || l.temp == null ? null : Number(l.temp);
  const hours = l.hours === "" || l.hours == null ? null : Number(l.hours);
  if (temp === null) issues.push(foodLabel("missing_temp", t, "Enter measured °C"));
  if (hours === null) issues.push(foodLabel("missing_hours", t, "Enter hours held"));
  if (HIGH_RISK_CATS.has(l.category) && temp !== null && temp > 5 && temp < 60) {
    issues.push(foodLabel("danger_zone", t, `${temp} °C is in the 5–60 °C danger zone for ${l.category.replace("_", " ")}`));
  }
  if (!["sealed", "covered"].includes(l.packaging)) {
    issues.push(foodLabel("packaging", t, `Packaging is ${l.packaging} — switch to Covered or Sealed to donate`));
  }
  if (l.expired === true) issues.push(foodLabel("expired", t, "Marked expired — processing or exclude only"));
  else if (l.expired === null) issues.push(foodLabel("expiry_unknown", t, "Confirm use-by status is In date"));
  if(l.allergen_status==="unknown")issues.push(t("Allergens unknown","مسببات الحساسية غير معروفة"));
  if (!l.checked) issues.push(foodLabel("unchecked", t, "Confirm the verification above"));
  return issues;
}

const makeLot = (kitchen) => ({
  name: "",
  grams: "",
  category: "prepared_meals",
  hours: "",
  temp: "",
  expired: null,
  packaging: "unknown",
  allergens: [],
  checked: false,
  allergen_status:"",
  halal:false,
  vegetarian: false,
  resale: false,
  _aiWeight: false,
});

const makeSample = (kitchen) => ({
  sample:true, training:true,
  site: kitchen?.name || "Creekside banquet kitchen",
  lat: kitchen?.lat ?? 25.2425,
  lng: kitchen?.lng ?? 55.3412,
  minutes: 60,
  budget: 15000,
  photo_url: "",
  analysis_summary: "",
  lots: [
    {...makeLot(kitchen), _sampleReview:true, allergen_status:"none", _collapsed:true, resale:true, name: "Vegetable rice", grams: 38000, temp: 67, hours: 1, expired: false, packaging: "sealed", vegetarian: true, halal: true, checked: true},
    {...makeLot(kitchen), name: "Dairy sauce", grams: 4000, category: "dairy", hours: 3, temp: "", expired: null, packaging: "unknown", allergens: ["milk"], allergen_status:"listed", checked: false},
  ],
});

export default function Intake({ctx, correction}) {
  const {t, w, act, can, setError} = ctx;
  const kitchens = w.kitchens || [];
  const defaultKitchen = kitchens[0] || null;
  const cur = w.settings?.currency || "AED";

  const initialDraft = () => ({
    site: defaultKitchen?.name || "",
    lat: defaultKitchen?.lat ?? w.settings?.lat ?? 25.2425,
    lng: defaultKitchen?.lng ?? w.settings?.lng ?? 55.3412,
    minutes: defaultKitchen?.minutes ?? 45,
    budget: defaultKitchen?.budget ?? 6500,
    photo_url: "",
    analysis_summary: "",
    lots: [makeLot(defaultKitchen)],
  });

  const [guided,setGuided] = useState(true);
  const [reviewing,setReviewing] = useState(false);
  const [revision,revise] = useState(0);
  const [d, set] = useState(initialDraft);
  const [kitchenId, setKitchenId] = useState(defaultKitchen?.id || "custom");
  const [reviewOffer, setReviewOffer] = useState(null);
  const [removed, setRemoved] = useState([]);
  const returned = correction?.events?.findLast(e => e.action === "return");
  const [ready, setReady] = useState(false);
  const [note, setNote] = useState("");
  const [working, setWorking] = useState(false);
  const [recording, setRecording] = useState(false);
  const [sound, setSound] = useState(null);
  const [file, setFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState("");
  const [reapply,setReapply]=useState(false);
  const [analysis, setAnalysis] = useState(null);
  const [dragOver, setDragOver] = useState(false);
  const [posOpen, setPosOpen] = useState(false);
  const [posError,setPosError] = useState("");
  const [posText, setPosText] = useState("");
  const [customAllergen, setCustomAllergen] = useState({});
  const [autoRelease,setAutoRelease]=useState(false);
  const [started,start]=useState(!!correction || new URLSearchParams(location.search).has("liveAI"));
  const [capture,setCapture]=useState(false);
  const [replace,askReplace]=useState(false);
  const dirty=!!(note.trim()||file||sound||d.photo_url||d.lots.some(l=>l.name.trim()||l.grams||l.temp!==""||l.hours!==""));
  function loadSample(){
    clearPhoto();setSound(null);setNote("");setAutoRelease(false);
    setKitchenId(defaultKitchen?.id || "custom");set(makeSample(defaultKitchen));
    revise(n=>n+1);setReviewing(false);askReplace(false);start(true);setCapture(false);
  }
  function remove(i){
    if(d.lots.length<2 || !confirm(t("Remove this item?","إزالة هذا الصنف؟")))return;
    if(correction)setRemoved([...removed,d.lots[i]]);
    patch({lots:d.lots.filter((_,j)=>j!==i)});
  }

  const fileInput = useRef(null);
  const cameraInput = useRef(null);
  const rec = useRef(null);
  const key=draftKey(w,w.demo&&!correction&&new URLSearchParams(location.search).has("sample"))+(correction?.id||"");

  useEffect(() => {
    const saved = sessionStorage.getItem(key);
    const incoming = w.demo && !correction && sessionStorage.practice && sessionStorage.getItem("liveDraft:"+sessionStorage.practice);
    if (incoming && !saved) {
      const draft = JSON.parse(incoming);
      start(true);setAnalysis(draft);
      applyAnalysis(draft);
      setAutoRelease(false);
      setReady(true);
      sessionStorage.removeItem("liveDraft:"+sessionStorage.practice);
      return;
    }
    if (correction) {
      const {site, lat, lng, minutes, budget, lots, photo_url = "", analysis_summary = ""} = correction;
      const match = kitchens.find(k => k.name === site);
      setKitchenId(match ? match.id : "custom");
      set({
        site, lat, lng, minutes, budget, photo_url, analysis_summary,
        lots: lots.map(({left, decision, ...l}, i) => ({...l, allergen_status:l.allergen_status||(l.allergens.length?"listed":""), _originalIndex: i, temp: l.temp ?? "", hours: l.hours ?? "", _aiWeight: false})),
      });
      if (photo_url) setPreviewUrl(photo_url);
    } else if (!saved && w.demo && new URLSearchParams(location.search).has("sample")) {
      set(makeSample(defaultKitchen));
      start(true);
    } else if (saved) {
      try {
        const old = JSON.parse(saved);
        const savedKid = old?.kitchenId || (defaultKitchen?.id || "custom");
        setKitchenId(savedKid);
        if (old?.d) {
          const k = kitchens.find(x => x.id === savedKid) || defaultKitchen;
          const merged = {...old.d};
          if (savedKid !== "custom" && k) {
            merged.site = merged.site || k.name;
            if (merged.lat === "" || merged.lat == null) merged.lat = k.lat;
            if (merged.lng === "" || merged.lng == null) merged.lng = k.lng;
            if (merged.budget === "" || merged.budget == null) merged.budget = k.budget;
          }
          if(merged.sample && merged.photo_url==="/demo-rice.jpg")merged.photo_url="";
          set(merged);start(true);
          if(merged.photo_url) setPreviewUrl(merged.photo_url);
        }
        if (old?.note) setNote(old.note);
      } catch {}
    }
    setReady(true);
    return () => {
      rec.current?.stream.getTracks().forEach(x => x.stop());
    };
  }, []);

  useEffect(() => {
    if (ready && started && !correction && dirty) sessionStorage.setItem(key, JSON.stringify({d,note,kitchenId}));
    else if(ready && started && !correction)sessionStorage.removeItem(key);
  }, [ready,started,dirty,d,note,kitchenId]);

  useEffect(() => () => {
    if (previewUrl && previewUrl.startsWith("blob:")) URL.revokeObjectURL(previewUrl);
  }, [previewUrl]);

  function patch(values) {
    if (values.lots) { setAutoRelease(false); revise(n=>n+1); setReviewing(false); }
    set(prev => ({...prev, ...values}));
  }
  function edit(i, v) {
    const reset=Object.keys(v).some(k=>!["checked","_aiWeight","_held","_sampleReview"].includes(k));
    if(reset || v.checked===false)setAutoRelease(false);
    if(v.allergens)v={...v,allergen_status:""};
    if(reset&&!v._held)v={...v,_held:d.lots[i]._held?.filter(k=>k!=="checked"&&!(k in v))};
    set(prev=>({...prev,lots:prev.lots.map((l,j)=>i===j?{...l,...(reset?{checked:false}:{}),...v}:l)}));
  }

  function pickKitchen(nextId) {
    setKitchenId(nextId);
    if (nextId === "custom") return;
    const k = kitchens.find(x => x.id === nextId);
    if (k) {
      patch({sample:false, site: k.name, lat: k.lat, lng: k.lng, budget: k.budget, minutes: k.minutes});
    }
  }

  function handleFile(f) {
    if (!f) return;
    if (!f.type.startsWith("image/")) {
      setError(t("Please choose an image file (JPG, PNG, WEBP).","يرجى اختيار ملف صورة."));
      return;
    }
    setError("");
    if (previewUrl && previewUrl.startsWith("blob:")) URL.revokeObjectURL(previewUrl);
    patch({photo_url:"",analysis_summary:""});
    setFile(f);
    setPreviewUrl(URL.createObjectURL(f));
    setAnalysis(null);
  }

  function clearPhoto() {
    if (previewUrl && previewUrl.startsWith("blob:")) URL.revokeObjectURL(previewUrl);
    setFile(null);
    setPreviewUrl("");
    setAnalysis(null);
    patch({photo_url: "", analysis_summary: ""});
    if (fileInput.current) fileInput.current.value = "";
    if (cameraInput.current) cameraInput.current.value = "";
  }

  async function voice() {
    if (recording) { rec.current.stop(); return; }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({audio: true});
      const r = new MediaRecorder(stream);
      rec.current = r;
      const chunks = [];
      r.ondataavailable = e => chunks.push(e.data);
      r.onstop = () => {
        stream.getTracks().forEach(x => x.stop());
        setSound(new Blob(chunks, {type: r.mimeType}));
        setRecording(false);
      };
      r.start();
      setRecording(true);
      setTimeout(() => { if (r.state === "recording") r.stop(); }, 30000);
    } catch {
      setError(t("Microphone unavailable. Type a short note instead.","الميكروفون غير متاح."));
    }
  }

  function applyAnalysis(res) {
    const activeKitchen = kitchens.find(k => k.id === kitchenId) || defaultKitchen;
    const mapped = (res.trays || []).map(x => {
      const measuredKg = x.weight_kg;

      return {
        ...makeLot(activeKitchen),
        name: x.name || x.dish || "",
        category: x.category || "prepared_meals",
        grams: measuredKg ? Math.round(1000 * measuredKg) : "",
        temp: x.temp_c ?? x.hold_temp_c ?? "",
        hours: x.hours_held ?? "",
        packaging: x.packaging || "unknown",
        expired: x.expired ?? null,
        allergens: x.allergens || [],
        halal:false,
        vegetarian:false,
        _aiWeight: measuredKg == null,
      };
    });
    if (mapped.length) {
      patch({
        lots: mapped,
        photo_url: res.photo_url || d.photo_url || "",
        analysis_summary: res.scene_summary || "",
      });
    }
  }

  async function analyze() {
    if(d.lots.some(l=>l.name||l.grams)&&!confirm(t("Replace these items with a new draft?","استبدال الأصناف بمسودة جديدة؟")))return;
    if (!file && !sound && !note.trim()) {
      setError(t("Add a photo, record a voice note, or type a quick description first.","أضف صورة أو صوتاً أو وصفاً أولاً."));
      return;
    }
    setWorking(true);
    setError("");
    try {
      const f = new FormData();
      f.append("note", note);
      f.append("site", d.site || "");
      if (file) f.append("photo", file);
      if (sound) f.append("audio", sound, "voice.webm");
      const res = await api("extract", {method: "POST", body: f});
      setAnalysis(res);
      applyAnalysis(res);
      setSound(null);
    } catch (e) {
      setError(e.message);
    } finally {
      setWorking(false);
    }
  }

  function importPos(e) {
    e.preventDefault();
    try {
      const rows = JSON.parse(posText).near_expiry_items;
      if (!Array.isArray(rows) || !rows.length || rows.length>30 || rows.some(x =>
          typeof x?.dish !== "string" || !x.dish.trim() || x.dish.length>100 ||
          !Number.isFinite(x.weight_kg) || x.weight_kg<0.001 || x.weight_kg>10000 ||
          (x.allergens!=null && (!Array.isArray(x.allergens) || x.allergens.some(a=>typeof a!=="string"))) ||
          [x.hold_temp_c,x.temp_c,x.hours_held].some(v=>v!=null && !Number.isFinite(v)))) {
        throw Error("Expected near_expiry_items array with dish and weight_kg");
      }
      const activeKitchen = kitchens.find(k => k.id === kitchenId) || defaultKitchen;
      patch({
        lots: rows.map(x => ({
          ...makeLot(activeKitchen),
          name: x.dish,
          grams: Math.round(1000 * x.weight_kg),
          temp: x.hold_temp_c ?? x.temp_c ?? "",
          hours: x.hours_held ?? "",
          allergens: x.allergens || [],
        })),
      });
      clearPhoto();
      start(true);setPosOpen(false);
      setPosText(""); setPosError("");
      setError("");
    } catch (err) {
      setPosError(!posText.trim()?t("Paste your POS data or load the sample.","ألصق بيانات البيع أو استخدم المثال"):
        t("Check the JSON. Include 1–30 items with a dish name and positive numeric weight_kg. See sample below.","تحقق من البيانات وأدخل الاسم والوزن لكل صنف وفق المثال."));
    }
  }

  function toggleAllergen(i, allergen) {
    const curList = d.lots[i].allergens || [];
    const next = curList.includes(allergen) ? curList.filter(a => a !== allergen) : [...curList, allergen];
    edit(i, {allergens: next, checked: false});
  }

  function addCustomAllergen(i) {
    const raw = (customAllergen[i] || "").trim().toLowerCase();
    if (!raw) return;
    const curList = d.lots[i].allergens || [];
    if (!curList.includes(raw)) edit(i, {allergens: [...curList, raw], checked: false});
    setCustomAllergen(prev => ({...prev, [i]: ""}));
  }

  async function submit(e) {
    e.preventDefault();
    if (guided && !reviewing) return;
    const selectedKitchen = kitchenId !== "custom" ? (kitchens.find(k => k.id === kitchenId) || defaultKitchen) : null;
    const site = (selectedKitchen ? selectedKitchen.name : d.site || "").trim().slice(0, 120);
    const lat = Number(selectedKitchen ? selectedKitchen.lat : d.lat);
    const lng = Number(selectedKitchen ? selectedKitchen.lng : d.lng);
    const useSampleBudget = w.demo && !correction && d.sample && selectedKitchen?.id===defaultKitchen?.id;
    const budget = Math.max(0, Math.round(Number(selectedKitchen && !useSampleBudget ? selectedKitchen.budget : d.budget)));
    const minutes = Math.max(1, Math.min(1440, Math.round(Number(d.minutes) || selectedKitchen?.minutes || 45)));

    if (d.lots.some(l => l._aiWeight || !(Number(l.grams) > 0))) {
      setError(t("Enter a measured weight for every lot.", "أدخل الوزن المقاس لكل صنف."));
      return;
    }
    if(d.lots.some(l=>!l.name.trim()||!l.allergen_status)){
      setError(t("Enter a dish name and confirm the allergen declaration for each item.","أدخل اسم كل صنف وأكّد إقرار الحساسية."));return;
    }
    const offer = {
      site,
      lat,
      lng,
      minutes,
      budget,
      photo_url: String(d.photo_url || "").slice(0, 1100),
      analysis_summary: String(d.analysis_summary || "").slice(0, 950),
      lots: d.lots.map(l => ({
        name: String(l.name || "").trim().slice(0, 100),
        category: CATEGORIES.some(([c]) => c === l.category) ? l.category : "prepared_meals",
        grams: Math.max(1, Math.round(Number(l.grams))),
        temp: l.temp === "" || l.temp == null ? null : Number(l.temp),
        hours: l.hours === "" || l.hours == null ? null : Number(l.hours),
        packaging: ["sealed", "covered", "open", "unknown"].includes(l.packaging) ? l.packaging : "unknown",
        expired: l.expired === true ? true : l.expired === false ? false : null,
        allergens: Array.isArray(l.allergens) ? l.allergens.map(a => String(a).trim()).filter(Boolean) : [],
        allergen_status:l.allergen_status,
        checked: Boolean(l.checked&&l.allergen_status!=="unknown"),
        halal: Boolean(l.halal),
        vegetarian: Boolean(l.vegetarian),
        resale: Boolean(l.resale),
      })),
    };
    if (correction) {
      setReviewOffer(offer);
      return;
    }
    await save(offer);
  }

  async function save(offer) {
    setReviewOffer(null);
    const result = await act(correction ? "correct" : "submit", {
      offer,
      auto_release: Boolean(autoRelease && w.settings?.auto_approve_eligible !== false),
    });
    if (result) sessionStorage.removeItem(key);
  }

  if (!can("submit")) {
    return <section><p>{t("Switch to Chef or Admin to submit surplus.","يتطلب صلاحية المطبخ لإرسال الطلبات.")}</p></section>;
  }

  if(!ready)return <div className="skeleton" aria-busy="true"/>;
  const sampleButton=<Button type="button" onClick={()=>dirty?askReplace(true):loadSample()}>{t("Load sample","تحميل المثال")}</Button>;
  const posButton=<Button type="button" onClick={()=>{
    if(!dirty||confirm(t("Importing will replace your current items. Continue?","سيستبدل الاستيراد الأصناف الحالية. متابعة؟")))setPosOpen(true)
  }}><FileJson size={15}/>{t("Paste from till / POS","لصق من نقاط البيع")}</Button>;
  const training=w.demo&&!correction&&<details className="training">
    <summary>{t("Demo and training","التجربة والتدريب")}</summary>
    <p>{t("Learn intake with two sample dishes. Practice scenarios open a separate tab after intake.","تدرّب بصنفين تجريبيين. تفتح سيناريوهات التوزيع في علامة تبويب منفصلة بعد الإدخال.")}</p>
    <div className="actions">{sampleButton}<Practice t={t} scenario="hotel">{t("Hotel dispatch · 42 kg ↗","توزيع الفندق · ٤٢ كغ ↖")}</Practice>
    <Practice t={t}>{t("Full rescue · 50 kg ↗","إنقاذ كامل · ٥٠ كغ ↖")}</Practice><Practice scenario="farm" t={t}>{t("Farm review · 8 kg ↗","مراجعة المزرعة · ٨ كغ ↖")}</Practice></div>
  </details>;
  const invalid=d.lots.find(l=>!l.name.trim()||!(l.grams>0)||l.grams>10000000||l._aiWeight||!l.allergen_status);
  return <>
    {!started?<section className="intake-start">
      <small>{t("Kitchen intake","إدخال المطبخ")}</small>
      <h2>{t("What food is left today?","ما الطعام الفائض اليوم؟")}</h2>
      <p>{t("Seven questions per item. Have the weight and temperature ready. You can pause and return in this tab.","سبعة أسئلة لكل صنف. جهّز الوزن ودرجة الحرارة. يمكنك العودة في علامة التبويب نفسها.")}</p>
      <Button className="button" onClick={()=>{setGuided(true);start(true)}}>{dirty?t("Resume rescue","متابعة الإنقاذ"):t("Start a rescue","ابدأ الإنقاذ")}</Button>
      {ctx.ai&&<Button onClick={()=>{setCapture(true);start(true)}}>{t("Use a photo, voice memo or note","استخدم صورة أو تسجيلاً أو ملاحظة")}</Button>}
      <p>{t("Optional tools help draft items. Confirm every reading yourself.","الأدوات اختيارية لإعداد المسودة. أكّد كل قراءة بنفسك.")}</p>
      <div className="actions">{posButton}<Button onClick={()=>{setGuided(false);start(true)}}>{t("Advanced","متقدم")}</Button></div>
      <small>{t("Advanced shows all fields on one page.","يعرض الوضع المتقدم كل الحقول في صفحة واحدة.")}</small>
      {training}
    </section>:<>
    {(d.sample||d.training)&&<div className="sample-notice" role="status">{t("Sample only · Simulated rescue · Transport limit","مثال محاكاة فقط · حد النقل")} {money(d.budget,cur)}</div>}
    {(file||sound)&&<small>{t("Local photos and recordings must be reattached after leaving.","أعد إرفاق الملفات المحلية عند العودة.")}</small>}
    <div className="entry-tools"><div className="mode-switch" role="group" aria-label={t("Intake mode","وضع الإدخال")}>
      <Button type="button" aria-pressed={guided} onClick={()=>setGuided(true)}>{t("Guided","موجّه")}</Button>
      <Button type="button" aria-pressed={!guided} onClick={()=>setGuided(false)}>{t("Advanced","متقدم")}</Button>
    </div>
    {!correction && <Button type="button" onClick={()=>ctx.router.push("/?dashboard=1")}>{dirty?t("Save & exit","حفظ وخروج"):t("Exit","خروج")}</Button>}</div>
    {correction && <section className="correction-notice">
      <div className="bar"><h2>{t("Correction requested","طلب تصحيح")}</h2>
        <span className="pill warn">{t("Kitchen","المطبخ")}</span></div>
      <div className="attention">
        <b>{t("Supervisor’s note","ملاحظة المشرف")}</b>
        <div dir="auto">{returned?.note || t("Review the submission before resending.","راجع الطلب قبل إعادة الإرسال.")}</div>
      </div>
      {d.lots.map((lot,i) => {
        const issues = previewSafetyIssues(lot,t);
        return issues.length ? <div className="outcome-line" key={i}>
          <a href={`#lot-${i}`} onClick={() => {setGuided(false);requestAnimationFrame(()=>{const panel=document.getElementById(`lot-${i}`); if(panel){panel.open=true;panel.scrollIntoView();}});}}>
            {lot.name} · {kg(lot.grams)} {t("kg","كغ")} ↓
          </a>
          <small>{issues[0]}</small>
        </div> : null;
      })}
      {removed.map((lot,i) => <div className="bar outcome-line" key={i}>
        <span>{lot.name} · {t("Removed","تمت الإزالة")}</span>
        <Button type="button" onClick={() => {
          patch({lots:[...d.lots,lot]});
          setRemoved(removed.filter((_, j) => j !== i));
        }}>{t("Undo","تراجع")}</Button>
      </div>)}
    </section>}
    {w.demo && !correction && new URLSearchParams(location.search).has("liveAI") && <section className="ops"><h2>{t("Live AI intake","إدخال بالذكاء الاصطناعي")}</h2><p>{t("Add a photo, recording or note. Analyze it, verify each reading, then submit for review. This separate practice uses real routing rules and simulated delivery. Automatic release starts off here.","أضف صورة أو تسجيلاً أو ملاحظة ثم تحقق من القياسات وأرسل للمراجعة في تجربة منفصلة مع محاكاة التسليم. الإفراج التلقائي معطل مبدئياً.")}</p><a href="/play">{t("Open the AI rescue","افتح تجربة الإنقاذ بالذكاء الاصطناعي")}</a></section>}
    {!correction && <div className="entry-options">{training}{!guided&&posButton}</div>}
    <div className={"intake-grid"+(guided?" guided-grid":"")+(previewUrl==="/demo-rice.jpg" ? " sample-intake":"")}>
    {ctx.ai && <details className="capture-wrap" open={capture||!guided&&!correction}>
    <summary>{t("Optional · Photo, voice or note","اختياري · صورة أو صوت أو ملاحظة")}</summary>
    <section className="capture-card">
      <div className="bar">
        <div>
          <h2><Sparkles size={17} style={{verticalAlign: "-3px", marginInlineEnd: 6}}/>{t("Photo & AI Analysis","تحليل الصورة بالذكاء الاصطناعي")}</h2>
          <small>{t("Add a photo, voice memo or note. For a visual range, include one tray and its capacity in litres.","أضف صورة أو تسجيلاً أو ملاحظة. لتقدير الوزن صوّر صينية واحدة واذكر سعتها باللتر.")}</small>
        </div>
        {!w.demo && <Button type="button" onClick={() => setPosOpen(true)}><FileJson size={15}/>{t("POS import","نقاط البيع")}</Button>}
      </div>

      <div className={previewUrl || analysis ? "analysis-grid" : ""}>
        {/* Left: Photo dropzone / preview */}
        <div>
          <input ref={fileInput} type="file" accept="image/*" className="visually-hidden" id="intake-photo" onChange={e => handleFile(e.target.files?.[0])}/>
          <input ref={cameraInput} type="file" accept="image/*" capture="environment" className="visually-hidden" id="intake-camera" onChange={e => handleFile(e.target.files?.[0])}/>

          {previewUrl ? (
            <div className="photo-preview">
              <img src={previewUrl} alt={t("Uploaded surplus food","صورة الطعام الفائض")}/>
              <div className="photo-meta">
                <span>{previewUrl==="/demo-rice.jpg" ? t("Demo image","صورة تجريبية") : analysis?.exif_stripped ? t("EXIF GPS removed","تمت إزالة الموقع") : (file?.name || t("Photo","صورة"))}</span>
                {analysis?.elapsed_ms && <span>{(analysis.elapsed_ms / 1000).toFixed(1)}s</span>}
              </div>
              <div className="actions">
                <Button type="button" onClick={() => fileInput.current?.click()}><Upload size={14}/>{t("Replace","استبدال")}</Button>
                <Button type="button" onClick={clearPhoto}><Trash2 size={14}/>{t("Remove","حذف")}</Button>
              </div>
            </div>
          ) : (
            <div
              className={"dropzone" + (dragOver ? " dragover" : "")}
              onDragOver={e => { e.preventDefault(); setDragOver(true); }}
              onDragLeave={() => setDragOver(false)}
              onDrop={e => { e.preventDefault(); setDragOver(false); handleFile(e.dataTransfer.files?.[0]); }}
            >
              <Camera size={28}/>
              <b>{t("Drop a tray photo here","اسحب صورة الطعام هنا")}</b>
              <small>{t("EXIF GPS stripped automatically","تُزال بيانات الموقع تلقائياً")}</small>
              <div className="actions">
                <Button type="button" onClick={() => cameraInput.current?.click()}><Camera size={15}/>{t("Take photo","التقاط صورة")}</Button>
                <Button type="button" onClick={() => fileInput.current?.click()}><Upload size={15}/>{t("Choose file","اختيار ملف")}</Button>
              </div>
            </div>
          )}

          <details className="capture-extra" open={!!file || !!note || !!sound || recording}>
          <summary>{t("Add a voice memo or note","إضافة ملاحظة أو تسجيل")}</summary>
          <div className="capture-note">
            <label htmlFor="ai-note">{t("Note or voice memo","ملاحظة أو صوت")}</label>
            <div className="note-row">
              <input
                id="ai-note"
                value={note}
                placeholder={t("e.g. 2 pans chicken biryani, 66°C, held 1h","مثال: صينيتان برياني دجاج، ٦٦°، منذ ساعة")}
                onChange={e => setNote(e.target.value)}
              />
              <Button type="button" className={recording ? "button danger" : ""} onClick={voice}>
                <Mic size={16}/>{recording ? t("Stop","إيقاف") : sound ? t("Recorded","مسجّل") : t("Voice","صوت")}
              </Button>
            </div>
          </div>

          <div className="actions">
            <Button type="button" className={guided?"":"button"} disabled={working || recording || (!file && !sound && !note.trim())} onClick={analyze}>
              <Sparkles size={16}/>{working ? t("Analyzing…","جارٍ التحليل…") : t("Analyze & show details","تحليل وعرض التفاصيل")}
            </Button>
          </div>
          </details>
        </div>

      </div>
    </section>

    </details>}

      <form className="lot-form" onSubmit={submit} onInvalid={e=>{const panel=e.target.closest("details"); if(panel) panel.open=true;}}>
      <details className="kitchen-details" open={kitchenId==="custom"}>
        <summary>{d.site || t("Kitchen","المطبخ")} · {d.minutes} {t("min","دقيقة")}</summary>
      <section>
        <h2>{t("Kitchen & pickup window","المطبخ ومهلة الاستلام")}</h2>
        <div className="fields">
          <div>
            <label htmlFor="kitchen-select">{t("Kitchen","المطبخ")}</label>
            <select id="kitchen-select" value={kitchenId} onChange={e => pickKitchen(e.target.value)}>
              {kitchens.map(k => <option key={k.id} value={k.id}>{k.name}{k.address ? ` — ${k.address}` : ""}</option>)}
              <option value="custom">{t("Other kitchen…","مطبخ آخر…")}</option>
            </select>
            {kitchenId !== "custom" && (
              <small>{t("Transport limit:","حد النقل:")} {money(d.budget, cur)}</small>
            )}
          </div>
          <div>
            <label htmlFor="pickup-mins"><Clock size={14} style={{verticalAlign: "-2px", marginInlineEnd: 4}}/>{t("Pickup window (minutes)","مهلة الاستلام (بالدقائق)")}</label>
            <div className="chip-row">
              {WINDOW_PRESETS.map(m => (
                <Button type="button" key={m} className={"chip" + (Number(d.minutes) === m ? " active" : "")} onClick={() => patch({minutes: m})}>
                  {m >= 60 ? m/60 + t("h"," س") : m + t("m"," د")}
                </Button>
              ))}
              <input id="pickup-mins" className="compact-num" type="number" required min={1} max={1440} value={d.minutes} onChange={e => patch({minutes: e.target.value === "" ? "" : Number(e.target.value)})}/>
            </div>
          </div>
        </div>

        {kitchenId === "custom" && (
          <div className="fields subform">
            <label>{t("Kitchen name","اسم المطبخ")}<input required value={d.site} onChange={e => patch({site: e.target.value})} placeholder={t("Main Hotel Kitchen","المطبخ الرئيسي للفندق")}/></label>
            <label>{t("Latitude","خط العرض")}<input type="number" required step="any" min={-90} max={90} value={d.lat} onChange={e => patch({lat: e.target.value === "" ? "" : Number(e.target.value)})}/></label>
            <label>{t("Longitude","خط الطول")}<input type="number" required step="any" min={-180} max={180} value={d.lng} onChange={e => patch({lng: e.target.value === "" ? "" : Number(e.target.value)})}/></label>
            <label>{t(`Transport limit (${cur})`,"ميزانية النقل")}<input type="number" required min={0} max={100000} step="0.01" value={d.budget === "" ? "" : d.budget / 100} onChange={e => patch({budget: e.target.value === "" ? "" : Math.round(Number(e.target.value) * 100)})}/></label>
          </div>
        )}
      </section>

      </details>
      <div className="lots">
      {analysis && <div className="analysis-panel" aria-live="polite">
        <div className="bar">
          <h2><Sparkles size={17}/> {t("AI findings","نتائج التحليل")} · {analysis.trays?.length || 0}</h2>
          {!!analysis.trays?.length && <Button type="button" onClick={()=>setReapply(true)}>{t("Re-apply","إعادة التطبيق")}</Button>}
        </div>
        <small>{t("Intake analysis","تحليل البيانات")} · {analysis.elapsed_ms} ms
          {analysis.estimated_usd != null && <> · {t("Estimated","تقديري")} USD {analysis.estimated_usd.toFixed(6)}</>}
        </small>
        <p className="scene-summary">{analysis.scene_summary || t("Check the extracted values against the original.","راجع القيم المستخرجة مع المصدر.")}</p>
        {(analysis.trays || []).map((item,i)=>{
          const range = item.estimate_low_kg != null && item.estimate_high_kg != null;
          return <div key={i} className="ai-row">
            <div className="bar"><b>{item.name}</b>
              <span>{item.weight_kg != null ? <>{item.weight_kg} {t("kg","كغ")}</> :
                range ? <>{t("Visual estimate","تقدير بصري")} {item.estimate_low_kg}–{item.estimate_high_kg} {t("kg","كغ")}</> :
                t("Weigh this lot","زن هذا الصنف")}</span>
            </div>
            {range && <small dir="auto">{item.estimate_basis}</small>}
            <small>{item.temp_c ?? item.hold_temp_c ?? "—"} °C · {item.hours_held ?? "—"} {t("h","س")} · {t("Allergens","مسببات الحساسية")} · {item.allergens?.map(a=>foodLabel(a,t)).join(", ") || t("Check manually","تحقق يدوياً")}</small>
            {item.safety_flags?.map((flag,j)=><small className="ai-flag" key={j}><ShieldAlert size={14}/> {flag}</small>)}
          </div>;
        })}
        <details><summary>{t("Source details","تفاصيل المصدر")}</summary>
          {analysis.transcript && <p dir="auto">{analysis.transcript}</p>}
          {analysis.image_quality_notes && <p>{analysis.image_quality_notes}</p>}
          {analysis.trays?.map((item,i)=><small key={i}>{[item.name,item.category,item.packaging,item.container_description,item.freshness_notes,
            item.estimated_portions && t("Estimated portions","الحصص التقديرية")+" "+item.estimated_portions,
            item.halal_likely && t("Possibly halal","قد يكون حلالاً"),item.vegetarian_likely && t("Possibly vegetarian","قد يكون نباتياً")].filter(Boolean).join(" · ")}</small>)}
        </details>
        <small className="verify-note">{t("Verify weight, temperature and packaging before submission.","تحقق من الوزن والحرارة والتغليف قبل الإرسال.")}</small>
      </div>}
      {guided ? <GuidedChecks remove={remove} onExit={()=>correction?setGuided(false):start(false)} key={revision} ai={ctx.ai} {...{d,t,edit,previewUrl}} categories={CATEGORIES} issues={previewSafetyIssues} onReady={setReviewing}/> : <>
      <h2 className="lot-title">{t("Food lots","الأصناف")}</h2>
      {d.lots.map((l,i)=>({l,i})).sort((a,b)=>
          Number(!!correction?.eligible[a.l._originalIndex])-Number(!!correction?.eligible[b.l._originalIndex])
        ).map(({l,i}) => (
        <section key={l._originalIndex ?? `new-${i}`} className="lot-card">
          <details id={`lot-${i}`} open={correction ? l._originalIndex == null || !correction.eligible[l._originalIndex] : !l._collapsed}>
          <summary className="section-title">
            {l.name || t("New lot","صنف جديد")} · {kg(l.grams)} {t("kg","كغ")}
            {(l.name || !!l.grams) && <span className={"pill " + (previewSafetyIssues(l).length ? "warn":"ok")}>
              {previewSafetyIssues(l).length ? t("Check details","راجع البيانات") : t("Eligible","مؤهل")}
            </span>}
          </summary>
          <div className="bar">
            <h2>{d.lots.length>1 && <>{t("Lot","صنف")} {i + 1}</>} {l._aiWeight && <span className="pill warn">{t("Enter measured weight","أدخل الوزن المقاس")}</span>}</h2>
            {d.lots.length > 1 && <Button type="button" aria-label={t("Remove lot","إزالة الصنف")} onClick={() => {
              if (correction) setRemoved([...removed,l]);
              patch({lots: d.lots.filter((_, j) => j !== i)});
            }}><Trash2 size={16}/>{correction && t("Remove from offer","إزالة من العرض")}</Button>}
          </div>

          {/* Core 4 Fields */}
          <div className="fields">
            <label>
              {t("Food / Dish","الطعام")} *
              <input required value={l.name} placeholder={t("e.g. Vegetable rice","مثال: أرز بالخضار")} onChange={e => edit(i, {name: e.target.value})}/>
            </label>
            <label>
              {t("Weight (kg)","الوزن (كغ)")} *
              <input
                type="number" required min={0.001} max={10000} step={0.001}
                value={l.grams === "" ? "" : l.grams / 1000}
                onChange={e => edit(i, {grams: e.target.value === "" ? "" : Math.round(Number(e.target.value) * 1000), _aiWeight: false})}
              />
            </label>
          </div>
          <Measurement id={`temp-${i}`} temperature value={l.temp} change={temp=>edit(i,{temp,checked:false})} t={t} ar={ctx.ar}/>
          <Measurement id={`hours-${i}`} value={l.hours} change={hours=>edit(i,{hours,checked:false})} t={t} ar={ctx.ar}/>

          {/* Quick Packaging & Dietary Toggles */}
          <div className="quick-strip">
            <div>
              <span className="strip-label">{t("Packaging","التغليف")}</span>
              <div className="chip-row">
                {[["sealed","Sealed","محكم"],["covered","Covered","مغطى"],["open","Open","مفتوح"]].map(([val, en, ar]) => (
                  <Button type="button" key={val} className={"chip" + (l.packaging === val ? " active" : "")} onClick={() => edit(i, {packaging: val})}>{t(en, ar)}</Button>
                ))}
              </div>
            </div>
            <div>
              <span className="strip-label">{t("Dietary","النظام الغذائي")}</span>
              <div className="chip-row">
                <Button type="button" className={"chip" + (l.halal ? " active" : "")} onClick={() => edit(i, {halal: !l.halal})}>{t("Halal","حلال")}</Button>
                <Button type="button" className={"chip" + (l.vegetarian ? " active" : "")} onClick={() => edit(i, {vegetarian: !l.vegetarian})}>{t("Vegetarian","نباتي")}</Button>
              </div>
            </div>
            <div>
              <span className="strip-label">{t("Allergens","مسببات الحساسية")}</span>
              <div className="chip-row">
                {(l.allergens || []).map(a => (
                  <Button type="button" key={a} className="chip active warn" onClick={() => toggleAllergen(i,a)}>{foodLabel(a,t)} ×</Button>
                ))}
                <select className="allergen-add" aria-label={t("Add allergen","إضافة مسبب حساسية")} value="" onChange={e=>toggleAllergen(i,e.target.value)}>
                  <option disabled value="">{t("+ Add","+ إضافة")}</option>
                  {COMMON_ALLERGENS.filter(a=>!l.allergens?.includes(a)).map(a=><option key={a} value={a}>{foodLabel(a,t)}</option>)}
                </select>
              </div>
            </div>
          </div>

          <div className="expiry">
              <label>{t("Use-by check","الصلاحية")}
                <select value={String(l.expired)} onChange={e => edit(i, {expired: JSON.parse(e.target.value)})}>
                  <option value="false">{t("In date","صالح")}</option>
                  <option value="null">{t("Unknown","غير معروف")}</option>
                  <option value="true">{t("Expired","منتهي")}</option>
                </select>
              </label>
{l.expired===null && <small>{t("Confirm use-by status","تحقق من الصلاحية")}</small>}</div>
          {/* Progressive Disclosure for Secondary Details */}
          <details className="more-details">
            <summary><ChevronDown size={15}/> {t("More options (category, resale)","خيارات إضافية (الفئة، البيع)")}</summary>
            <div className="fields">
              <label>{t("Category","الفئة")}
                <select value={l.category} onChange={e => edit(i, {category: e.target.value})}>
                  {CATEGORIES.map(([val, en, ar]) => <option value={val} key={val}>{t(en, ar)}</option>)}
                </select>
              </label>
              <div>
                <label htmlFor={`custom-all-${i}`}>{t("Other allergen","حساسية أخرى")}</label>
                <div className="note-row">
                  <input id={`custom-all-${i}`} value={customAllergen[i] || ""} placeholder={t("e.g. mustard","مثال: الخردل")} onChange={e => setCustomAllergen(prev => ({...prev, [i]: e.target.value}))}/>
                  <Button type="button" onClick={() => addCustomAllergen(i)}>{t("Add","إضافة")}</Button>
                </div>
              </div>
            </div>
            <label className="tick"><input type="checkbox" checked={l.resale} onChange={e => edit(i, {resale: e.target.checked})}/>{t("Resale authorized","البيع مصرح")}</label>
          </details>

          <Declaration t={t} lot={l} change={v=>edit(i,v)}/>
          <label className="tick confirm-check">
            <input type="checkbox" disabled={l.allergen_status==="unknown"} checked={l.checked} onChange={e => edit(i, {checked: e.target.checked})}/>
            {t("Temperature, packaging & allergens verified","تم التحقق من الحرارة والتغليف والحساسية")}
          </label>

          {(() => {
            if (!l.name && !l.grams) return null;
              const issues = previewSafetyIssues(l,t);
            return issues.length === 0 ? (
              <div className="lot-gate ok"><CheckCircle2 size={15}/> {t("Eligible for human donation","مؤهل للتبرع البشري")}</div>
            ) : (
              <div className="lot-gate warn">
                <ShieldAlert size={15}/>
                <span><b>{t("Donation blocked until fixed:","التبرع متوقف حتى التصحيح:")}</b> {issues.join(" · ")}</span>
              </div>
            );
          })()}
        </details>
        </section>
      ))}

      </>}
      {!guided&&<p>{t("Confirm every allergen declaration. Unverified items go to a supervisor. Only authorize resale with kitchen permission.","أكّد مسببات الحساسية. تُحال الأصناف غير المؤكدة للمشرف. البيع يتطلب إذن المطبخ.")}</p>}
      {(!guided || reviewing) && w.settings?.auto_approve_eligible !== false && (() => {
        const totalGrams = d.lots.reduce((sum, l) => sum + (Number(l.grams) || 0), 0);
        const allEligible = d.lots.every(l => previewSafetyIssues(l).length === 0) && totalGrams > 0 && totalGrams <= 100000;
        return (
          <section className="agent-auto-box">
            {w.demo && w.partners.some(n=>n.kind==="farm" && n.approval) && <small>{t("For farm review, submit one produce lot from the quoted kitchen with automatic release off.","لمراجعة المزرعة أرسل صنف خضار أو فاكهة واحداً من المطبخ المحدد وأوقف الإفراج التلقائي.")}</small>}
            <label className="tick" style={{margin: 0}}>
              <input type="checkbox" checked={autoRelease} onChange={e => setAutoRelease(e.target.checked)}/>
              <b>{t("Send eligible food to partners automatically after safety checks (up to 100 kg)","أرسل الطعام المؤهل تلقائياً بعد فحوص السلامة حتى ١٠٠ كغ")}</b>
            </label>
            <small>
              {!autoRelease
                ? t("Manual supervisor review required.","سيتم إرساله لمراجعة المشرف يدوياً.")
                : allEligible
                  ? t("Recorded checks complete. Review the proposed release.","اكتملت الفحوص المسجلة. راجع الإفراج المقترح.")
                  : totalGrams > 100000
                    ? t("Batch exceeds 100 kg — will pause for human supervisor approval.","تتجاوز الدفعة ١٠٠ كغ — ستتوقف لموافقة المشرف.")
                    : t("Some lots have pending checks — will pause for supervisor review.","بعض الأصناف غير مكتملة — ستتوقف لمراجعة المشرف.")}
            </small>
          </section>
        );
      })()}

      </div>
      {(!guided||reviewing)&&<div className="bar submit-bar">
        {invalid && <small role="status">{!invalid.name.trim()?t("Enter a dish name.","أدخل اسم الصنف."):invalid.grams<=0||invalid.grams>10000000||invalid._aiWeight?t("Enter a measured weight above 0 kg.","أدخل وزناً أكبر من صفر."):t("Confirm allergens for every item.","أكّد الحساسية لكل صنف.")}</small>}
        <strong>{d.lots.length} {d.lots.length===1 ? t("item","صنف") : t("items","أصناف")} · {kg(d.lots.reduce((sum,l)=>sum+Number(l.grams||0),0))} {t("kg","كغ")}</strong>
        <Button type="button" disabled={!!invalid||d.lots.length>=30} onClick={() => patch({lots: [...d.lots, makeLot(kitchens.find(k => k.id === kitchenId) || defaultKitchen)]})}>
          <Plus size={16}/>{t("Add item","إضافة صنف")}
        </Button>
        <Button type="submit" aria-busy={ctx.busy} className="button" disabled={working||recording||!!invalid||ctx.busy}>
          {ctx.busy?t("Submitting…","جار الإرسال…"):correction?t("Review changes","مراجعة التعديلات"):t("Submit rescue","إرسال طلب الإنقاذ")}
        </Button>
      </div>}
    </form></div>
    </>}
    <Modal open={replace} title={t("Replace your draft?","استبدال المسودة؟")} onClose={()=>askReplace(false)}>
      <p>{t("This replaces your current dishes and notes with a training sample.","سيحل المثال التدريبي محل الأصناف والملاحظات.")}</p>
      <div className="actions"><Button onClick={()=>askReplace(false)}>{t("Cancel","إلغاء")}</Button><Button className="button" onClick={loadSample}>{t("Replace draft","استبدال المسودة")}</Button></div>
    </Modal>
    <Modal open={!!reviewOffer} onClose={() => setReviewOffer(null)} title={t("Review changes","مراجعة التعديلات")}>
      {reviewOffer && (() => {
        const total = reviewOffer.lots.reduce((n,l) => n+l.grams,0);
        const immediate = autoRelease && w.settings?.auto_approve_eligible !== false && total <= 100000 &&
          reviewOffer.lots.every(l => !previewSafetyIssues(l).length);
        return <>
          <b>{reviewOffer.site} · {reviewOffer.minutes} {t("min","دقيقة")}</b>
          {reviewOffer.lots.map((l,i) => <div className="bar outcome-line" key={i}>{l.name}<b>{kg(l.grams)} {t("kg","كغ")}</b></div>)}
          {removed.map((l,i) => <small key={i}>{t("Removed","تمت الإزالة")} · {l.name} · {kg(l.grams)} {t("kg","كغ")}</small>)}
          <div className="attention">
            <b>{kg(correction.metrics.total)} → {kg(total)} {t("kg","كغ")}</b>
            <div>{immediate ? t("Eligible lots will be released and matched immediately.","سيتم الإفراج عن الأصناف المؤهلة وتخصيصها فوراً.") :
              t("The supervisor will review these changes.","سيراجع المشرف هذه التعديلات.")}</div>
          </div>
          <div className="modal-actions">
            <Button type="button" onClick={() => setReviewOffer(null)}>{t("Back","رجوع")}</Button>
            <Button type="button" className="button" onClick={() => save(reviewOffer)}>
              {immediate ? t("Resubmit & auto-release","إعادة إرسال وإفراج تلقائي") : t("Resubmit for review","إعادة إرسال للمراجعة")}
            </Button>
          </div>
        </>;
      })()}
    </Modal>
    <Modal open={reapply} title={t("Replace edited lots?","استبدال الأصناف المعدلة؟")} onClose={()=>setReapply(false)}>
      <p>{t("This restores the AI results and replaces current lot edits.","سيتم استبدال تعديلات الأصناف بنتائج التحليل.")}</p>
      <div className="modal-actions"><Button type="button" onClick={()=>setReapply(false)}>{t("Cancel","إلغاء")}</Button>
      <Button type="button" variant="primary" onClick={()=>{applyAnalysis(analysis);setReapply(false);}}>{t("Replace lots","استبدال الأصناف")}</Button></div>
    </Modal>
    <Modal open={posOpen} onClose={() => setPosOpen(false)} title={t("Import from POS JSON","استيراد من نقاط البيع")}>
      <form noValidate onSubmit={importPos}>
        <label htmlFor="pos-json">{t("Paste POS payload with near_expiry_items","ألصق بيانات JSON")}</label>
        <textarea id="pos-json" rows={6} required placeholder='{"near_expiry_items":[{"dish":"Vegetable rice","weight_kg":12}]}' value={posText} onChange={e => {setPosError("");setPosText(e.target.value)}}/>
        {posError && <p role="alert">{posError}</p>}
        <Button type="button" onClick={()=>{setPosError("");setPosText(JSON.stringify({near_expiry_items:[{dish:"Vegetable rice",weight_kg:12}]},null,2))}}>{t("Paste sample","استخدام مثال")}</Button>
        <div className="modal-actions">
          <Button type="button" onClick={() => setPosOpen(false)}>{t("Cancel","إلغاء")}</Button>
          <Button type="submit" className="button">{t("Load lots","تحميل الأصناف")}</Button>
        </div>
      </form>
    </Modal>
  </>;
}
