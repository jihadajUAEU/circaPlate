"use client";
import {useState, useRef, useEffect} from "react";
import {
  Plus, Mic, Trash2, Camera, Upload, Sparkles, ShieldAlert,
  CheckCircle2, FileJson, ChevronDown, Clock, Thermometer
} from "lucide-react";
import {foodLabel} from "./foodLabels";
import {api, kg, money} from "./Workspace";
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
const TEMP_PRESETS = [
  {label: "Hot (65°C)", ar: "ساخن (٦٥°)", value: 65},
  {label: "Chilled (4°C)", ar: "مبرد (٤°)", value: 4},
  {label: "Ambient (22°C)", ar: "عادي (٢٢°)", value: 22},
];
const HOUR_PRESETS = [
  {label: "<1h", value: 0.5},
  {label: "1h", value: 1},
  {label: "2h", value: 2},
  {label: "4h", value: 4},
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
  if (!l.checked) issues.push(foodLabel("unchecked", t, "Confirm the verification above"));
  return issues;
}

const makeLot = (kitchen) => ({
  name: "",
  grams: "",
  category: "prepared_meals",
  hours: "",
  temp: "",
  expired: false,
  packaging: "sealed",
  allergens: [],
  checked: false,
  halal: !!kitchen?.halal_default,
  vegetarian: false,
  resale: !!kitchen?.resale_default,
  _aiWeight: false,
});

