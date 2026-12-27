"use client";
import {useState, useRef, useEffect} from "react";
import {Plus, Mic, Trash2, Camera, Upload, Sparkles, ShieldAlert, CheckCircle2, FileJson, ChevronDown} from "lucide-react";
import {draftKey} from "./IntakeStatus";
import {Declaration} from "./KitchenChecks";
import {Measurement} from "./Measurement";
import {Button} from "./ui/button";
import {foodLabel} from "./foodLabels";
import {api, kg, money} from "./workspaceApi";
import {Modal, ConfirmDialog} from "./Modal";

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
const WINDOW_PRESETS = [30, 45, 60, 120];
const HIGH_RISK_CATS = new Set(["prepared_meals", "protein_meat", "seafood", "dairy"]);

function previewSafetyIssues(l, t = en => en) {
  const issues = [];
  const temp = l.temp === "" || l.temp == null ? null : Number(l.temp);
  const hours = l.hours === "" || l.hours == null ? null : Number(l.hours);
  if (temp === null) issues.push(foodLabel("missing_temp", t, "Enter measured °C"));
  if (hours === null) issues.push(foodLabel("missing_hours", t, "Enter hours held"));
  if (HIGH_RISK_CATS.has(l.category) && temp !== null && temp > 5 && temp < 60) {
    issues.push(foodLabel("danger_zone", t, `${temp} °C is in 5–60 °C danger zone`));
  }
  if (!["sealed", "covered"].includes(l.packaging)) {
    issues.push(foodLabel("packaging", t, "Switch packaging to Covered or Sealed"));
  }
  if (l.expired === true) issues.push(foodLabel("expired", t, "Marked expired — compost/processing only"));
  else if (l.expired === null) issues.push(foodLabel("expiry_unknown", t, "Confirm use-by status"));
  if (l.allergen_status === "unknown") issues.push(t("Allergens unknown", "مسببات الحساسية غير معروفة"));
  if (!l.checked) issues.push(foodLabel("unchecked", t, "Confirm verification"));
  return issues;
}

