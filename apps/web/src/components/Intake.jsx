"use client";
import {useState, useRef, useEffect} from "react";
import {Plus, Mic, Trash2, Camera, Upload, Sparkles, FileJson} from "lucide-react";
import {draftKey} from "./IntakeStatus";
import {Button} from "./ui/button";
import {foodLabel} from "./foodLabels";
import {api, kg, money} from "./workspaceApi";
import {Modal, ConfirmDialog} from "./Modal";

const COMMON_ALLERGENS = ["milk", "gluten", "nuts", "eggs", "soy", "fish", "shellfish", "sesame"];

const CATEGORY_META = {
  prepared_meals: {en: "Prepared Meal", ar: "وجبة جاهزة", highRisk: true, defaultBand: "hot", defaultTemp: 65, defaultAllergens: []},
  protein_meat:   {en: "Meat & Poultry", ar: "لحوم ودواجن", highRisk: true, defaultBand: "hot", defaultTemp: 65, defaultAllergens: []},
  seafood:        {en: "Seafood", ar: "بحريات", highRisk: true, defaultBand: "chilled", defaultTemp: 4, defaultAllergens: ["fish"]},
  dairy:          {en: "Dairy", ar: "ألبان", highRisk: true, defaultBand: "chilled", defaultTemp: 4, defaultAllergens: ["milk"]},
  bakery:         {en: "Bakery & Pastry", ar: "مخبوزات", highRisk: false, defaultBand: "ambient", defaultTemp: 21, defaultAllergens: ["gluten"]},
  produce:        {en: "Fresh Produce", ar: "خضار وفواكه", highRisk: false, defaultBand: "ambient", defaultTemp: 21, defaultAllergens: []},
  beverages:      {en: "Beverages", ar: "مشروبات", highRisk: false, defaultBand: "chilled", defaultTemp: 4, defaultAllergens: []},
};

const WINDOW_PRESETS = [30, 45, 60, 120];
const BAND_TEMPS = {hot: 65, chilled: 4, ambient: 21, frozen: -18};
const HOURS_BANDS = [
  ["under2", 1, "< 2h", "< ٢ س"],
  ["2to4", 3, "2–4h", "٢–٤ س"],
  ["over4", 5, "4h+", "+٤ س"],
];

function inferTempBand(temp, category = "prepared_meals") {
  if (temp === "" || temp == null || Number.isNaN(Number(temp))) {
    return CATEGORY_META[category]?.defaultBand || "hot";
  }
  const v = Number(temp);
  if (v >= 60) return "hot";
  if (v <= 0) return "frozen";
  if (v <= 5) return "chilled";
  return "ambient";
}

function inferHoursBand(hours) {
  if (hours === "" || hours == null || Number.isNaN(Number(hours))) return "under2";
  const h = Number(hours);
  if (h <= 2) return "under2";
  if (h <= 4) return "2to4";
  return "over4";
}

function evaluateLotRouting(l, t) {
  const hasBasics = String(l.name || "").trim().length > 0 && Number(l.grams) > 0;
  if (!hasBasics) return null;

  const meta = CATEGORY_META[l.category] || CATEGORY_META.prepared_meals;
  const temp = l.temp === "" || l.temp == null ? null : Number(l.temp);
  const hours = l.hours === "" || l.hours == null ? null : Number(l.hours);

  if (l.expired === true) {
    return {donate: false, label: t("Compost Recovery · Past use-by date", "تسميد · منتهي الصلاحية")};
  }
  if (l.expired === null) {
    return {donate: false, label: t("Supervisor Review · Confirm in-date", "مراجعة المشرف · تحقق من الصلاحية")};
  }
  if (!["sealed", "covered"].includes(l.packaging)) {
    return {donate: false, label: t("Compost / Hold · Open tray (cover to donate)", "معلق · صينية مفتوحة (غطّها للتبرع)")};
  }
  if (l.allergen_status === "unknown") {
    return {donate: false, label: t("Supervisor Review · Allergens unconfirmed", "مراجعة المشرف · الحساسية غير مؤكدة")};
  }
  if (temp === null || hours === null) {
    return {donate: false, label: t("Supervisor Review · Missing reading", "مراجعة المشرف · قراءة ناقصة")};
  }
  if (meta.highRisk && temp > 5 && temp < 60) {
    return {donate: false, label: t(`Compost Recovery · ${temp} °C in 5–60 °C zone`, `تسميد · ${temp} °م في نطاق الخطر`)};
  }
  return {donate: true, label: t("Charity Donation Eligible", "مؤهل للتبرع الخيري")};
}