const makeSample = (kitchen) => ({
  site: kitchen?.name || "Creekside banquet kitchen",
  lat: kitchen?.lat ?? 25.2425,
  lng: kitchen?.lng ?? 55.3412,
  minutes: kitchen?.minutes ?? 40,
  budget: kitchen?.budget ?? 6500,
  photo_url: "",
  analysis_summary: "",
  lots: [
    {...makeLot(kitchen), name: "Vegetable rice", grams: 38000, temp: 67, hours: 1, expired: false, packaging: "sealed", vegetarian: true, halal: true, checked: true},
    {...makeLot(kitchen), name: "Dairy sauce", grams: 4000, category: "dairy", hours: 3, temp: "", expired: null, packaging: "unknown", allergens: ["milk"], checked: false},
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
  const [analysis, setAnalysis] = useState(null);
  const [dragOver, setDragOver] = useState(false);
  const [posOpen, setPosOpen] = useState(false);
  const [posText, setPosText] = useState("");
  const [customAllergen, setCustomAllergen] = useState({});
  const [autoRelease, setAutoRelease] = useState(w.settings?.auto_approve_eligible !== false);

  const fileInput = useRef(null);
  const cameraInput = useRef(null);
  const rec = useRef(null);
  const key = "draft_v2:" + localStorage.getItem("demo") + ":" + w.demo + ":" + (correction?.id || "");

  useEffect(() => {
    const saved = sessionStorage.getItem(key);
    if (correction) {
      const {site, lat, lng, minutes, budget, lots, photo_url = "", analysis_summary = ""} = correction;
      const match = kitchens.find(k => k.name === site);
      setKitchenId(match ? match.id : "custom");
      set({
        site, lat, lng, minutes, budget, photo_url, analysis_summary,
        lots: lots.map(({left, decision, ...l}, i) => ({...l, _originalIndex: i, temp: l.temp ?? "", hours: l.hours ?? "", _aiWeight: false})),
      });
      if (photo_url) setPreviewUrl(photo_url);
    } else if (w.demo && new URLSearchParams(location.search).has("sample")) {
      set(makeSample(defaultKitchen));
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
          set(merged);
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
    if (ready) sessionStorage.setItem(key, JSON.stringify({d, note, kitchenId}));
  }, [ready, d, note, kitchenId]);

  useEffect(() => () => {
    if (previewUrl && previewUrl.startsWith("blob:")) URL.revokeObjectURL(previewUrl);
  }, [previewUrl]);

  function patch(values) { set(prev => ({...prev, ...values})); }
  function edit(i, v) { patch({lots: d.lots.map((l, j) => i === j ? {...l, ...v} : l)}); }

  function pickKitchen(nextId) {
    setKitchenId(nextId);
    if (nextId === "custom") return;
    const k = kitchens.find(x => x.id === nextId);
    if (k) {
      patch({site: k.name, lat: k.lat, lng: k.lng, budget: k.budget, minutes: k.minutes});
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
      const estKg = x.estimated_weight_kg;
      const chosenKg = measuredKg ?? estKg;
      return {
        ...makeLot(activeKitchen),
        name: x.name || x.dish || "",
        category: x.category || "prepared_meals",
        grams: chosenKg ? Math.round(1000 * chosenKg) : "",
        temp: x.temp_c ?? x.hold_temp_c ?? "",
        hours: x.hours_held ?? "",
        packaging: x.packaging && x.packaging !== "unknown" ? x.packaging : "sealed",
        expired: x.expired ?? false,
        allergens: x.allergens || [],
        halal: x.halal_likely != null ? !!x.halal_likely : !!activeKitchen?.halal_default,
        vegetarian: x.vegetarian_likely != null ? !!x.vegetarian_likely : false,
        _aiWeight: measuredKg == null && estKg != null,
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
      if (!Array.isArray(rows) || !rows.length || rows.some(x => typeof x.dish !== "string" || !(x.weight_kg > 0))) {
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
      setPosOpen(false);
      setPosText("");
      setError("");
    } catch (err) {
      setError(err.message);
    }
  }

  function toggleAllergen(i, allergen) {
    const curList = d.lots[i].allergens || [];
    const next = curList.includes(allergen) ? curList.filter(a => a !== allergen) : [...curList, allergen];
    edit(i, {allergens: next});
  }

  function addCustomAllergen(i) {
    const raw = (customAllergen[i] || "").trim().toLowerCase();
    if (!raw) return;
    const curList = d.lots[i].allergens || [];
    if (!curList.includes(raw)) edit(i, {allergens: [...curList, raw]});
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
        checked: Boolean(l.checked),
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

  return <>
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
          <a href={`#lot-${i}`} onClick={() => {document.getElementById(`lot-${i}`).open=true;}}>
            {lot.name} · {kg(lot.grams)} {t("kg","كغ")} ↓
          </a>
          <small>{issues.join(" · ")}</small>
        </div> : null;
      })}
      {removed.map((lot,i) => <div className="bar outcome-line" key={i}>
        <span>{lot.name} · {t("Removed","تمت الإزالة")}</span>
        <button type="button" onClick={() => {
          patch({lots:[...d.lots,lot]});
          setRemoved(removed.filter((_, j) => j !== i));
        }}>{t("Undo","تراجع")}</button>
      </div>)}
    </section>}
    {w.demo && !correction && (
      <div className="bar hint">
        <span/>
        <div className="actions" style={{margin: 0}}>
          <button type="button" onClick={() => setPosOpen(true)}><FileJson size={15}/>{t("POS import","نقاط البيع")}</button>
          <button type="button" onClick={() => { set(makeSample(defaultKitchen)); setAnalysis(null); }}>{t("Load sample","تحميل المثال")}</button>
        </div>
      </div>
    )}

    {ctx.ai === false && !correction && <div className="bar hint">
      <small>{t("Photo and voice analysis unavailable. Enter food details manually.","تحليل الصور والصوت غير متاح. أدخل البيانات يدوياً.")}</small>
      {!w.demo && <button type="button" onClick={() => setPosOpen(true)}>{t("POS import","استيراد من نقاط البيع")}</button>}
    </div>}
    {ctx.ai && <details className="capture-wrap" open={!correction}>
    <summary hidden={!correction}>{t("Update photo or voice notes","تحديث الصورة أو الملاحظات الصوتية")}</summary>
    <section className="capture-card">
      <div className="bar">
        <div>
          <h2><Sparkles size={17} style={{verticalAlign: "-3px", marginInlineEnd: 6}}/>{t("Photo & AI Analysis","تحليل الصورة بالذكاء الاصطناعي")}</h2>
          <small>{t("Upload a tray photo, voice memo, or note to auto-fill lots.","أضف صورة أو صوتاً أو ملاحظة لتعبئة الأصناف تلقائياً.")}</small>
        </div>
        {!w.demo && <button type="button" onClick={() => setPosOpen(true)}><FileJson size={15}/>{t("POS import","نقاط البيع")}</button>}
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
                <span>{analysis?.exif_stripped ? t("EXIF GPS removed","تمت إزالة الموقع") : (file?.name || t("Photo","صورة"))}</span>
                {analysis?.elapsed_ms && <span>{(analysis.elapsed_ms / 1000).toFixed(1)}s</span>}
              </div>
              <div className="actions">
                <button type="button" onClick={() => fileInput.current?.click()}><Upload size={14}/>{t("Replace","استبدال")}</button>
                <button type="button" onClick={clearPhoto}><Trash2 size={14}/>{t("Remove","حذف")}</button>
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
                <button type="button" className="button" onClick={() => cameraInput.current?.click()}><Camera size={15}/>{t("Take photo","التقاط صورة")}</button>
                <button type="button" onClick={() => fileInput.current?.click()}><Upload size={15}/>{t("Choose file","اختيار ملف")}</button>
              </div>
            </div>
          )}

          <div className="capture-note">
            <label htmlFor="ai-note">{t("Note or voice memo","ملاحظة أو صوت")}</label>
            <div className="note-row">
              <input
                id="ai-note"
                value={note}
                placeholder={t("e.g. 2 pans chicken biryani, 66°C, held 1h","مثال: صينيتان برياني دجاج، ٦٦°، منذ ساعة")}
                onChange={e => setNote(e.target.value)}
              />
              <button type="button" className={recording ? "button danger" : ""} onClick={voice}>
                <Mic size={16}/>{recording ? t("Stop","إيقاف") : sound ? t("Recorded","مسجّل") : t("Voice","صوت")}
              </button>
            </div>
          </div>

          <div className="actions">
            <button type="button" className="button" disabled={working || recording || (!file && !sound && !note.trim())} onClick={analyze}>
              <Sparkles size={16}/>{working ? t("Analyzing…","جارٍ التحليل…") : t("Analyze & show details","تحليل وعرض التفاصيل")}
            </button>
          </div>
        </div>

        {/* Right: Structured AI Visual Analysis Details */}
        {analysis && (
          <div className="analysis-panel" aria-live="polite">
            <div className="bar">
              <h3>{t("Visual analysis","التحليل البصري")}</h3>
              <button type="button" onClick={() => applyAnalysis(analysis)}>{t("Re-apply","إعادة التطبيق")}</button>
            </div>
            {analysis.scene_summary && <p className="scene-summary">{analysis.scene_summary}</p>}
            {analysis.transcript && <p className="scene-meta"><b>{t("Voice:","الصوت:")}</b> {analysis.transcript}</p>}
            {analysis.image_quality_notes && <small>{analysis.image_quality_notes}</small>}

            <div className="detected-list">
              {(analysis.trays || []).map((item, idx) => (
                <div className="detected-item" key={idx}>
                  <div className="bar">
                    <b>{item.name}</b>
                    <span className="pill">{Math.round((item.confidence ?? 0.85) * 100)}%</span>
                  </div>
                  <div className="pill-row">
                    <span className="pill subtle">{item.category?.replace("_", " ")}</span>
                    {item.weight_kg != null
                      ? <span className="pill ok">{item.weight_kg} kg</span>
                      : item.estimated_weight_kg != null && <span className="pill warn">~{item.estimated_weight_kg} kg ({t("est.","تقدير")})</span>}
                    {item.estimated_portions != null && <span className="pill subtle">~{item.estimated_portions} {t("portions","وجبة")}</span>}
                    <span className="pill subtle">{item.packaging}{item.container_description && item.container_description.toLowerCase() !== "unknown" ? ` · ${item.container_description}` : ""}</span>
                    {item.halal_likely && <span className="pill ok">Halal</span>}
                    {item.vegetarian_likely && <span className="pill ok">Vegetarian</span>}
                  </div>
                  {item.allergens?.length > 0 && (
                    <small><b>{t("Allergens:","الحساسية:")}</b> {item.allergens.map(a => foodLabel(a,t)).join(t(", ","، "))}</small>
                  )}
                  {item.freshness_notes && <small>{item.freshness_notes}</small>}
                  {item.safety_flags?.length > 0 && (
                    <ul className="safety-flags">
                      {item.safety_flags.map((flag, fi) => <li key={fi}><ShieldAlert size={13}/>{flag}</li>)}
                    </ul>
                  )}
                </div>
              ))}
            </div>
            <small className="verify-note"><CheckCircle2 size={13}/> {t("Pre-filled below — verify weight, °C, and packaging.","تم التعبئة أدناه — تحقق من الوزن والحرارة والتغليف.")}</small>
          </div>
        )}
      </div>
    </section>

    </details>}
    <form onSubmit={submit}>
      <details className="kitchen-details" open={!correction}>
        <summary hidden={!correction}>{d.site} · {d.minutes} {t("min","دقيقة")}</summary>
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
                <button type="button" key={m} className={"chip" + (Number(d.minutes) === m ? " active" : "")} onClick={() => patch({minutes: m})}>
                  {m >= 60 ? m/60 + t("h"," س") : m + t("m"," د")}
                </button>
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
      {d.lots.map((l, i) => (
        <section key={l._originalIndex ?? `new-${i}`} className="lot-card">
          <details id={`lot-${i}`} open={!correction || l._originalIndex == null || !correction.eligible[l._originalIndex]}>
          <summary hidden={!correction} className="section-title">
            {l.name || t("New lot","صنف جديد")} · {kg(l.grams)} {t("kg","كغ")}
            <span className={"pill " + (previewSafetyIssues(l).length ? "warn":"ok")}>
              {previewSafetyIssues(l).length ? t("Check details","راجع البيانات") : t("Eligible","مؤهل")}
            </span>
          </summary>
          <div className="bar">
            <h2>{t("Lot","صنف")} {i + 1} {l._aiWeight && <span className="pill warn">{t("AI estimate — verify","تقدير — تحقق")}</span>}</h2>
            {d.lots.length > 1 && <button type="button" aria-label={t("Remove lot","إزالة الصنف")} onClick={() => {
              if (correction) setRemoved([...removed,l]);
              patch({lots: d.lots.filter((_, j) => j !== i)});
            }}><Trash2 size={16}/>{correction && t("Remove from offer","إزالة من العرض")}</button>}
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
            <div>
              <label htmlFor={`temp-${i}`}><Thermometer size={14} style={{verticalAlign: "-2px", marginInlineEnd: 3}}/>{t("Measured °C","الحرارة °م")}</label>
              <div className="chip-row">
                {TEMP_PRESETS.map(p => (
                  <button type="button" key={p.value} className={"chip" + (Number(l.temp) === p.value ? " active" : "")} onClick={() => edit(i, {temp: p.value})}>
                    {t(p.label, p.ar)}
                  </button>
                ))}
                <input id={`temp-${i}`} className="compact-num" type="number" min={-80} max={150} step={0.1} placeholder="°C" value={l.temp} onChange={e => edit(i, {temp: e.target.value === "" ? "" : Number(e.target.value)})}/>
              </div>
            </div>
            <div>
              <label htmlFor={`hours-${i}`}>{t("Hours held","ساعات الحفظ")}</label>
              <div className="chip-row">
                {HOUR_PRESETS.map(p => (
                  <button type="button" key={p.value} className={"chip" + (Number(l.hours) === p.value ? " active" : "")} onClick={() => edit(i, {hours: p.value})}>
                    {t(p.label,p.label.replace("h"," س"))}
                  </button>
                ))}
                <input id={`hours-${i}`} className="compact-num" type="number" min={0} max={10000} step={0.1} placeholder={t("h","س")} value={l.hours} onChange={e => edit(i, {hours: e.target.value === "" ? "" : Number(e.target.value)})}/>
              </div>
            </div>
          </div>

          {/* Quick Packaging & Dietary Toggles */}
          <div className="quick-strip">
            <div>
              <span className="strip-label">{t("Packaging","التغليف")}</span>
              <div className="chip-row">
                {[["sealed","Sealed","محكم"],["covered","Covered","مغطى"],["open","Open","مفتوح"]].map(([val, en, ar]) => (
                  <button type="button" key={val} className={"chip" + (l.packaging === val ? " active" : "")} onClick={() => edit(i, {packaging: val})}>{t(en, ar)}</button>
                ))}
              </div>
            </div>
            <div>
              <span className="strip-label">{t("Dietary","النظام الغذائي")}</span>
              <div className="chip-row">
                <button type="button" className={"chip" + (l.halal ? " active" : "")} onClick={() => edit(i, {halal: !l.halal})}>{t("Halal","حلال")}</button>
                <button type="button" className={"chip" + (l.vegetarian ? " active" : "")} onClick={() => edit(i, {vegetarian: !l.vegetarian})}>{t("Vegetarian","نباتي")}</button>
              </div>
            </div>
            <div>
              <span className="strip-label">{t("Allergens","مسببات الحساسية")}</span>
              <div className="chip-row">
                {COMMON_ALLERGENS.map(a => (
                  <button type="button" key={a} className={"chip" + ((l.allergens || []).includes(a) ? " active warn" : "")} onClick={() => toggleAllergen(i, a)}>{foodLabel(a,t)}</button>
                ))}
                {(l.allergens || []).filter(a => !COMMON_ALLERGENS.includes(a)).map(a => (
                  <button type="button" key={a} className="chip active warn" onClick={() => toggleAllergen(i, a)}>{a} ×</button>
                ))}
              </div>
            </div>
          </div>

          {/* Progressive Disclosure for Secondary Details */}
          <details className="more-details">
            <summary><ChevronDown size={15}/> {t("More options (category, expiry, resale)","خيارات إضافية (الفئة، الصلاحية، البيع)")}</summary>
            <div className="fields">
              <label>{t("Category","الفئة")}
                <select value={l.category} onChange={e => edit(i, {category: e.target.value})}>
                  {CATEGORIES.map(([val, en, ar]) => <option value={val} key={val}>{t(en, ar)}</option>)}
                </select>
              </label>
              <label>{t("Use-by check","الصلاحية")}
                <select value={String(l.expired)} onChange={e => edit(i, {expired: JSON.parse(e.target.value)})}>
                  <option value="false">{t("In date","صالح")}</option>
                  <option value="null">{t("Unknown","غير معروف")}</option>
                  <option value="true">{t("Expired","منتهي")}</option>
                </select>
              </label>
              <div>
                <label htmlFor={`custom-all-${i}`}>{t("Other allergen","حساسية أخرى")}</label>
                <div className="note-row">
                  <input id={`custom-all-${i}`} value={customAllergen[i] || ""} placeholder={t("e.g. mustard","مثال: الخردل")} onChange={e => setCustomAllergen(prev => ({...prev, [i]: e.target.value}))}/>
                  <button type="button" onClick={() => addCustomAllergen(i)}>{t("Add","إضافة")}</button>
                </div>
              </div>
            </div>
            <label className="tick"><input type="checkbox" checked={l.resale} onChange={e => edit(i, {resale: e.target.checked})}/>{t("Resale authorized","البيع مصرح")}</label>
          </details>

          <label className="tick confirm-check">
            <input type="checkbox" checked={l.checked} onChange={e => edit(i, {checked: e.target.checked})}/>
            {t("Temperature, packaging & allergens verified","تم التحقق من الحرارة والتغليف والحساسية")}
          </label>

          {(() => {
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

      {w.settings?.auto_approve_eligible !== false && (() => {
        const totalGrams = d.lots.reduce((sum, l) => sum + (Number(l.grams) || 0), 0);
        const allEligible = d.lots.every(l => previewSafetyIssues(l).length === 0) && totalGrams > 0 && totalGrams <= 100000;
        return (
          <section className="agent-auto-box">
            <label className="tick" style={{margin: 0}}>
              <input type="checkbox" checked={autoRelease} onChange={e => setAutoRelease(e.target.checked)}/>
              <b>{t("Food Safety Agent: Auto-release & match if eligible (≤100 kg)","وكيل سلامة الغذاء: الإفراج التلقائي والتخصيص عند الأهلية (≤١٠٠ كغ)")}</b>
            </label>
            <small>
              {!autoRelease
                ? t("Manual supervisor review required.","سيتم إرساله لمراجعة المشرف يدوياً.")
                : allEligible
                  ? t("All lots pass HACCP checks — Safety Agent will release and match recipients immediately.","جميع الأصناف مطابقة — سيفرج عنها الوكيل ويخصص الشركاء فوراً.")
                  : totalGrams > 100000
                    ? t("Batch exceeds 100 kg — will pause for human supervisor approval.","تتجاوز الدفعة ١٠٠ كغ — ستتوقف لموافقة المشرف.")
                    : t("Some lots have pending checks — will pause for supervisor review.","بعض الأصناف غير مكتملة — ستتوقف لمراجعة المشرف.")}
            </small>
          </section>
        );
      })()}

      <div className="bar">
        <button type="button" onClick={() => patch({lots: [...d.lots, makeLot(kitchens.find(k => k.id === kitchenId) || defaultKitchen)]})}>
          <Plus size={16}/>{t("Add lot","إضافة صنف")}
        </button>
        <button type="submit" className="button" disabled={working || recording}>
          {(() => {
            const totalGrams = d.lots.reduce((sum, l) => sum + (Number(l.grams) || 0), 0);
            const willAuto = autoRelease && w.settings?.auto_approve_eligible !== false && d.lots.every(l => previewSafetyIssues(l).length === 0) && totalGrams > 0 && totalGrams <= 100000;
            if (correction) return t("Review changes","مراجعة التعديلات");
            return willAuto ? t("Submit & auto-release","إرسال وإفراج تلقائي") : t("Submit for safety review","إرسال لمراجعة السلامة");
          })()}
        </button>
      </div>
    </form>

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
            <button type="button" onClick={() => setReviewOffer(null)}>{t("Back","رجوع")}</button>
            <button type="button" className="button" onClick={() => save(reviewOffer)}>
              {immediate ? t("Resubmit & auto-release","إعادة إرسال وإفراج تلقائي") : t("Resubmit for review","إعادة إرسال للمراجعة")}
            </button>
          </div>
        </>;
      })()}
    </Modal>
    <Modal open={posOpen} onClose={() => setPosOpen(false)} title={t("Import from POS JSON","استيراد من نقاط البيع")}>
      <form onSubmit={importPos}>
        <label htmlFor="pos-json">{t("Paste POS payload with near_expiry_items","ألصق بيانات JSON")}</label>
        <textarea id="pos-json" rows={6} required placeholder='{"near_expiry_items":[{"dish":"Vegetable rice","weight_kg":12}]}' value={posText} onChange={e => setPosText(e.target.value)}/>
        <div className="modal-actions">
          <button type="button" onClick={() => setPosOpen(false)}>{t("Cancel","إلغاء")}</button>
          <button type="submit" className="button">{t("Load lots","تحميل الأصناف")}</button>
        </div>
      </form>
    </Modal>
  </>;
}