const makeLot = () => ({
  name: "",
  grams: "",
  category: "prepared_meals",
  hours: "",
  temp: "",
  expired: false,
  packaging: "sealed",
  allergens: [],
  checked: false,
  allergen_status: "none",
  halal: true,
  vegetarian: false,
  resale: false,
  _aiWeight: false,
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
    lots: [makeLot()],
  });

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
  const [captureOpen, setCaptureOpen] = useState(false);
  const [analysis, setAnalysis] = useState(null);
  const [dragOver, setDragOver] = useState(false);
  const [posOpen, setPosOpen] = useState(false);
  const [posError, setPosError] = useState("");
  const [posText, setPosText] = useState("");
  const [customAllergen, setCustomAllergen] = useState({});
  const [autoRelease, setAutoRelease] = useState(false);
  const [confirmAnalyze, setConfirmAnalyze] = useState(false);

  const fileInput = useRef(null);
  const cameraInput = useRef(null);
  const rec = useRef(null);
  const key = draftKey(w, false) + (correction?.id || "");
  const dirty = !!(note.trim() || file || sound || d.photo_url || d.lots.some(l => l.name.trim() || l.grams || l.temp !== "" || l.hours !== ""));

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
          allergen_status: l.allergen_status || (l.allergens.length ? "listed" : "none"),
          _originalIndex: i,
          temp: l.temp ?? "",
          hours: l.hours ?? "",
          _aiWeight: false,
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
    const reset = Object.keys(v).some(k => !["checked", "_aiWeight"].includes(k));
    if (v.allergens) v = {...v, allergen_status: v.allergens.length ? "listed" : "none"};
    set(prev => ({...prev, lots: prev.lots.map((l, j) => i === j ? {...l, ...(reset ? {checked: false} : {}), ...v} : l)}));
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
    setCaptureOpen(true);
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
        setCaptureOpen(true);
      };
      r.start();
      setRecording(true);
      setCaptureOpen(true);
      setTimeout(() => { if (r.state === "recording") r.stop(); }, 30000);
    } catch {
      setError(t("Microphone unavailable. Type a short note instead.", "الميكروفون غير متاح."));
    }
  }

  function applyAnalysis(res) {
    const mapped = (res.trays || []).map(x => ({
      ...makeLot(),
      name: x.name || x.dish || "",
      category: x.category || "prepared_meals",
      grams: x.weight_kg ? Math.round(1000 * x.weight_kg) : "",
      temp: x.temp_c ?? x.hold_temp_c ?? "",
      hours: x.hours_held ?? "",
      packaging: x.packaging || "sealed",
      expired: x.expired ?? false,
      allergens: x.allergens || [],
      allergen_status: x.allergens?.length ? "listed" : "none",
      _aiWeight: x.weight_kg == null,
    }));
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
      patch({
        lots: rows.map(x => ({
          ...makeLot(),
          name: x.dish,
          grams: Math.round(1000 * x.weight_kg),
          temp: x.hold_temp_c ?? x.temp_c ?? "",
          hours: x.hours_held ?? "",
          allergens: x.allergens || [],
          allergen_status: x.allergens?.length ? "listed" : "none",
        })),
      });
      clearPhoto();
      setPosOpen(false); setPosText(""); setPosError("");
    } catch {
      setPosError(t("Check JSON format: include near_expiry_items with dish and positive weight_kg.", "تحقق من صيغة JSON."));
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
    const selectedKitchen = kitchenId !== "custom" ? (kitchens.find(k => k.id === kitchenId) || defaultKitchen) : null;
    const site = (selectedKitchen ? selectedKitchen.name : d.site || "").trim().slice(0, 120);
    const lat = Number(selectedKitchen ? selectedKitchen.lat : d.lat);
    const lng = Number(selectedKitchen ? selectedKitchen.lng : d.lng);
    const budget = Math.max(0, Math.round(Number(selectedKitchen ? selectedKitchen.budget : d.budget)));
    const minutes = Math.max(1, Math.min(1440, Math.round(Number(d.minutes) || selectedKitchen?.minutes || 45)));

    if (d.lots.some(l => l._aiWeight || !(Number(l.grams) > 0))) {
      setError(t("Enter a measured weight for every item.", "أدخل الوزن المقاس لكل صنف.")); return;
    }
    if (d.lots.some(l => !l.name.trim() || !l.allergen_status)) {
      setError(t("Enter a dish name and confirm allergens for each item.", "أدخل اسم كل صنف وأكّد الحساسية.")); return;
    }
    const offer = {
      site, lat, lng, minutes, budget,
      photo_url: String(d.photo_url || "").slice(0, 1100),
      analysis_summary: String(d.analysis_summary || "").slice(0, 950),
      lots: d.lots.map(l => ({
        name: String(l.name || "").trim().slice(0, 100),
        category: CATEGORIES.some(([c]) => c === l.category) ? l.category : "prepared_meals",
        grams: Math.max(1, Math.round(Number(l.grams))),
        temp: l.temp === "" || l.temp == null ? null : Number(l.temp),
        hours: l.hours === "" || l.hours == null ? null : Number(l.hours),
        packaging: ["sealed", "covered", "open", "unknown"].includes(l.packaging) ? l.packaging : "sealed",
        expired: l.expired === true ? true : l.expired === false ? false : null,
        allergens: Array.isArray(l.allergens) ? l.allergens.map(a => String(a).trim()).filter(Boolean) : [],
        allergen_status: l.allergen_status,
        checked: Boolean(l.checked && l.allergen_status !== "unknown"),
        halal: Boolean(l.halal),
        vegetarian: Boolean(l.vegetarian),
        resale: Boolean(l.resale),
      })),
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

  const invalid = d.lots.find(l => !l.name.trim() || !(l.grams > 0) || l.grams > 10000000 || l._aiWeight || !l.allergen_status);
  const totalKg = kg(d.lots.reduce((sum, l) => sum + Number(l.grams || 0), 0));

  return (
    <div className="intake-wrap">
      <div className="page-head">
        <div>
          <h1>{correction ? t("Fix Returned Surplus", "تصحيح الفائض") : t("New Surplus", "فائض جديد")}</h1>
          <small>{d.site || t("Select kitchen", "اختر المطبخ")} · {d.minutes} {t("min pickup window", "دقيقة مهلة الاستلام")}</small>
        </div>

        <div className="bar" style={{gap: 8}}>
          {ctx.ai && (
            <>
              <Button type="button" onClick={() => { setCaptureOpen(true); cameraInput.current?.click(); }}><Camera size={14}/> {t("Photo", "صورة")}</Button>
              <Button type="button" className={recording ? "danger" : ""} onClick={voice}><Mic size={14}/> {recording ? t("Stop", "إيقاف") : t("Voice", "صوت")}</Button>
            </>
          )}
          <Button type="button" onClick={() => setPosOpen(true)}><FileJson size={14}/> {t("POS", "نقاط البيع")}</Button>
        </div>
      </div>

      {correction && (
        <div className="attention" style={{marginBottom: 20}}>
          <strong>{t("Supervisor note", "ملاحظة المشرف")}</strong>
          <p style={{margin: "4px 0 0"}} dir="auto">{returned?.note || t("Review the highlighted items before resubmitting.", "راجع الأصناف قبل إعادة الإرسال.")}</p>
        </div>
      )}

      {/* Hidden inputs for Photo & Camera */}
      <input ref={fileInput} type="file" accept="image/*" className="visually-hidden" onChange={e => handleFile(e.target.files?.[0])}/>
      <input ref={cameraInput} type="file" accept="image/*" capture="environment" className="visually-hidden" onChange={e => handleFile(e.target.files?.[0])}/>

      {ctx.ai && (captureOpen || previewUrl || sound || analysis) && (
        <div className="intake-card">
          <div className="bar" style={{marginBottom: 12}}>
            <strong><Sparkles size={14} style={{verticalAlign: "-2px", marginInlineEnd: 6}}/>{t("Photo / Voice Extraction", "استخراج من الصورة أو الصوت")}</strong>
            <Button type="button" className="btn-ghost" onClick={() => setCaptureOpen(false)}>{t("Hide", "إخفاء")}</Button>
          </div>

          {previewUrl ? (
            <div className="photo-preview" style={{maxWidth: 320, marginBottom: 12}}>
              <img src={previewUrl} alt={t("Surplus tray", "صورة الطعام")}/>
              <div className="actions">
                <Button type="button" onClick={() => fileInput.current?.click()}><Upload size={14}/> {t("Replace", "استبدال")}</Button>
                <Button type="button" onClick={clearPhoto}><Trash2 size={14}/> {t("Remove", "حذف")}</Button>
              </div>
            </div>
          ) : (
            <div
              className={"dropzone" + (dragOver ? " dragover" : "")}
              onDragOver={e => { e.preventDefault(); setDragOver(true); }}
              onDragLeave={() => setDragOver(false)}
              onDrop={e => { e.preventDefault(); setDragOver(false); handleFile(e.dataTransfer.files?.[0]); }}
            >
              <small style={{margin: 0}}>{t("Drop tray photo or choose a file", "اسحب صورة الطعام أو اختر ملفاً")}</small>
              <Button type="button" onClick={() => fileInput.current?.click()}><Upload size={14}/> {t("Choose file", "اختيار ملف")}</Button>
            </div>
          )}

          <div className="note-row" style={{marginTop: 12}}>
            <input value={note} placeholder={t("Optional voice/text note (e.g. 2 trays rice, 66°C, held 1h)", "ملاحظة اختيارية…")} onChange={e => setNote(e.target.value)}/>
            <Button
              type="button"
              className="button"
              disabled={working || recording || (!file && !sound && !note.trim())}
              onClick={() => d.lots.some(l => l.name || l.grams) ? setConfirmAnalyze(true) : runAnalyze()}
            >
              {working ? t("Analyzing…", "جارٍ التحليل…") : t("Extract items", "استخراج الأصناف")}
            </Button>
          </div>
          {analysis?.scene_summary && <small style={{marginTop: 10}}>{analysis.scene_summary}</small>}
        </div>
      )}

      <form onSubmit={submit}>
        {/* Kitchen & Pickup Window Strip */}
        <details className="intake-card" open={kitchenId === "custom"}>
          <summary style={{cursor: "pointer", fontWeight: 500, fontSize: 13.5}}>
            {t("Kitchen & Pickup Window", "المطبخ ومهلة الاستلام")} · <span style={{color: "var(--muted)"}}>{d.site || t("Custom", "مخصص")} · {d.minutes} {t("min", "د")} · {money(d.budget, cur)}</span>
          </summary>
          <div className="fields" style={{marginTop: 16}}>
            <label>
              {t("Kitchen", "المطبخ")}
              <select value={kitchenId} onChange={e => pickKitchen(e.target.value)}>
                {kitchens.map(k => <option key={k.id} value={k.id}>{k.name}</option>)}
                <option value="custom">{t("Other kitchen…", "مطبخ آخر…")}</option>
              </select>
            </label>
            <div>
              <label>{t("Pickup window", "مهلة الاستلام")}</label>
              <div className="chip-row">
                <div className="segmented">
                  {WINDOW_PRESETS.map(m => (
                    <button type="button" key={m} aria-pressed={Number(d.minutes) === m} onClick={() => patch({minutes: m})}>
                      {m >= 60 ? `${m / 60}h` : `${m}m`}
                    </button>
                  ))}
                </div>
                <input className="compact-num" type="number" required min={1} max={1440} value={d.minutes} onChange={e => patch({minutes: e.target.value === "" ? "" : Number(e.target.value)})}/>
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
        </details>

        {/* Spacious Food Lot Cards */}
        {d.lots.map((l, i) => {
          const issues = previewSafetyIssues(l, t);
          return (
            <div className="intake-card" key={l._originalIndex ?? `lot-${i}`}>
              <div className="bar" style={{marginBottom: 14}}>
                <span className="lot-status-inline">
                  <i className={`dot ${issues.length === 0 ? "ok" : "warn"}`}/>
                  {issues.length === 0 ? t("Donate", "مؤهل للتبرع") : t("Check details", "راجع البيانات")}
                </span>
                {d.lots.length > 1 && (
                  <Button type="button" className="btn-ghost" onClick={() => { if (correction) setRemoved([...removed, l]); patch({lots: d.lots.filter((_, j) => j !== i)}); }}>
                    <Trash2 size={14}/> {t("Remove", "إزالة")}
                  </Button>
                )}
              </div>

              <div className="fields">
                <label>
                  {t("Food / Dish", "الصنف")}
                  <input required value={l.name} placeholder={t("e.g. Vegetable Rice", "مثال: أرز بالخضار")} onChange={e => edit(i, {name: e.target.value})}/>
                </label>
                <label>
                  {t("Weight (kg)", "الوزن (كغ)")}
                  <input
                    type="number" required min={0.001} max={10000} step={0.001}
                    value={l.grams === "" ? "" : l.grams / 1000}
                    onChange={e => edit(i, {grams: e.target.value === "" ? "" : Math.round(Number(e.target.value) * 1000), _aiWeight: false})}
                  />
                </label>
              </div>

              <Measurement id={`temp-${i}`} temperature value={l.temp} change={temp => edit(i, {temp, checked: false})} t={t} ar={ctx.ar}/>
              <Measurement id={`hours-${i}`} value={l.hours} change={hours => edit(i, {hours, checked: false})} t={t} ar={ctx.ar}/>

              <div className="quick-strip">
                <div>
                  <span className="strip-label">{t("Packaging", "التغليف")}</span>
                  <div className="segmented">
                    {[["sealed", "Sealed", "محكم"], ["covered", "Covered", "مغطى"], ["open", "Open", "مفتوح"]].map(([val, en, ar]) => (
                      <button type="button" key={val} aria-pressed={l.packaging === val} onClick={() => edit(i, {packaging: val})}>{t(en, ar)}</button>
                    ))}
                  </div>
                </div>
                <div>
                  <span className="strip-label">{t("Dietary", "النظام الغذائي")}</span>
                  <div className="chip-row" style={{marginTop: 0}}>
                    <Button type="button" className={"chip" + (l.halal ? " active" : "")} onClick={() => edit(i, {halal: !l.halal})}>{t("Halal", "حلال")}</Button>
                    <Button type="button" className={"chip" + (l.vegetarian ? " active" : "")} onClick={() => edit(i, {vegetarian: !l.vegetarian})}>{t("Vegetarian", "نباتي")}</Button>
                  </div>
                </div>
              </div>

              <details className="quiet-disclosure" style={{marginTop: 18}}>
                <summary><ChevronDown size={14}/> {t("Category, allergens, expiry & resale", "الفئة والحساسية والصلاحية")}</summary>
                <div className="fields">
                  <label>{t("Category", "الفئة")}
                    <select value={l.category} onChange={e => edit(i, {category: e.target.value})}>
                      {CATEGORIES.map(([val, en, ar]) => <option value={val} key={val}>{t(en, ar)}</option>)}
                    </select>
                  </label>
                  <label>{t("Use-by check", "الصلاحية")}
                    <select value={String(l.expired)} onChange={e => edit(i, {expired: JSON.parse(e.target.value)})}>
                      <option value="false">{t("In date", "صالح")}</option>
                      <option value="null">{t("Unknown", "غير معروف")}</option>
                      <option value="true">{t("Expired", "منتهي")}</option>
                    </select>
                  </label>
                </div>
                <div style={{marginTop: 12}}>
                  <span className="strip-label">{t("Allergens", "مسببات الحساسية")}</span>
                  <div className="chip-row">
                    {(l.allergens || []).map(a => (
                      <Button type="button" key={a} className="chip active warn" onClick={() => toggleAllergen(i, a)}>{foodLabel(a, t)} ×</Button>
                    ))}
                    <select style={{width: 140, margin: 0}} aria-label={t("Add allergen", "إضافة حساسية")} value="" onChange={e => toggleAllergen(i, e.target.value)}>
                      <option disabled value="">{t("+ Allergen", "+ حساسية")}</option>
                      {COMMON_ALLERGENS.filter(a => !l.allergens?.includes(a)).map(a => <option key={a} value={a}>{foodLabel(a, t)}</option>)}
                    </select>
                    <input style={{width: 150, margin: 0}} value={customAllergen[i] || ""} placeholder={t("Other…", "أخرى…")} onChange={e => setCustomAllergen(prev => ({...prev, [i]: e.target.value}))}/>
                    {customAllergen[i] && <Button type="button" onClick={() => addCustomAllergen(i)}>{t("Add", "إضافة")}</Button>}
                  </div>
                </div>
                <Declaration t={t} lot={l} change={v => edit(i, v)}/>
                <label className="tick"><input type="checkbox" checked={l.resale} onChange={e => edit(i, {resale: e.target.checked})}/>{t("Resale authorized", "البيع مصرح")}</label>
              </details>

              <label className="tick" style={{marginTop: 16}}>
                <input type="checkbox" disabled={l.allergen_status === "unknown"} checked={l.checked} onChange={e => edit(i, {checked: e.target.checked})}/>
                <span>{t("I verified temperature, packaging & allergens", "تحققت من الحرارة والتغليف والحساسية")}</span>
              </label>

              {(l.name || l.grams) && (
                <div className={`lot-gate ${issues.length === 0 ? "ok" : "warn"}`}>
                  {issues.length === 0 ? <CheckCircle2 size={15}/> : <ShieldAlert size={15}/>}
                  <span>{issues.length === 0 ? t("Eligible for donation", "مؤهل للتبرع") : issues.join(" · ")}</span>
                </div>
              )}
            </div>
          );
        })}

        {w.settings?.auto_approve_eligible !== false && (
          <label className="tick" style={{margin: "10px 0 6px"}}>
            <input type="checkbox" checked={autoRelease} onChange={e => setAutoRelease(e.target.checked)}/>
            <span>{t("Auto-release eligible batches (≤100 kg)", "إفراج تلقائي للدفعات المؤهلة (≤١٠٠ كغ)")}</span>
          </label>
        )}

        <div className="bar submit-bar">
          <Button type="button" className="btn-ghost" disabled={!!invalid || d.lots.length >= 30} onClick={() => patch({lots: [...d.lots, makeLot()]})}>
            <Plus size={15}/> {t("Add item", "إضافة صنف")}
          </Button>
          <Button type="submit" aria-busy={ctx.busy} className="button" disabled={working || recording || !!invalid || ctx.busy}>
            {ctx.busy ? t("Submitting…", "جارٍ الإرسال…") : `${correction ? t("Review changes", "مراجعة التعديلات") : t("Submit", "إرسال")} ${totalKg} ${t("kg", "كغ")}`}
          </Button>
        </div>
      </form>

      <ConfirmDialog
        open={confirmAnalyze}
        onClose={() => setConfirmAnalyze(false)}
        onConfirm={runAnalyze}
        title={t("Replace current items?", "استبدال الأصناف الحالية؟")}
        message={t("Extracting from the photo/note will replace the items currently entered.", "سيستبدل الاستخراج الأصناف المدخلة حالياً.")}
        confirmLabel={t("Replace items", "استبدال")}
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