const makeLot = (kitchen) => ({
  name: "",
  grams: "",
  category: "prepared_meals",
  hours: 1,
  hoursBand: "under2",
  temp: 65,
  tempBand: "hot",
  expired: false,
  packaging: "sealed",
  allergens: [],
  allergen_status: "none",
  halal: kitchen?.halal_default !== false,
  vegetarian: false,
  resale: Boolean(kitchen?.resale_default),
  _tempTouched: false,
  _aiWeight: false,
  _touched: false,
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

  const [d, set] = useState(initialDraft);
  const [kitchenId, setKitchenId] = useState(defaultKitchen?.id || "custom");
  const [globalVerified, setGlobalVerified] = useState(true);
  const [formError, setFormError] = useState("");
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
  const [autofillOpen, setAutofillOpen] = useState(false);
  const [analysis, setAnalysis] = useState(null);
  const [dragOver, setDragOver] = useState(false);
  const [posOpen, setPosOpen] = useState(false);
  const [posError, setPosError] = useState("");
  const [posText, setPosText] = useState("");
  const [autoRelease, setAutoRelease] = useState(false);
  const [confirmAnalyze, setConfirmAnalyze] = useState(false);

  const fileInput = useRef(null);
  const cameraInput = useRef(null);
  const rec = useRef(null);
  const key = draftKey(w, false) + (correction?.id || "");
  const dirty = !!(note.trim() || file || sound || d.photo_url || d.lots.some(l => l.name.trim() || l.grams));

  useEffect(() => {
    const saved = sessionStorage.getItem(key);
    if (correction) {
      const {site, lat, lng, minutes, budget, lots, photo_url = "", analysis_summary = ""} = correction;
      const match = kitchens.find(k => k.name === site);
      setKitchenId(match ? match.id : "custom");
      set({
        site, lat, lng, minutes, budget, photo_url, analysis_summary,
        lots: lots.map(({left, decision, ...l}, i) => ({
          ...l,
          allergen_status: l.allergen_status || (l.allergens?.length ? "listed" : "none"),
          _originalIndex: i,
          temp: l.temp ?? "",
          tempBand: inferTempBand(l.temp, l.category),
          hours: l.hours ?? 1,
          hoursBand: inferHoursBand(l.hours),
          _tempTouched: true,
          _aiWeight: false,
          _touched: false,
        })),
      });
      if (photo_url) setPreviewUrl(photo_url);
    } else if (saved) {
      try {
        const old = JSON.parse(saved);
        const savedKid = old?.kitchenId || (defaultKitchen?.id || "custom");
        setKitchenId(savedKid);
        if (old?.d) set(old.d);
        if (old?.note) setNote(old.note);
      } catch {}
    }
    setReady(true);
    return () => { rec.current?.stream.getTracks().forEach(x => x.stop()); };
  }, []);

  useEffect(() => {
    if (ready && !correction && dirty) sessionStorage.setItem(key, JSON.stringify({d, note, kitchenId}));
    else if (ready && !correction) sessionStorage.removeItem(key);
  }, [ready, dirty, d, note, kitchenId]);

  useEffect(() => () => {
    if (previewUrl && previewUrl.startsWith("blob:")) URL.revokeObjectURL(previewUrl);
  }, [previewUrl]);

  function patch(values) { set(prev => ({...prev, ...values})); }

  function edit(i, v) {
    setFormError("");
    set(prev => ({...prev, lots: prev.lots.map((l, j) => i === j ? {...l, ...v} : l)}));
  }

  function changeCategory(i, nextCat) {
    const meta = CATEGORY_META[nextCat] || CATEGORY_META.prepared_meals;
    const lot = d.lots[i];
    const updates = {category: nextCat};
    if (!lot._tempTouched) {
      updates.tempBand = meta.defaultBand;
      updates.temp = meta.defaultTemp;
    }
    if (meta.defaultAllergens.length && lot.allergen_status === "none" && !lot.allergens?.length) {
      updates.allergens = [...meta.defaultAllergens];
      updates.allergen_status = "listed";
    }
    edit(i, updates);
  }

  function setTempBand(i, band) {
    edit(i, {tempBand: band, temp: BAND_TEMPS[band], _tempTouched: true});
  }

  function setExactTemp(i, raw) {
    if (raw === "") {
      edit(i, {temp: "", _tempTouched: true});
      return;
    }
    const v = Number(raw);
    edit(i, {temp: v, tempBand: inferTempBand(v, d.lots[i].category), _tempTouched: true});
  }

  function setHoursBand(i, band, numHours) {
    edit(i, {hoursBand: band, hours: numHours});
  }

  function selectAllergenNone(i) {
    edit(i, {allergens: [], allergen_status: "none"});
  }

  function selectAllergenUnknown(i) {
    edit(i, {allergens: [], allergen_status: "unknown"});
  }

  function toggleSpecificAllergen(i, allergen) {
    const curList = d.lots[i].allergens || [];
    const next = curList.includes(allergen) ? curList.filter(a => a !== allergen) : [...curList, allergen];
    edit(i, {allergens: next, allergen_status: next.length > 0 ? "listed" : "none"});
  }

  function pickKitchen(nextId) {
    setKitchenId(nextId);
    if (nextId === "custom") return;
    const k = kitchens.find(x => x.id === nextId);
    if (k) patch({site: k.name, lat: k.lat, lng: k.lng, budget: k.budget, minutes: k.minutes});
  }

  function handleFile(f) {
    if (!f) return;
    if (!f.type.startsWith("image/")) {
      setError(t("Please choose an image file (JPG, PNG, WEBP).", "يرجى اختيار ملف صورة."));
      return;
    }
    setError("");
    if (previewUrl && previewUrl.startsWith("blob:")) URL.revokeObjectURL(previewUrl);
    patch({photo_url: "", analysis_summary: ""});
    setFile(f);
    setPreviewUrl(URL.createObjectURL(f));
    setAutofillOpen(true);
    setAnalysis(null);
  }

  function clearPhoto() {
    if (previewUrl && previewUrl.startsWith("blob:")) URL.revokeObjectURL(previewUrl);
    setFile(null); setPreviewUrl(""); setAnalysis(null);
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
        setAutofillOpen(true);
      };
      r.start();
      setRecording(true);
      setAutofillOpen(true);
      setTimeout(() => { if (r.state === "recording") r.stop(); }, 30000);
    } catch {
      setError(t("Microphone unavailable. Type a short note instead.", "الميكروفون غير متاح."));
    }
  }

  function applyAnalysis(res) {
    const activeKitchen = kitchens.find(k => k.id === kitchenId) || defaultKitchen;
    const mapped = (res.trays || []).map(x => {
      const cat = CATEGORY_META[x.category] ? x.category : "prepared_meals";
      const tempVal = x.temp_c ?? x.hold_temp_c ?? CATEGORY_META[cat].defaultTemp;
      const hrsVal = x.hours_held ?? 1;
      const alList = Array.isArray(x.allergens) ? x.allergens : [];
      return {
        ...makeLot(activeKitchen),
        name: x.name || x.dish || "",
        category: cat,
        grams: x.weight_kg ? Math.round(1000 * x.weight_kg) : "",
        temp: tempVal,
        tempBand: inferTempBand(tempVal, cat),
        hours: hrsVal,
        hoursBand: inferHoursBand(hrsVal),
        packaging: ["sealed", "covered", "open"].includes(x.packaging) ? x.packaging : "sealed",
        expired: x.expired ?? false,
        allergens: alList,
        allergen_status: alList.length ? "listed" : "none",
        _tempTouched: true,
        _aiWeight: x.weight_kg == null,
      };
    });
    if (mapped.length) patch({lots: mapped, photo_url: res.photo_url || d.photo_url || "", analysis_summary: res.scene_summary || ""});
  }

  async function runAnalyze() {
    setConfirmAnalyze(false);
    if (!file && !sound && !note.trim()) return;
    setWorking(true); setError("");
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
    } catch (e) { setError(e.message); }
    finally { setWorking(false); }
  }

  function importPos(e) {
    e.preventDefault();
    try {
      const rows = JSON.parse(posText).near_expiry_items;
      if (!Array.isArray(rows) || !rows.length || rows.length > 30 || rows.some(x =>
        typeof x?.dish !== "string" || !x.dish.trim() || !Number.isFinite(x.weight_kg) || x.weight_kg < 0.001)) {
        throw Error();
      }
      const activeKitchen = kitchens.find(k => k.id === kitchenId) || defaultKitchen;
      patch({
        lots: rows.map(x => {
          const al = Array.isArray(x.allergens) ? x.allergens : [];
          const tempVal = x.hold_temp_c ?? x.temp_c ?? 65;
          const hrsVal = x.hours_held ?? 1;
          return {
            ...makeLot(activeKitchen),
            name: x.dish,
            grams: Math.round(1000 * x.weight_kg),
            temp: tempVal,
            tempBand: inferTempBand(tempVal, "prepared_meals"),
            hours: hrsVal,
            hoursBand: inferHoursBand(hrsVal),
            allergens: al,
            allergen_status: al.length ? "listed" : "none",
            _tempTouched: true,
          };
        }),
      });
      clearPhoto();
      setPosOpen(false); setPosText(""); setPosError("");
    } catch {
      setPosError(t("Check JSON format: include near_expiry_items with dish and positive weight_kg.", "تحقق من صيغة JSON."));
    }
  }

  async function submit(e) {
    e.preventDefault();
    setFormError("");

    for (let i = 0; i < d.lots.length; i++) {
      const l = d.lots[i];
      if (!l.name.trim()) {
        edit(i, {_touched: true});
        setFormError(t(`Enter a dish name for Dish ${i + 1}.`, `أدخل اسم الصنف ${i + 1}.`));
        document.getElementById(`dish-name-${i}`)?.focus();
        return;
      }
      if (l._aiWeight || !(Number(l.grams) > 0)) {
        edit(i, {_touched: true});
        setFormError(t(`Enter a weight above 0 kg for ${l.name}.`, `أدخل وزناً أكبر من صفر لصنف ${l.name}.`));
        document.getElementById(`dish-kg-${i}`)?.focus();
        return;
      }
    }

    if (!globalVerified) {
      setFormError(t("Confirm the verification checkbox before submitting.", "يرجى تأكيد التحقق قبل الإرسال."));
      document.getElementById("global-verify-check")?.focus();
      return;
    }

    const selectedKitchen = kitchenId !== "custom" ? (kitchens.find(k => k.id === kitchenId) || defaultKitchen) : null;
    const site = (selectedKitchen ? selectedKitchen.name : d.site || "").trim().slice(0, 120);
    const lat = Number(selectedKitchen ? selectedKitchen.lat : d.lat);
    const lng = Number(selectedKitchen ? selectedKitchen.lng : d.lng);
    const budget = Math.max(0, Math.round(Number(selectedKitchen ? selectedKitchen.budget : d.budget)));
    const minutes = Math.max(1, Math.min(1440, Math.round(Number(d.minutes) || selectedKitchen?.minutes || 45)));

    const offer = {
      site, lat, lng, minutes, budget,
      photo_url: String(d.photo_url || "").slice(0, 1100),
      analysis_summary: String(d.analysis_summary || "").slice(0, 950),
      lots: d.lots.map(l => {
        const cleanAllergens = Array.isArray(l.allergens) ? l.allergens.map(a => String(a).trim().toLowerCase()).filter(Boolean) : [];
        const statusVal = l.allergen_status === "unknown" ? "unknown" : (cleanAllergens.length > 0 ? "listed" : "none");
        return {
          name: String(l.name || "").trim().slice(0, 100),
          category: CATEGORY_META[l.category] ? l.category : "prepared_meals",
          grams: Math.max(1, Math.round(Number(l.grams))),
          temp: l.temp === "" || l.temp == null ? null : Number(l.temp),
          hours: l.hours === "" || l.hours == null ? null : Number(l.hours),
          packaging: ["sealed", "covered", "open"].includes(l.packaging) ? l.packaging : "sealed",
          expired: l.expired === true ? true : l.expired === false ? false : null,
          allergens: cleanAllergens,
          allergen_status: statusVal,
          checked: Boolean(globalVerified && statusVal !== "unknown"),
          halal: Boolean(l.halal),
          vegetarian: Boolean(l.vegetarian),
          resale: Boolean(l.resale),
        };
      }),
    };

    if (correction) { setReviewOffer(offer); return; }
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

  if (!can("submit")) return <section className="empty"><p>{t("Switch to Kitchen or Admin to log surplus.", "يتطلب صلاحية المطبخ.")}</p></section>;
  if (!ready) return <div className="skeleton" aria-busy="true"/>;

  let donateGrams = 0, otherGrams = 0, totalGrams = 0;
  d.lots.forEach(l => {
    const g = Number(l.grams) > 0 ? Number(l.grams) : 0;
    totalGrams += g;
    const ev = evaluateLotRouting(l, t);
    if (!ev || ev.donate) donateGrams += g;
    else otherGrams += g;
  });

  const activeKitchenObj = kitchens.find(k => k.id === kitchenId) || defaultKitchen;

  return (
    <div className="intake-wrap">
      <form noValidate onSubmit={submit}>

        {/* 1. BATCH CONTEXT CARD (Kitchen + Pickup Window + Optional Autofill) */}
        <section style={{padding: "22px 26px", marginBottom: 20}}>
          <div className="bar">
            <div>
              <h1>{correction ? t("Fix Returned Surplus", "تصحيح الفائض") : t("New Surplus", "فائض جديد")}</h1>
              <small>{t("Items match automatically to charities or organics recovery based on readings.", "يتم توجيه الأصناف تلقائياً للجمعيات أو التسميد حسب القراءات.")}</small>
            </div>

            <Button type="button" aria-expanded={autofillOpen} onClick={() => setAutofillOpen(o => !o)}>
              <Camera size={14}/> {t("Autofill (Photo / Voice / POS)", "تعبئة تلقائية (صورة / صوت / POS)")} {autofillOpen ? "▴" : "▾"}
            </Button>
          </div>

          <div className="bar" style={{marginTop: 16, paddingTop: 16, borderTop: "1px solid var(--line)"}}>
            <label className="bar" style={{margin: 0, gap: 10}}>
              <span>{t("Kitchen", "المطبخ")}</span>
              <select style={{width: 250, margin: 0, minHeight: 36}} value={kitchenId} onChange={e => pickKitchen(e.target.value)}>
                {kitchens.map(k => <option key={k.id} value={k.id}>{k.name}</option>)}
                <option value="custom">{t("Other kitchen…", "مطبخ آخر…")}</option>
              </select>
            </label>

            <div className="bar" style={{gap: 10}}>
              <span style={{fontSize: 13, fontWeight: 500, color: "var(--secondary)"}}>{t("Pickup window", "مهلة الاستلام")}</span>
              <div className="segmented" role="group" aria-label={t("Pickup window", "مهلة الاستلام")}>
                {WINDOW_PRESETS.map(m => (
                  <button type="button" key={m} aria-pressed={Number(d.minutes) === m} onClick={() => patch({minutes: m})}>
                    {m >= 60 ? `${m / 60}h` : `${m}m`}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {kitchenId === "custom" && (
            <div className="fields subform">
              <label>{t("Kitchen name", "اسم المطبخ")}<input required value={d.site} onChange={e => patch({site: e.target.value})}/></label>
              <label>{t("Latitude", "خط العرض")}<input type="number" required step="any" value={d.lat} onChange={e => patch({lat: Number(e.target.value)})}/></label>
              <label>{t("Longitude", "خط الطول")}<input type="number" required step="any" value={d.lng} onChange={e => patch({lng: Number(e.target.value)})}/></label>
              <label>{t(`Transport cap (${cur})`, "حد النقل")}<input type="number" required min={0} step="0.01" value={d.budget / 100} onChange={e => patch({budget: Math.round(Number(e.target.value) * 100)})}/></label>
            </div>
          )}

          {/* Collapsible Autofill Drawer */}
          {autofillOpen && (
            <div className="subform">
              <input ref={fileInput} type="file" accept="image/*" className="visually-hidden" onChange={e => handleFile(e.target.files?.[0])}/>
              <input ref={cameraInput} type="file" accept="image/*" capture="environment" className="visually-hidden" onChange={e => handleFile(e.target.files?.[0])}/>

              <div className="bar" style={{justifyContent: "flex-start", gap: 8, marginBottom: 12}}>
                {ctx.ai && (
                  <>
                    <Button type="button" onClick={() => cameraInput.current?.click()}><Camera size={14}/> {t("Take Photo", "التقاط صورة")}</Button>
                    <Button type="button" onClick={() => fileInput.current?.click()}><Upload size={14}/> {t("Upload Image", "رفع صورة")}</Button>
                    <Button type="button" className={recording ? "danger" : ""} onClick={voice}><Mic size={14}/> {recording ? t("Stop Recording", "إيقاف التسجيل") : sound ? t("Voice Recorded ✓", "تم التسجيل ✓") : t("Voice Note", "تسجيل صوتي")}</Button>
                  </>
                )}
                <Button type="button" onClick={() => setPosOpen(true)}><FileJson size={14}/> {t("Paste POS JSON", "لصق بيانات POS")}</Button>
              </div>

              {previewUrl && (
                <div className="photo-preview" style={{maxWidth: 280, marginBottom: 12}}>
                  <img src={previewUrl} alt={t("Surplus tray", "صورة الطعام")}/>
                  <div className="actions" style={{marginTop: 8}}>
                    <Button type="button" onClick={clearPhoto}><Trash2 size={14}/> {t("Remove image", "حذف الصورة")}</Button>
                  </div>
                </div>
              )}

              {ctx.ai && (
                <div
                  onDragOver={e => { e.preventDefault(); setDragOver(true); }}
                  onDragLeave={() => setDragOver(false)}
                  onDrop={e => { e.preventDefault(); setDragOver(false); handleFile(e.dataTransfer.files?.[0]); }}
                >
                  <div className="note-row">
                    <input value={note} placeholder={t("Or type a quick note (e.g. 2 trays biryani 38 kg at 65°C)…", "أو اكتب ملاحظة سريعة…")} onChange={e => setNote(e.target.value)}/>
                    <Button
                      type="button"
                      className="button"
                      disabled={working || recording || (!file && !sound && !note.trim())}
                      onClick={() => d.lots.some(l => l.name || l.grams) ? setConfirmAnalyze(true) : runAnalyze()}
                    >
                      <Sparkles size={14}/> {working ? t("Extracting…", "جارٍ الاستخراج…") : t("Extract Items", "استخراج الأصناف")}
                    </Button>
                  </div>
                  {analysis?.scene_summary && <small style={{marginTop: 8}}>{analysis.scene_summary}</small>}
                </div>
              )}
            </div>
          )}
        </section>

        {correction && (
          <div className="attention" style={{marginBottom: 20}}>
            <strong>{t("Supervisor note", "ملاحظة المشرف")}</strong>
            <p style={{margin: "4px 0 0"}} dir="auto">{returned?.note || t("Review the items below before resubmitting.", "راجع الأصناف أدناه قبل إعادة الإرسال.")}</p>
          </div>
        )}

        {/* 2. DISTINCT BORDERED DISH CARDS */}
        {d.lots.map((l, i) => {
          const outcome = evaluateLotRouting(l, t);
          const meta = CATEGORY_META[l.category] || CATEGORY_META.prepared_meals;
          const ambientLabel = meta.highRisk ? t("6–59° Zone", "٦–٥٩° خطر") : t("Ambient", "عادي");

          return (
            <section className="dish-card" key={l._originalIndex ?? `lot-${i}`}>
              <div className="dish-card-head">
                <div className="bar" style={{gap: 10}}>
                  <span className="dish-index">{t("Dish", "صنف")} {i + 1}</span>
                  <span style={{fontSize: 13, fontWeight: 500, color: "var(--secondary)"}}>
                    {l.name.trim() || t("New item", "صنف جديد")} {Number(l.grams) > 0 ? `· ${kg(l.grams)} ${t("kg", "كغ")}` : ""}
                  </span>
                </div>

                <div className="bar" style={{gap: 12}}>
                  {outcome ? (
                    <span className={`pill ${outcome.donate ? "ok" : "warn"}`}>
                      <i className={`dot ${outcome.donate ? "ok" : "warn"}`}/>
                      {outcome.label}
                    </span>
                  ) : (
                    <small style={{margin: 0}}>{t("Enter dish & weight", "أدخل الصنف والوزن")}</small>
                  )}

                  {d.lots.length > 1 && (
                    <Button type="button" className="btn-ghost" style={{minHeight: 30, padding: "4px 8px"}} onClick={() => { if (correction) setRemoved([...removed, l]); patch({lots: d.lots.filter((_, j) => j !== i)}); }}>
                      {t("Remove", "إزالة")}
                    </Button>
                  )}
                </div>
              </div>

              <div className="dish-card-body">
                {/* Row 1: Dish Name + Category + Weight */}
                <div className="dish-top-grid">
                  <div>
                    <label htmlFor={`dish-name-${i}`}>{t("Dish name", "اسم الصنف")}</label>
                    <input
                      id={`dish-name-${i}`}
                      required
                      aria-invalid={l._touched && !l.name.trim()}
                      value={l.name}
                      placeholder={t("e.g. Vegetable Biryani", "مثال: برياني خضار")}
                      onChange={e => edit(i, {name: e.target.value})}
                    />
                  </div>

                  <div>
                    <label htmlFor={`dish-cat-${i}`}>{t("Category", "الفئة")}</label>
                    <select id={`dish-cat-${i}`} value={l.category} onChange={e => changeCategory(i, e.target.value)}>
                      {Object.entries(CATEGORY_META).map(([val, m]) => (
                        <option key={val} value={val}>{t(m.en, m.ar)}</option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label htmlFor={`dish-kg-${i}`}>{t("Weight (kg)", "الوزن (كغ)")}</label>
                    <input
                      id={`dish-kg-${i}`}
                      type="number"
                      required
                      min={0.001}
                      max={10000}
                      step="any"
                      aria-invalid={l._touched && !(Number(l.grams) > 0)}
                      placeholder="0"
                      value={l.grams === "" ? "" : l.grams / 1000}
                      onChange={e => edit(i, {grams: e.target.value === "" ? "" : Math.round(Number(e.target.value) * 1000), _aiWeight: false})}
                    />
                  </div>
                </div>

                {/* Row 2: Temperature (Honest Presets + Synced Exact °C) + Time Held + Packaging */}
                <div className="dish-cond-row">
                  <div>
                    <span className="strip-label">{t("Measured temperature", "درجة الحرارة المقاسة")}</span>
                    <div className="bar" style={{justifyContent: "flex-start", gap: 8}}>
                      <div className="segmented" role="group" aria-label={t("Temperature band", "نطاق الحرارة")}>
                        <button type="button" aria-pressed={l.tempBand === "hot"} onClick={() => setTempBand(i, "hot")}>{t("Hot ≥60°", "ساخن ≥٦٠°")}</button>
                        <button type="button" aria-pressed={l.tempBand === "chilled"} onClick={() => setTempBand(i, "chilled")}>{t("Chilled ≤5°", "مبرد ≤٥°")}</button>
                        <button type="button" aria-pressed={l.tempBand === "ambient"} onClick={() => setTempBand(i, "ambient")}>{ambientLabel}</button>
                        <button type="button" aria-pressed={l.tempBand === "frozen"} onClick={() => setTempBand(i, "frozen")}>{t("Frozen ≤0°", "مجمد ≤٠°")}</button>
                      </div>
                      <label className="inline-num" style={{fontSize: 12.5}}>
                        <input
                          type="number"
                          step="any"
                          min={-80}
                          max={150}
                          style={{width: 78, minHeight: 36, padding: "5px 8px"}}
                          aria-label={t("Exact °C", "الحرارة الدقيقة")}
                          value={l.temp ?? ""}
                          onChange={e => setExactTemp(i, e.target.value)}
                        />
                        <span style={{color: "var(--muted)"}}>°C</span>
                      </label>
                    </div>
                  </div>

                  <div className="bar" style={{justifyContent: "flex-start", gap: 16}}>
                    <div>
                      <span className="strip-label">{t("Time held", "مدة الحفظ")}</span>
                      <div className="segmented" role="group" aria-label={t("Time held", "مدة الحفظ")}>
                        {HOURS_BANDS.map(([bandKey, hrs, en, ar]) => (
                          <button key={bandKey} type="button" aria-pressed={l.hoursBand === bandKey} onClick={() => setHoursBand(i, bandKey, hrs)}>
                            {t(en, ar)}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div>
                      <span className="strip-label">{t("Packaging", "التغليف")}</span>
                      <div className="segmented" role="group" aria-label={t("Packaging", "التغليف")}>
                        {[["sealed", "Sealed", "محكم"], ["covered", "Covered", "مغطى"], ["open", "Open", "مفتوح"]].map(([val, en, ar]) => (
                          <button key={val} type="button" aria-pressed={l.packaging === val} onClick={() => edit(i, {packaging: val})}>
                            {t(en, ar)}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Row 3: 1-Line Logical Allergen & Dietary Bar */}
                <div className="dish-allergen-row">
                  <div className="chip-row" style={{marginTop: 0}}>
                    <span style={{fontSize: 12.5, fontWeight: 500, color: "var(--secondary)", marginInlineEnd: 4}}>
                      {t("Allergens:", "الحساسية:")}
                    </span>
                    <button
                      type="button"
                      className={"chip" + (l.allergen_status === "none" ? " active" : "")}
                      aria-pressed={l.allergen_status === "none"}
                      onClick={() => selectAllergenNone(i)}
                    >
                      {t("None", "لا يوجد")}
                    </button>
                    {COMMON_ALLERGENS.map(a => {
                      const active = (l.allergens || []).includes(a);
                      return (
                        <button
                          key={a}
                          type="button"
                          className={"chip" + (active ? " active" : "")}
                          aria-pressed={active}
                          onClick={() => toggleSpecificAllergen(i, a)}
                        >
                          {foodLabel(a, t)}
                        </button>
                      );
                    })}
                    <button
                      type="button"
                      className={"chip" + (l.allergen_status === "unknown" ? " active warn" : "")}
                      aria-pressed={l.allergen_status === "unknown"}
                      onClick={() => selectAllergenUnknown(i)}
                    >
                      {t("Not sure", "غير متأكد")}
                    </button>
                  </div>

                  <div className="bar" style={{gap: 16}}>
                    <label className="tick" style={{margin: 0, fontSize: 13}}>
                      <input type="checkbox" checked={l.halal} onChange={e => edit(i, {halal: e.target.checked})}/>
                      <span>{t("Halal", "حلال")}</span>
                    </label>
                    <label className="tick" style={{margin: 0, fontSize: 13}}>
                      <input type="checkbox" checked={l.vegetarian} onChange={e => edit(i, {vegetarian: e.target.checked})}/>
                      <span>{t("Vegetarian", "نباتي")}</span>
                    </label>
                    <label className="tick" style={{margin: 0, fontSize: 13}}>
                      <input type="checkbox" checked={l.expired === false} onChange={e => edit(i, {expired: !e.target.checked})}/>
                      <span>{t("In date", "ضمن الصلاحية")}</span>
                    </label>
                  </div>
                </div>
              </div>
            </section>
          );
        })}

        {/* Always-Enabled Add Another Dish Button */}
        <Button
          type="button"
          className="add-dish-btn"
          disabled={d.lots.length >= 30}
          onClick={() => {
            const nextIdx = d.lots.length;
            patch({lots: [...d.lots, makeLot(activeKitchenObj)]});
            requestAnimationFrame(() => document.getElementById(`dish-name-${nextIdx}`)?.focus());
          }}
        >
          <Plus size={15}/> {t("Add Another Dish", "إضافة صنف آخر")}
        </Button>

        {/* 3. LOGICAL SPLIT SUMMARY & SINGLE SIGN-OFF FOOTER */}
        <section style={{padding: "20px 26px", marginTop: 20}}>
          <div className="bar" style={{paddingBottom: 14, marginBottom: 14, borderBottom: "1px solid var(--line)", fontSize: 13}}>
            <span style={{color: "var(--secondary)", fontWeight: 500}}>{t("Routing summary", "ملخص التوجيه")}</span>
            <div className="bar" style={{gap: 16}}>
              <span className="lot-status-inline" style={{color: "var(--ok-ink)"}}>
                <i className="dot ok"/> {kg(donateGrams)} {t("kg Charity Donation", "كغ تبرع خيري")}
              </span>
              {otherGrams > 0 && (
                <span className="lot-status-inline" style={{color: "var(--warn)"}}>
                  <i className="dot warn"/> {kg(otherGrams)} {t("kg Compost / Review", "كغ تسميد / مراجعة")}
                </span>
              )}
            </div>
          </div>

          <div className="bar">
            <div>
              <label className="tick" style={{margin: 0}}>
                <input id="global-verify-check" type="checkbox" checked={globalVerified} onChange={e => { setGlobalVerified(e.target.checked); setFormError(""); }}/>
                <span>{t("I confirm weights, temperatures, in-date status, and allergens", "أؤكد الأوزان والحرارة والصلاحية ومسببات الحساسية")}</span>
              </label>
              {w.settings?.auto_approve_eligible !== false && (
                <label className="tick" style={{margin: "8px 0 0", fontSize: 13, color: "var(--secondary)"}}>
                  <input type="checkbox" checked={autoRelease} onChange={e => setAutoRelease(e.target.checked)}/>
                  <span>{t("Auto-release eligible items immediately (≤100 kg)", "إفراج تلقائي فوري للأصناف المؤهلة (≤١٠٠ كغ)")}</span>
                </label>
              )}
              {formError && <p role="alert" style={{color: "var(--danger)", fontSize: 13, margin: "8px 0 0"}}>{formError}</p>}
            </div>

            <Button type="submit" aria-busy={ctx.busy} className="button" style={{padding: "10px 22px", minHeight: 42}} disabled={working || recording || ctx.busy}>
              {ctx.busy
                ? t("Submitting…", "جارٍ الإرسال…")
                : correction
                  ? `${t("Review Changes", "مراجعة التعديلات")} · ${kg(totalGrams)} ${t("kg", "كغ")}`
                  : `${t("Submit", "إرسال")} ${d.lots.length} ${d.lots.length === 1 ? t("Dish", "صنف") : t("Dishes", "أصناف")} · ${kg(totalGrams)} ${t("kg", "كغ")}`}
            </Button>
          </div>
        </section>

      </form>

      <ConfirmDialog
        open={confirmAnalyze}
        onClose={() => setConfirmAnalyze(false)}
        onConfirm={runAnalyze}
        title={t("Replace current dishes?", "استبدال الأصناف الحالية؟")}
        message={t("Extracting from the photo/note will replace the dishes currently entered.", "سيستبدل الاستخراج الأصناف المدخلة حالياً.")}
        confirmLabel={t("Replace dishes", "استبدال")}
        cancelLabel={t("Cancel", "إلغاء")}
      />

      <Modal open={!!reviewOffer} onClose={() => setReviewOffer(null)} title={t("Review changes", "مراجعة التعديلات")}>
        {reviewOffer && (
          <>
            <strong>{reviewOffer.site} · {reviewOffer.minutes} {t("min", "د")}</strong>
            {reviewOffer.lots.map((l, i) => <div className="outcome-line" key={i}><span>{l.name}</span><strong>{kg(l.grams)} {t("kg", "كغ")}</strong></div>)}
            <div className="modal-actions">
              <Button type="button" onClick={() => setReviewOffer(null)}>{t("Back", "رجوع")}</Button>
              <Button type="button" className="button" onClick={() => save(reviewOffer)}>{t("Resubmit", "إعادة الإرسال")}</Button>
            </div>
          </>
        )}
      </Modal>

      <Modal open={posOpen} onClose={() => setPosOpen(false)} title={t("Import POS JSON", "استيراد نقاط البيع")}>
        <form noValidate onSubmit={importPos}>
          <label htmlFor="pos-json">{t("Paste near_expiry_items JSON", "ألصق بيانات JSON")}</label>
          <textarea id="pos-json" rows={5} required value={posText} onChange={e => { setPosError(""); setPosText(e.target.value); }}/>
          {posError && <p role="alert" style={{color: "var(--danger)"}}>{posError}</p>}
          <div className="modal-actions">
            <Button type="button" onClick={() => setPosOpen(false)}>{t("Cancel", "إلغاء")}</Button>
            <Button type="submit" className="button">{t("Import", "استيراد")}</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
