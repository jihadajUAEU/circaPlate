"use client";
import { useState, useRef, useEffect } from "react";
import { Plus, Trash2 } from "lucide-react";
import { draftKey } from "./IntakeStatus";
import { Button } from "./ui/button";
import { foodLabel } from "./foodLabels";
import { api, kg, money } from "./workspaceApi";
import {DietNote} from "./Dietary";
import {usePreview, MatchHint} from "./Matching";
import Photos from "./Photos";
import { Modal } from "./Modal";
import { inferDish, safetyLight } from "./inference";

const COMMON_ALLERGENS = ["milk", "gluten", "nuts", "eggs", "soy", "fish", "shellfish", "sesame"];

const CATEGORY_META = {
  prepared_meals: { en: "Prepared Meal", ar: "وجبة جاهزة", highRisk: true },
  protein_meat: { en: "Meat & Poultry", ar: "لحوم ودواجن", highRisk: true },
  seafood: { en: "Seafood", ar: "بحريات", highRisk: true },
  dairy: { en: "Dairy", ar: "ألبان", highRisk: true },
  bakery: { en: "Bakery & Pastry", ar: "مخبوزات", highRisk: false },
  produce: { en: "Fresh Produce", ar: "خضار وفواكه", highRisk: false },
  beverages: { en: "Beverages", ar: "مشروبات", highRisk: false },
};

const WINDOW_PRESETS = [30, 45, 60, 120];

const makeLot = (kitchen) => ({
  id: crypto.randomUUID(),
  name: "",
  category: "",
  grams: "",
  temp: "",
  hours: "",
  packaging: "",
  expired: null,
  useby_at: "",
  allergens: [],
  allergen_status: "",
  halal: false,
  vegetarian: false,
  resale: !!kitchen?.resale_default,
});

import {destination, labelFor, RouteChoice} from "./Destinations";

function problems(l) {
  const issues = {};
  const number = (key, min, max) => {
    const v = l[key];
    if (v === "" || v == null) issues[key] = "missing";
    else if (!Number.isFinite(+v) || v < min || v > max) issues[key] = "invalid";
  };
  if (!l.name.trim()) issues.name = "missing";
  if (!CATEGORY_META[l.category]) issues.category = "missing";
  number("grams", 1, 10000000);
  const route = destination(l);
  if (route !== "donation" && !l.contamination) issues.contamination = "missing";
  if (route === "compost") return issues;
  if (route === "feed" && l.category && l.category !== "produce") issues.category = "produce";
  number("temp", -80, 150);
  number("hours", 0, 10000);
  if (!["open", "sealed", "covered"].includes(l.packaging)) issues.packaging = "missing";
  if (l.expired == null && !l.useby_at) issues.expired = "missing";
  if (l.useby_at && Number.isNaN(Date.parse(l.useby_at))) issues.expired = "invalid";
  if (!l.allergen_status || (l.allergen_status === "listed" && !l.allergens.length)) issues.allergens = "missing";
  return issues;
}
const normal = (s) =>
  s
    .toLowerCase()
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean)
    .sort()
    .join(" ");
function duplicatePairs(lots, kept) {
  return lots.flatMap((l, i) =>
    lots.slice(0, i).flatMap((other) => {
      const key = [other.id, l.id].sort().join("/");
      return (l.ai || other.ai) && normal(l.name) && normal(l.name) === normal(other.name) && !kept?.includes(key)
        ? [{ key, l, other }]
        : [];
    }),
  );
}
const choices = {
  packaging: [
    ["sealed", "Sealed", "محكم"],
    ["covered", "Covered", "مغطى"],
    ["open", "Open", "مفتوح"],
  ],
  expired: [
    ["no", "In date", "ساري"],
    ["yes", "Expired", "منتهي"],
  ],
};
function Options({ field, t }) {
  return (
    <>
      {choices[field].map(([val, en, ar]) => (
        <option key={val} value={val}>
          {t(en, ar)}
        </option>
      ))}
    </>
  );
}
function Bulk({ d, t, patch, close }) {
  const [ids, select] = useState([]);
  const [values, set] = useState({ packaging: "", expired: "", hours: "" });
  const apply = () => {
    const updates = {};
    if (values.hours !== "") updates.hours = +values.hours;
    if (values.packaging) updates.packaging = values.packaging;
    if (values.expired) updates.expired = values.expired === "yes";
    patch({ lots: d.lots.map((l) => (ids.includes(l.id) ? { ...l, ...updates } : l)) });
    close();
  };
  return (
    <Modal title={t("Update selected dishes", "تحديث الأصناف المختارة")} open onClose={close}>
      <p>
        {t(
          "Only select dishes with the same verified details. Entered values replace existing ones.",
          "اختر الأصناف ذات البيانات المتطابقة فقط. ستحل المدخلات محل القيم الحالية.",
        )}
      </p>
      {d.lots.map((l, i) => destination(l)!=="compost" && (
        <label key={l.id} className="tick">
          <input
            type="checkbox"
            checked={ids.includes(l.id)}
            onChange={(e) => select(e.target.checked ? [...ids, l.id] : ids.filter((id) => id !== l.id))}
          />
          {l.name || t("Dish ", "صنف ") + (i + 1)}
        </label>
      ))}
      {["packaging", "expired"].map((field) => (
        <label key={field}>
          {field === "packaging" ? t("Packaging", "التغليف") : t("Use-by", "الصلاحية")}
          <select value={values[field]} onChange={(e) => set({ ...values, [field]: e.target.value })}>
            <option value="">{t("Unchanged", "دون تغيير")}</option>
            <Options field={field} t={t} />
          </select>
        </label>
      ))}
      <label>
        {t("Hours since preparation", "الساعات منذ التحضير")}
        <input
          type="number"
          min="0"
          max="10000"
          step="any"
          value={values.hours}
          onChange={(e) => set({ ...values, hours: e.target.value })}
        />
      </label>
      <button
        type="button"
        className="button"
        disabled={!ids.length || !Object.values(values).some(Boolean) || values.hours < 0 || values.hours > 10000}
        onClick={apply}
      >
        {t("Apply", "تطبيق")} · {ids.length}
      </button>
    </Modal>
  );
}

export default function Intake({ ctx, correction }) {
  const { t, w, act, can, setError } = ctx;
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
  const [globalVerified, setGlobalVerified] = useState(false);
  const [formError, setFormError] = useState("");
  const [reviewOffer, setReviewOffer] = useState(null);
  const [removed, setRemoved] = useState([]);
  const returned = correction?.events?.findLast((e) => e.action === "return");
  const [ready, setReady] = useState(false);
  const [note, setNote] = useState("");
  const [working, setWorking] = useState(false);
  const [recording, setRecording] = useState(false);
  const [sound, setSound] = useState(null);
  const [consent, setConsent] = useState(false);
  const [voiceLang, setVoiceLang] = useState("en");
  const [voiceConsent, setVoiceConsent] = useState(false);
  const [voiceError, setVoiceError] = useState("");
  const [aiUndo, setAiUndo] = useState(null);
  const [lastSaved, setLastSaved] = useState("");
  const [draftVersion, setDraftVersion] = useState(0);
  const [autoRelease, setAutoRelease] = useState(false);
  const [touched, setTouched] = useState({});
  const [submitTried, setSubmitTried] = useState(false);
  const [containers, setContainers] = useState({});
  const rec = useRef(null);
  const key = draftKey(w, false) + (correction?.id || "") + (correction?.rematch ? ":retry:"+correction.events.length : "");
  useEffect(() => {
    const saved = sessionStorage.getItem(key);
    if (correction && !saved) {
      const { site, lat, lng, minutes, budget, lots, photo_url = "", analysis_summary = "" } = correction;
      const match = kitchens.find((k) => k.name === site);
      setKitchenId(match ? match.id : "custom");
      set({
        site,
        lat,
        lng,
        minutes,
        budget,
        photo_url,
        photo_urls: correction.photo_urls,
        analysis_summary,
        lots: lots.map(({ left, decision, ...l }, i) => ({
          ...l,
          id: crypto.randomUUID(),
          allergen_status: l.allergen_status || (l.allergens?.length ? "listed" : ""),
          _originalIndex: i,
          temp: l.temp ?? "",

          hours: l.hours ?? "",
        })),
      });
    } else if (saved) {
      try {
        const old = JSON.parse(saved);
        const savedKid = old?.kitchenId || defaultKitchen?.id || "custom";
        setKitchenId(savedKid);
        if (old?.d)
          set(
            old.format >= 4
              ? old.d
              : {
                  ...old.d,
                  lots: old.d.lots.map((l) => ({
                    ...makeLot(defaultKitchen),
                    name: l.name,
                    category: l.category,
                    grams: l.grams,
                  })),
                },
          );
        if (old?.note) setNote(old.note);
        if (old?.savedAt) setLastSaved(old.savedAt);
        if (old?.version) setDraftVersion(old.version);
      } catch {}
    }
    setReady(true);
    return () => {
      rec.current?.stream.getTracks().forEach((x) => x.stop());
    };
  }, []);
  function pickKitchen(nextId) {
    setKitchenId(nextId);
    if (nextId === "custom") return;
    const k = kitchens.find((x) => x.id === nextId);
    if (k) patch({ site: k.name, lat: k.lat, lng: k.lng, budget: k.budget, minutes: k.minutes });
  }

  async function voice() {
    if (!voiceConsent) { setVoiceError(t("Tick voice consent first. Audio is sent only when you analyse, and is not saved in the draft.","وافق على الصوت أولاً. يُرسل الصوت فقط عند التحليل ولا يُحفظ في المسودة.")); return; }
    setVoiceError("");
    if (recording) {
      rec.current.stop();
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const r = new MediaRecorder(stream);
      rec.current = r;
      const chunks = [];
      r.ondataavailable = (e) => chunks.push(e.data);
      r.onstop = () => {
        stream.getTracks().forEach((x) => x.stop());
        setSound(new Blob(chunks, { type: r.mimeType }));
        setRecording(false);
      };
      r.start();
      setRecording(true);

      setTimeout(() => {
        if (r.state === "recording") r.stop();
      }, 30000);
    } catch {
      setVoiceError(t("Microphone unavailable. Type or edit the transcript note instead.", "الميكروفون غير متاح. اكتب الملاحظة أو عدّلها."));
    }
  }

  const [filter, filterBy] = useState("all"),
    [bulk, showBulk] = useState(false);
  const [saved, say] = useState(false),
    [draftError, failed] = useState(false);
  const [opened, expand] = useState({});
  const dirty = !!(
    note.trim() ||
    d.photos?.length ||
    d.lots.some(
      (l) =>
        l.name ||
        l.category ||
        l.grams ||
        l.temp !== "" ||
        l.hours !== "" ||
        l.packaging ||
        l.allergen_status ||
        l.expired != null,
    )
  );
  const persist = () => {
    try {
      if (dirty) { const at=new Date().toISOString(); sessionStorage.setItem(key, JSON.stringify({ d, note, kitchenId, format: 5, savedAt: at, version: draftVersion+1 })); setLastSaved(at); setDraftVersion(v=>v+1); }
      else sessionStorage.removeItem(key);
      failed(false);
      return true;
    } catch {
      failed(true);
      return false;
    }
  };
  useEffect(() => {
    if (ready) {
      setGlobalVerified(false);
      say(false);
      persist();
    }
  }, [ready, d, note, kitchenId]);
  function patch(values) {
    setGlobalVerified(false);
    setFormError("");
    set((prev) => ({ ...prev, ...values }));
  }
  function edit(i, v) {
    const l = d.lots[i];
    if ("name" in v || "category" in v) v = {...v, routeHint:undefined,preparation:"",halal:false,vegetarian:false};
    const typing = ["grams", "temp", "hours", "name"].some((k) => k in v);
    if (typing || v.destination) expand((prev) => ({ ...prev, [l.id]: true }));
    else if (!("halal" in v || "vegetarian" in v) && !Object.keys(problems({ ...l, ...v })).length) expand((prev) => ({ ...prev, [l.id]: false }));
    patch({
      lots: d.lots.map((x, j) => (j === i ? { ...x, ...v } : x)),
      kept: v.name !== undefined ? d.kept?.filter((k) => !k.split("/").includes(l.id)) : d.kept,
    });
  }
  function remove(l) {
    setRemoved((prev) => [...prev, { l, i: d.lots.indexOf(l) }]);
    patch({ lots: d.lots.filter((x) => x !== l) });
    filterBy("all");
  }
  function undo() {
    const { l, i } = removed.at(-1),
      lots = d.lots.slice();
    lots.splice(i, 0, l);
    patch({ lots });
    setRemoved(removed.slice(0, -1));
    filterBy("all");
  }
  function applyAnalysis(result, pending) {
    const current = d.lots.filter(
      (l) =>
        l.name ||
        l.grams ||
        l.category ||
        l.temp !== "" ||
        l.hours !== "" ||
        l.packaging ||
        l.expired != null ||
        l.allergen_status,
    );
    if (!result.trays?.length || current.length + result.trays.length > 30)
      throw Error(t("Keep 1–30 dishes per submission.", "اختر من صنف إلى ٣٠ صنفاً."));
    setAiUndo({ lots: d.lots, photos: d.photos, note });
    const mapped = result.trays.map((x) => {
      const source = pending[(x.photo_number || 1) - 1]?.num;
      return {
        ...makeLot(kitchens.find((k) => k.id === kitchenId)),
        destination: d.destination,
        name: x.name || "",
        category: CATEGORY_META[x.category] ? x.category : "",
        ai: true,
        routeHint: x.suggested_route,
        source,
        weightHint: x.weight_kg || null,
        range: x.estimate_low_kg ? [x.estimate_low_kg, x.estimate_high_kg] : null,
        hint: x.packaging !== "unknown" ? x.packaging : null,
        suggestions: x.allergens || [],
        aiPending: Object.fromEntries(Object.entries({
          grams: x.grams ?? (x.weight_kg ? Math.round(x.weight_kg*1000) : undefined),
          temp: x.temp ?? x.hold_temp_c, hours: x.hours ?? x.hours_held,
          packaging: x.packaging && x.packaging!=="unknown" ? x.packaging : undefined,
          expired: x.expired, allergens: x.allergens?.length ? x.allergens : undefined,
          allergen_status: x.allergen_status, vegetarian: x.vegetarian,
        }).filter(([,v])=>v!==undefined && v!==null && v!=="")),
        aiProvenance: x.provenance || result.provenance || "photo/note analysis",
        flags: (x.safety_flags || []).filter((f) => /possible allergens|check and add/i.test(f)),
      };
    });
    const photos = (d.photos || []).map((p) => {
      const i = pending.indexOf(p);
      return i < 0
        ? p
        : {
            ...p,
            done: true,
            url: result.photo_urls?.[i] || (!i ? result.photo_url : ""),
            empty: !mapped.some((l) => l.source === p.num),
          };
    });
    patch({
      lots: [...current, ...mapped],
      photos,
      lastNote: note.trim(),
      analysis_summary: result.scene_summary || "",
      detected: mapped.length,
    });
    filterBy("all");
  }
  const preview = usePreview(d, w.shared && w.role==="chef", correction, w.now);
  const issues = d.lots.map(problems);
  const missing = issues.reduce((sum, e) => sum + Object.keys(e).length, 0);
  const incomplete = issues.filter((e) => Object.keys(e).length).length;
  const duplicates = duplicatePairs(d.lots, d.kept);
  const totalGrams = d.lots.reduce((sum, l) => sum + (l.grams > 0 ? Number(l.grams) : 0), 0);
  function jump(selector) {
    filterBy("all");
    expand({});
    requestAnimationFrame(() => {
      const el = document.querySelector(selector);
      el?.focus();
      el?.scrollIntoView({ behavior: "smooth", block: "center" });
    });
  }
  async function submit(e) {
    e.preventDefault(); setSubmitTried(true);
    if (working || recording || ctx.busy) return;
    if (e.currentTarget.querySelector(".kitchen-panel input:invalid")) return jump(".kitchen-panel input:invalid");
    if (duplicates.length) return jump(".duplicate-review button");
    if (missing) return jump(".dish-review [aria-invalid=true]");
    if (!d.lots.length) return;
    if (correction && (new Set(d.lots.map(destination)).size>1 || (d.lots.length>1 && destination(d.lots[0])==="feed"))) {
      setFormError(t("Keep one route per correction. Submit other destinations and farm lots separately.",
        "اختر وجهة واحدة للتصحيح وقدّم الوجهات الأخرى ودفعات العلف بشكل منفصل."));
      return;
    }
    if (!consent) {
      setFormError(t("Tick the privacy consent before submitting.", "وافق على الخصوصية قبل الإرسال."));
      document.getElementById("privacy-consent")?.focus();
      return;
    }
    if (!globalVerified) {
      setFormError(t("Confirm the verification checkbox before submitting.", "يرجى تأكيد التحقق قبل الإرسال."));
      document.getElementById("global-verify-check")?.focus();
      return;
    }

    const selectedKitchen = kitchenId !== "custom" ? kitchens.find((k) => k.id === kitchenId) || defaultKitchen : null;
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
      photo_url: d.photos?.find((p) => p.url)?.url || d.photo_url || "",
      photo_urls: d.photos?.map((p) => p.url || "") || d.photo_urls || [],
      analysis_summary: String([d.analysis_summary||"", ...d.lots.flatMap(l=>l.aiAudit||[])].filter(Boolean).join(" | ")).slice(0, 950),
      lots: d.lots.map((l) => {
        const route = destination(l);
        const common = {destination:route, contamination:route==="donation"?null:l.contamination,
          name:l.name.trim().slice(0,100), category:l.category, grams:Math.round(Number(l.grams))};
        if (route==="compost") return common;
        const cleanAllergens = Array.isArray(l.allergens)
          ? l.allergens.map((a) => String(a).trim().toLowerCase()).filter(Boolean)
          : [];
        const statusVal = l.allergen_status === "unknown" ? "unknown" : cleanAllergens.length > 0 ? "listed" : "none";
        return {
          ...common,
          temp: l.temp === "" || l.temp == null ? null : Number(l.temp),
          hours: l.hours === "" || l.hours == null ? null : Number(l.hours),
          packaging: ["sealed", "covered", "open"].includes(l.packaging) ? l.packaging : "sealed",
          expired: l.useby_at ? Date.parse(l.useby_at) < Date.now() : l.expired === true ? true : l.expired === false ? false : null,
          allergens: cleanAllergens,
          allergen_status: statusVal,
          checked: Boolean(globalVerified && statusVal !== "unknown"),
          preparation:route==="donation" ? l.preparation || null : null,
          halal: Boolean(l.halal),
          vegetarian: Boolean(l.vegetarian),
          resale: false,
        };
      }),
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

  if (!can("submit"))
    return (
      <section className="empty">
        <p>{t("Switch to Kitchen to log surplus.", "يتطلب صلاحية المطبخ.")}</p>
      </section>
    );
  if (!ready) return <div className="skeleton" aria-busy="true" />;

  return (
    <div className="intake-wrap">
      <form noValidate onSubmit={submit}>
        <fieldset disabled={working}>
          {/* 1. BATCH CONTEXT CARD (Kitchen + Pickup Window + Optional Autofill) */}
          <section className="kitchen-panel">
            <p className="intake-breadcrumb">{t("Surplus intake","إدخال الفائض")} <span>/</span> {t("New Surplus","فائض جديد")}</p>
            <div className="intake-hero">
              <div className="intake-title">
                <h1>{correction?.rematch ? t("Review recipient requirements","مراجعة متطلبات المستلم") : correction ? t("Fix Returned Surplus", "تصحيح الفائض") : t("New Surplus", "فائض جديد")}</h1>
                <small>
                  {correction?.rematch ? t("Only confirm details you have verified.","أكّد فقط المعلومات التي تحققت منها.") : t(
                    "Add photos and details for today's leftover food. We'll match it to receivers nearby.",
                    "أضف صور وتفاصيل طعام اليوم المتبقي. سنطابقه مع مستلمين قريبين.",
                  )}
                </small>
              </div>
              <div className="submitting-context">
                <span className="submitting-icon" aria-hidden="true">▦</span>
                <div><small>{t("Submitting for","الإرسال باسم")}</small>
                <strong>{(kitchens.find(k=>k.id===kitchenId)?.name)||d.site||t("your kitchen","مطبخك")}</strong>
                <small>{t("Banquet kitchen · Main site","مطبخ الولائم · الموقع الرئيسي")}</small></div>
              </div>
            </div>
            {(()=>{const step = missing ? (d.photos?.length||note.trim() ? 1 : 0) : 3; return (
            <ol className="intake-steps" aria-label={t("Intake steps","خطوات الإدخال")}>
              {[[t("Photos","الصور"),t("Add evidence","أضف الأدلة")],[t("Safety","السلامة"),t("Temperature & use-by","الحرارة والصلاحية")],[t("Destination","الوجهة"),t("Where it goes","إلى أين يذهب")],[t("Review","المراجعة"),t("Check & submit","تحقق وأرسل")]].map(([x,y],i)=><li key={x} className={i===step?"active":""} aria-current={i===step?"step":undefined}><span className="step-num">{i+1}</span><span><strong>{x}</strong><small>{y}</small></span></li>)}
            </ol>);})()}
            <p className="privacy-note">{t("Photos: show label, quantity, packaging and temperature. Do not photograph people or documents. AI suggestions need your confirmation; temperature, time and use-by are never guessed.","الصور: أظهر الملصق والكمية والتغليف والحرارة. لا تصوّر الأشخاص أو المستندات. اقتراحات الذكاء تحتاج تأكيدك؛ لا تُخمَّن الحرارة أو الوقت أو الصلاحية.")}</p>
            <details className="privacy-panel">
              <summary>{t("Privacy, identity & draft","الخصوصية والهوية والمسودة")}</summary>
              <p>{t("Demo workspace identity:","هوية مساحة العرض:")} <strong>{w.role||"kitchen"}</strong> · {(kitchens.find(k=>k.id===kitchenId)?.name)||d.site||"—"}. {t("This is a PIN/demo session — sign-out is managed by the workspace, not this form.","هذه جلسة عرض برقم سري — تسجيل الخروج من مساحة العمل.")} <button type="button" disabled title={t("Sign out from the workspace header","سجّل الخروج من ترويسة مساحة العمل")}>{t("Sign out (workspace)","تسجيل الخروج")}</button></p>
              <p>{t("Photos are re-encoded in your browser before upload, which strips EXIF/location metadata. Drafts autosave only in this browser tab (session storage) and are deleted on submit or with Delete draft. Submitted photos/details are retained for safety review and matching; do not photograph people or documents.","تُعاد معالجة الصور في متصفحك قبل الرفع لإزالة بيانات الموقع. تُحفظ المسودة في هذه الصفحة فقط وتُحذف عند الإرسال أو الحذف.")}</p>
              <label className="tick"><input id="privacy-consent" type="checkbox" checked={consent} onChange={e=>setConsent(e.target.checked)} /> {t("I consent to photo/note/voice processing for safety review and matching.","أوافق على معالجة الصور والملاحظات والصوت لمراجعة السلامة والمطابقة.")}</label>
            </details>

            <div className="bar pickup-bar">
              {!w.shared && <label className="bar" style={{ margin: 0, gap: 10 }}>
                <span>{t("Kitchen", "المطبخ")}</span>
                <select
                  style={{ width: 250, margin: 0, minHeight: 36 }}
                  value={kitchenId}
                  onChange={(e) => pickKitchen(e.target.value)}
                >
                  {kitchens.map((k) => (
                    <option key={k.id} value={k.id}>
                      {k.name}
                    </option>
                  ))}
                  {!w.shared&&<option value="custom">{t("Other kitchen…", "مطبخ آخر…")}</option>}
                </select>
              </label>}

              <div className="bar" style={{ gap: 10 }}>
                <span className="pickup-label"><strong>{t("Pickup window", "مهلة الاستلام")}</strong><small>{t("When can a receiver collect this food?","متى يمكن للمستلم استلام الطعام؟")}</small></span>
                <div className="segmented" role="group" aria-label={t("Pickup window", "مهلة الاستلام")}>
                  {WINDOW_PRESETS.map((m) => (
                    <button
                      type="button"
                      key={m}
                      disabled={!!correction?.rematch}
                      aria-pressed={Number(d.minutes) === m}
                      onClick={() => patch({ minutes: m })}
                    >
                      {Number(d.minutes)===m ? "✓ " : ""}{m >= 60 ? `${m / 60}h` : `${m}m`}
                    </button>
                  ))}
                </div>
                <div className="deadline-box"><small>{t("Deadline","الموعد النهائي")}</small><strong>{new Date(Date.now()+(Number(d.minutes)||45)*60000).toLocaleTimeString([], {hour:"numeric",minute:"2-digit"})}</strong><small>{t("Today · Please be ready","اليوم · يرجى الاستعداد")}</small></div>
              </div>
            </div>

            {kitchenId === "custom" && (
              <div className="fields subform">
                <label>
                  {t("Kitchen name", "اسم المطبخ")}
                  <input
                    required
                    pattern=".*\S.*"
                    maxLength={120}
                    value={d.site}
                    onChange={(e) => patch({ site: e.target.value })}
                  />
                </label>
                <label>
                  {t("Latitude", "خط العرض")}
                  <input
                    type="number"
                    required
                    step="any"
                    min="-90"
                    max="90"
                    value={d.lat}
                    onChange={(e) => patch({ lat: e.target.value })}
                  />
                </label>
                <label>
                  {t("Longitude", "خط الطول")}
                  <input
                    type="number"
                    required
                    step="any"
                    min="-180"
                    max="180"
                    value={d.lng}
                    onChange={(e) => patch({ lng: e.target.value })}
                  />
                </label>
                <label>
                  {t(`Transport cap (${cur})`, "حد النقل")}
                  <input
                    type="number"
                    required
                    min={0}
                    max={100000}
                    step="0.01"
                    value={d.budget === "" ? "" : d.budget / 100}
                    onChange={(e) =>
                      patch({ budget: e.target.value === "" ? "" : Math.round(Number(e.target.value) * 100) })
                    }
                  />
                </label>
              </div>
            )}

            {!correction?.rematch && <Photos
              {...{ ctx, d, patch, note, setNote, sound, setSound, voice, recording, working, setWorking, voiceLang, setVoiceLang, voiceConsent, setVoiceConsent, voiceError }}
              apply={applyAnalysis}
            />}
            {d.detected > 0 && (
              <div className="intake-agents" role="status">
                <span>
                  {t("Vision Agent", "وكيل الرؤية")} · {d.detected} {t("found last run", "في آخر تحليل")}
                </span>
                <span>
                  {t("Inventory Agent", "وكيل المخزون")} · {duplicates.length}{" "}
                  {t("possible duplicates", "تكرارات محتملة")}
                </span>
                <span>
                  {t("Food Safety Agent", "وكيل السلامة")} ·{" "}
                  {incomplete
                    ? t("Awaiting details", "بانتظار التفاصيل")
                    : t("Checks on submission", "يفحص عند الإرسال")}
                </span>
                <span>
                  {t("Routing Agent", "وكيل التوجيه")} · {t("Awaiting release", "ينتظر الموافقة")}
                </span>
              </div>
            )}
            {d.photos
              ?.filter((p) => p.empty)
              .map((p) => (
                <p key={p.id} role="alert">
                  {t("No items detected. Check photo ", "لم تُكتشف أصناف. راجع الصورة ")}
                  {p.num}
                </p>
              ))}
          </section>
          {correction?.rematch ? <p className="attention">{t("Dispatch requested a new match. Verify dietary details or choose another route. Keep the same dishes and weights. The original deadline applies.","طلب التوزيع مطابقة جديدة. تحقق من المعلومات الغذائية أو غيّر الوجهة مع الحفاظ على الأصناف والأوزان والموعد الأصلي.")}</p> : correction && <p className="attention">{returned?.note}</p>}
          {preview===null && <small>{t("Preview unavailable. Matching will run after review.","المعاينة غير متاحة. ستتم المطابقة بعد المراجعة.")}</small>}
          <section className="intake-routing">
            <strong>{t("Where should this food go?", "ما وجهة هذا الطعام؟")}</strong>
            <RouteChoice value={d.lots.length===1 ? d.lots[0].destination : d.destination} t={t}
              onChange={value=>{
                expand({}); filterBy("all");
                patch({destination:value,lots:d.lots.map(l=>({...l,destination:value}))});
              }}/>
            <small>{t("Applies to all dishes. Change individual dishes below. Food Safety reviews every request.",
              "يطبق على الجميع. يمكنك تعديل وجهة كل صنف أدناه. تراجع سلامة الغذاء كل طلب.")}</small>
            <details>
              <summary>{t("Agent activity","نشاط الوكلاء")}</summary>
              {d.lots.some(l=>l.ai)&&<p>{t("Vision Agent · dishes identified","وكيل الرؤية · الأصناف المحددة")} · {d.lots.filter(l=>l.ai).length}</p>}
              <p>{t("Local rules · dishes needing information","قواعد محلية · أصناف ناقصة البيانات")} · {incomplete}</p>
              <p>{t("Food Safety Agent checks after submission. Matching waits for approval.","يفحص وكيل السلامة الطلب بعد الإرسال. تنتظر المطابقة الموافقة.")}</p>
            </details>
          </section>
          {submitTried && missing>0 && (
            <section className="error-summary" role="alert" aria-label={t("Fields to complete","حقول للإكمال")}>
              <strong>{missing} {t("fields to complete — safety hold until evidence is added","حقل للإكمال — تعليق سلامة حتى إضافة الأدلة")}</strong>
              <ul>{d.lots.flatMap((l,i)=>Object.keys(issues[i]).map(k=><li key={l.id+k}><button type="button" onClick={()=>jump("#"+CSS.escape(l.id+k))}>{l.name||t("Dish ","صنف ")+(i+1)} · {k}</button></li>))}</ul>
            </section>
          )}
          {aiUndo && <p className="ai-undo" role="status">{t("AI suggestions added — confirm each field, or","أُضيفت اقتراحات ذكية — أكّد كل حقل أو")} <button type="button" onClick={()=>{patch({lots:aiUndo.lots,photos:aiUndo.photos});setAiUndo(null);}}>{t("Undo AI","تراجع عن الذكاء")}</button> <button type="button" onClick={()=>{patch({lots:d.lots.map(l=>({...l,aiPending:{},suggestions:[]}))});setAiUndo(null);}}>{t("Reject all suggestions","رفض كل الاقتراحات")}</button></p>}
          <div className="bar review-head">
            <h2>
              {t("Review food", "مراجعة الطعام")} · {d.lots.length}
            </h2>
            {d.lots.filter(l=>destination(l)!=="compost").length > 1 && (
              <button type="button" onClick={() => showBulk(true)}>
                {t("Bulk update", "تحديث جماعي")}
              </button>
            )}
          </div>
          {bulk && <Bulk {...{ d, t, patch }} close={() => showBulk(false)} />}
          <div className="segmented food-filter">
            {[
              ["all", t("All", "الكل"), d.lots.length],
              ["missing", t("Needs attention", "بحاجة للمراجعة"), incomplete],
              ["ready", t("Complete", "مكتمل"), d.lots.length - incomplete],
            ].map(([id, label, num]) => (
              <button key={id} type="button" aria-pressed={filter === id} onClick={() => filterBy(id)}>
                {label} {num}
              </button>
            ))}
          </div>
          {duplicates.slice(0, 1).map(({ l, other, key }) => (
            <section className="duplicate-review" key={key}>
              <strong>
                {t("Same tray twice?", "هل تكررت الصينية؟")} {l.name}
              </strong>
              <p>
                {[other, l]
                  .map(
                    (x) =>
                      t("Dish ", "الصنف ") +
                      (d.lots.indexOf(x) + 1) +
                      (x.source ? t(" · Photo ", " · صورة ") + x.source : ""),
                  )
                  .join(" / ")}
              </p>
              <div className="actions">
                <button type="button" onClick={() => patch({ kept: [...(d.kept || []), key] })}>
                  {t("Keep both", "احتفظ بكليهما")}
                </button>
                <button type="button" onClick={() => remove(l)}>
                  {t("Remove second dish", "حذف الصنف الثاني")}
                </button>
              </div>
            </section>
          ))}
          {!!removed.length && (
            <div role="status" className="undo-toast">
              <span>{t("Removed", "تم حذف")} <strong>{removed.at(-1).l.name || t("dish","صنف")}</strong></span>
              <button type="button" disabled={d.lots.length >= 30} onClick={undo}>{t("Undo", "تراجع")}</button>
              <button type="button" aria-label={t("Dismiss","إغلاق")} onClick={()=>setRemoved([])}>×</button>
            </div>
          )}
          {d.lots.map((l, i) => {
            const route = destination(l);
            const compost = route==="compost";
            const errs = issues[i],
              count = Object.keys(errs).length;
            if ((filter === "ready" && count) || (filter === "missing" && !count)) return null;
            const open = opened[l.id] ?? !!count;
            const change = (v) => edit(i, v);
            const showErr = (k) => !!errs[k] && (submitTried || touched[l.id+k]);
            const field = (k, label, control, hint) => (
              <div className={"dish-input " + (showErr(k) ? errs[k] : errs[k] ? "pending" : "complete")}>
                <label htmlFor={l.id + k}>{label} *{!errs[k] && " ✓"}</label>
                {control({ id: l.id + k, "aria-invalid": showErr(k), "aria-required": true, "data-field": k, onBlur: () => setTouched(prev=>({...prev,[l.id+k]:true})) })}
                {showErr(k) && <small role="alert">{errs[k]==="produce"?t("Produce only","خضار وفواكه فقط"):errs[k]==="invalid"?t("Outside range","خارج النطاق"):t("Required — add evidence, do not guess","مطلوب — أضف دليلاً ولا تخمّن")}</small>}
                {hint && <small className="field-hint">{hint}</small>}
              </div>
            );
            const safety =
              l.expired === true ||
              l.packaging === "open" ||
              l.allergen_status === "unknown" ||
              (CATEGORY_META[l.category]?.highRisk && l.temp > 5 && l.temp < 60);
            const num = (k, label, min, max) =>
              field(k, label, (props) => (
                <input
                  {...props}
                  type="number"
                  inputMode={k === "temp" ? undefined : "decimal"}
                  min={min}
                  max={max}
                  step="any"
                  readOnly={!!correction?.rematch && k==="grams"}
                  value={l[k] === "" ? "" : k === "grams" ? l.grams / 1000 : l[k]}
                  onChange={(e) =>
                    change({
                      [k]:
                        e.target.value === ""
                          ? ""
                          : k === "grams"
                            ? Math.round(+e.target.value * 1000)
                            : e.target.value,
                    })
                  }
                />
              ));
            return (
              <section key={l.id} className="dish-review">
                <div className="bar">
                  <button
                    className="dish-title"
                    type="button"
                    aria-expanded={open}
                    onClick={() => expand({ ...opened, [l.id]: !open })}
                  >
                    <strong>
                      {i + 1}. {l.name || t("New dish", "صنف جديد")}
                    </strong>
                    {l.ai && <small>✦ AI {l.source ? t("Photo ", "صورة ") + l.source : ""}</small>}
                    {l.grams > 0 && (
                      <span>
                        {kg(l.grams)} {t("kg", "كغ")}
                      </span>
                    )}
                    <span className={count ? "needs" : "done"}>
                      {count ? count + t(" to complete", " للإكمال") : t("✓ Complete", "✓ مكتمل")}
                    </span>
                    {open ? "▴" : "▾"}
                  </button>
                  <button type="button" disabled={!!correction?.rematch || d.lots.length>=30} onClick={()=>{patch({lots:[...d.lots.slice(0,i+1),{...l,id:crypto.randomUUID()},...d.lots.slice(i+1)]});filterBy("all");}}>{t("Duplicate","تكرار")}</button>
                  <button type="button" disabled={!!correction?.rematch} aria-label={t("Remove dish ", "حذف الصنف ") + (i + 1)}
                    onClick={() => remove(l)}
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
                <small>{count ? t("Destination pending — complete safety evidence first","الوجهة معلقة — أكمل أدلة السلامة أولاً") :
                  route==="donation" && safety ? t("Hold for safety review","تعليق لمراجعة السلامة") :
                  ((!l.destination || l.destination==="auto") ? t("Suggested · ","مقترح · ") : "")+labelFor(route,t)}
                  {route!=="donation" && l.contamination && l.contamination!=="none" && t(" · Hold for review"," · تعليق للمراجعة")}
                  {l.ai && l.routeHint==="unsure" && (!l.destination || l.destination==="auto") && t(" · Confirm destination"," · تأكد من الوجهة")}
                  {route==="feed" && t(" · Separate approval required"," · يلزم اعتماد منفصل")}
                </small>
                {route==="donation" && <DietNote result={preview?.[i]?.dietary} lot={l} change={change} t={t}/>}
                <MatchHint row={preview?.[i]} lot={l} t={t} edit={key=>{
                  expand(prev=>({...prev,[l.id]:true}));
                  requestAnimationFrame(()=>document.getElementById(l.id+key)?.focus());
                }}/>
                {!compost && safety && (
                  <p className="safety-note">
                    {t("Safety review needed", "تجب مراجعة السلامة")} ·{" "}
                    {[
                      l.expired === true && t("Expired", "منتهي"),
                      l.packaging === "open" && t("Open tray", "صينية مفتوحة"),
                      l.allergen_status === "unknown" && t("Unknown allergens", "حساسية غير معروفة"),
                      CATEGORY_META[l.category]?.highRisk &&
                        l.temp > 5 &&
                        l.temp < 60 &&
                        t("Check temperature", "تحقق من الحرارة"),
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </p>
                )}
                {open && (
                  <>
                    {<RouteChoice compact value={l.destination} t={t} onChange={destination=>change({destination})}/>}
                    {l.ai && (
                      <div className="ai-note">
                        {[t("AI suggestions · verify against actual food", "اقتراحات ذكية · تحقق من الطعام فعلياً"),
                          l.weightHint && l.weightHint + " kg",
                          l.range && l.range.join("–") + " kg",
                          l.hint, l.suggestions?.join(", "), l.flags?.join(" "),
                          l.aiProvenance && t("Source: ","المصدر: ")+l.aiProvenance].filter(Boolean).join(" · ")}
                        {Object.entries(l.aiPending||{}).map(([k,v])=>(
                          <span key={k} className="ai-pending"> {k}: {Array.isArray(v)?v.join(", "):k==="grams"?v/1000+" kg":String(v)}
                            <button type="button" onClick={()=>change({[k]:v, ...(k==="allergens"?{allergen_status:"listed"}:{}), aiPending:Object.fromEntries(Object.entries(l.aiPending).filter(([x])=>x!==k)), aiAudit:[...(l.aiAudit||[]),k+" confirmed from "+(l.aiProvenance||"AI")]})}>{t("Confirm","تأكيد")}</button>
                            <button type="button" onClick={()=>change({aiPending:Object.fromEntries(Object.entries(l.aiPending).filter(([x])=>x!==k))})}>{t("Reject","رفض")}</button>
                          </span>))}
                      </div>
                    )}
                    <h3 className="dish-section">{t("What","ما هو")}</h3>
                    {(()=>{const inf=inferDish(l.name,l.category); if(!inf.known) return null; const pct=Math.round(inf.confidence*100); const audit=(m)=>[...(l.aiAudit||[]),m];
                      return <div className="ai-suggestions"><strong>✦ {t("AI suggested — confirm","اقتراح ذكي — أكّد")} · {pct}%</strong>
                        {!l.category && inf.category && <span>{t("Category","الفئة")}: {t(CATEGORY_META[inf.category].en,CATEGORY_META[inf.category].ar)} <button type="button" onClick={()=>change({category:inf.category,aiAudit:audit("category confirmed "+inf.category)})}>{t("Confirm","تأكيد")}</button></span>}
                        {inf.allergens.length>0 && l.allergen_status!=="listed" && <span>{t("Allergens","الحساسية")}: {inf.allergens.map(a=>foodLabel(a,t)).join(", ")} <button type="button" onClick={()=>change({allergen_status:"listed",allergens:[...new Set([...(l.allergens||[]),...inf.allergens])],aiAudit:audit("allergens confirmed "+inf.allergens.join(","))})}>{t("Confirm","تأكيد")}</button></span>}
                        {route==="donation" && !l.halal && <span>{inf.halal==="likely"?t("Halal likely (no meat/alcohol) — not verified","حلال محتمل — غير مؤكد"):t("Halal unknown — confirm source","الحلال غير معروف — أكّد المصدر")} <small>{t("Tick verified below only with kitchen source evidence.","فعّل التأكيد أدناه فقط بدليل من المطبخ.")}</small></span>}
                        {route==="donation" && !l.vegetarian && inf.vegetarian==="likely" && <span>{t("Vegetarian likely — confirm","نباتي محتمل — أكّد")} <button type="button" onClick={()=>change({vegetarian:true,aiAudit:audit("vegetarian confirmed by kitchen")})}>{t("Confirm","تأكيد")}</button></span>}
                        {l.ai && l.weightHint && !l.grams && <span>{t("Weight","الوزن")}: {l.weightHint} kg <button type="button" onClick={()=>change({grams:Math.round(l.weightHint*1000),aiAudit:audit("weight confirmed "+l.weightHint+"kg")})}>{t("Confirm","تأكيد")}</button></span>}
                        <small>{t("Confidence is from name/category words only — not a safety score.","الثقة من كلمات الاسم/الفئة فقط — ليست درجة سلامة.")} {t("Destination rationale","سبب الوجهة")}: {inf.destinationReason}. {t("Temperature/time/use-by never guessed.","لا تُخمَّن الحرارة/الوقت/الصلاحية.")}</small></div>;})()}
                    <div className="dish-grid">
                      {field("name", t("Dish name", "اسم الصنف"), (props) => (
                        <input
                          {...props}
                          maxLength={100}
                          readOnly={!!correction?.rematch}
                          value={l.name}
                          onChange={(e) => change({ name: e.target.value })}
                        />
                      ))}
                      {field("category", t("Category", "الفئة"), (props) => (
                        <select
                          {...props}
                          value={l.category}
                          onChange={(e) => change({ category: e.target.value })}                        >
                          <option value="">{t("Choose", "اختر")}</option>
                          {Object.entries(CATEGORY_META).map(([k, m]) => (
                            <option key={k} value={k}>
                              {t(m.en, m.ar)}
                            </option>
                          ))}
                        </select>
                      ))}
                      {num("grams", t("Weight (kg)", "الوزن (كغ)"), 0.001, 10000)}
                      {route!=="donation" && field("contamination",t("Material contamination","تلوث المواد"),props=>(
                        <select {...props} value={l.contamination || ""} onChange={e=>change({contamination:e.target.value})}>
                          <option value="">{t("Choose","اختر")}</option>
                          <option value="none">{t("None observed","لا يوجد تلوث ظاهر")}</option>
                          <option value="yes">{t("Present · hold","يوجد تلوث · تعليق")}</option>
                          <option value="unknown">{t("Unsure · hold","غير متأكد · تعليق")}</option>
                        </select>
                      ))}
                      {!compost && <>
                      {num("temp", t("Temperature (°C)", "الحرارة (°م)"), -80, 150)}
                      {num("hours", t("Hours since preparation", "الساعات منذ التحضير"), 0, 10000)}
                      <small className="field-hint safety-hint">{t("High-risk food: keep at or below 5°C or at/above 60°C. Between 5–60°C is the danger zone — hold for review, re-chill/reheat only per your HACCP plan, and record probe time in the note.","الطعام عالي الخطورة: عند ٥°م أو أقل أو ٦٠°م أو أكثر. بينهما منطقة خطر — علّق للمراجعة.")}</small>
                      {["packaging", "expired"].map((k) => (
                        <div key={k}>
                          {field(
                            k,
                            k === "packaging" ? t("Packaging", "التغليف") : t("Use-by", "الصلاحية"),
                            (props) => (
                              <select
                                {...props}
                                value={
                                  k === "expired" ? (l.expired == null ? "" : l.expired ? "yes" : "no") : l.packaging
                                }
                                onChange={(e) =>
                                  change({
                                    [k]:
                                      k === "expired"
                                        ? e.target.value
                                          ? e.target.value === "yes"
                                          : null
                                        : e.target.value,
                                  })
                                }
                              >
                                <option value="">{t("Choose", "اختر")}</option>
                                <Options field={k} t={t} />
                              </select>
                            ),
                          )}
                        </div>
                      ))}
                      {field("expired", t("Use-by date & time", "تاريخ ووقت الصلاحية"), (props) => (
                        <input {...props} type="datetime-local" value={l.useby_at||""}
                          onChange={(e)=>change({useby_at:e.target.value, expired:e.target.value?Date.parse(e.target.value)<Date.now():l.expired})} />
                      ), t("Actual label date/time. Past time = expired hold.","تاريخ الملصق الفعلي. الوقت الماضي = تعليق. "))}
                      {field("allergens", t("Allergens", "مسببات الحساسية"), (props) => (
                        <select
                          {...props}
                          value={l.allergen_status}
                          onChange={(e) => change({ allergen_status: e.target.value, allergens: [] })}
                        >
                          <option value="">{t("Choose", "اختر")}</option>
                          <option value="none">{t("Confirmed none", "تأكدت من عدم وجودها")}</option>
                          <option value="listed">{t("Select allergens", "اختر المسببات")}</option>
                          <option value="unknown">{t("Unknown · hold", "غير معروفة · تعليق")}</option>
                        </select>
                      ))}
                      </>}
                    </div>
                    <div className="weight-helper">
                      <label>{t("Containers","الحاويات")}<input type="number" min="0" inputMode="decimal" value={containers[l.id]?.n||""} onChange={e=>{const v={...containers[l.id],n:e.target.value};setContainers({...containers,[l.id]:v}); if(+v.n>0&&+v.kg>0)change({grams:Math.round(v.n*v.kg*1000)});}}/></label><span>×</span>
                      <label>{t("kg each","كغ لكل حاوية")}<input type="number" min="0" step="any" inputMode="decimal" value={containers[l.id]?.kg||""} onChange={e=>{const v={...containers[l.id],kg:e.target.value};setContainers({...containers,[l.id]:v}); if(+v.n>0&&+v.kg>0)change({grams:Math.round(v.n*v.kg*1000)});}}/></label>
                      {l.grams>0 && <strong>≈ {Math.floor(l.grams/400)} {t("meal equivalents (400 g)","وجبة مكافئة")}</strong>}
                    </div>
                    {!compost && (()=>{const sl=safetyLight(l,CATEGORY_META);return <p className={"safety-light "+sl.level} role="status">● {t("Safety","السلامة")}: {sl.reason}</p>;})()}
                    <h3 className="dish-section">{t("Safety & destination","السلامة والوجهة")}</h3>
                    {!compost && (
                      <fieldset className="allergen-fieldset">
                        <legend>{t("Allergen list","قائمة مسببات الحساسية")}</legend>
                        {l.allergen_status!=="listed" && <small>{l.allergen_status==="none"?t("Confirmed none — chips disabled to avoid contradiction. Choose Select allergens to list any.","تأكد عدم وجودها — الخيارات معطلة. اختر تحديد المسببات للإدراج."):l.allergen_status==="unknown"?t("Unknown — hold. Chips disabled until status is Select allergens.","غير معروفة — تعليق. الخيارات معطلة حتى التحديد."):t("Choose allergen status above first.","اختر حالة الحساسية أعلاه أولاً.")}</small>}
                        <div className="actions allergen-chips">
                        {[...new Set([...COMMON_ALLERGENS, ...l.allergens])].map((a) => (
                          <label key={a} className="tick">
                            <input
                              type="checkbox"
                              disabled={l.allergen_status!=="listed"}
                              checked={l.allergens.includes(a)}
                              onChange={(e) => { const next=e.target.checked?[...l.allergens,a]:l.allergens.filter(x=>x!==a); change({allergens:next,allergen_status:"listed"}); }}
                            />
                            {foodLabel(a, t)}
                          </label>
                        ))}
                        </div>
                      </fieldset>
                    )}
                    {route==="donation" && <div className="actions">
                      {[
                        ["halal", "Halal: verified by kitchen", "حلال مؤكد"],
                        ["vegetarian", "Vegetarian: verified by kitchen", "نباتي مؤكد"],
                      ].filter(([k])=>k==="halal" ? preview?.[i]?.dietary?.kind!=="restricted" : !preview?.[i]?.dietary?.vegetarian && preview?.[i]?.dietary?.kind!=="animal").map(([k, en, ar]) => (
                        <label className="tick" key={k}>
                          <input id={l.id+k} type="checkbox" checked={l[k]} onChange={(e) => change({ [k]: e.target.checked })} />
                          {t(en, ar)}
                        </label>
                      ))}
                    </div>}
                  </>
                )}
              </section>
            );
          })}
          <button
            type="button" className="add-dish"
            disabled={!!correction?.rematch || d.lots.length >= 30}
            onClick={() => {
              patch({ lots: [...d.lots, {...makeLot(kitchens.find((k) => k.id === kitchenId)), destination:d.destination}] });
              filterBy("all");
            }}
          >
            <Plus size={16} />
            {t("Add dish", "إضافة صنف")}
          </button>
          <section className="final-review" aria-label={t("Final review","المراجعة النهائية")}>
            <div className="bar"><h2>{t("Review","المراجعة")}</h2><small>{t("Check before submitting. Safety review still applies.","تحقق قبل الإرسال. ما تزال مراجعة السلامة مطبقة.")}</small></div>
            <dl>
              <div><dt>{t("Kitchen","المطبخ")}</dt><dd>{(kitchens.find(k=>k.id===kitchenId)?.name)||d.site||"—"}</dd></div>
              <div><dt>{t("Pickup by","الاستلام قبل")}</dt><dd>{new Date(Date.now()+(Number(d.minutes)||45)*60000).toLocaleTimeString([], {hour:"numeric",minute:"2-digit"})}</dd></div>
              <div><dt>{t("Dishes","الأصناف")}</dt><dd>{d.lots.length} · {kg(totalGrams)} {t("kg","كغ")} · ≈{Math.floor(totalGrams/400)} {t("meals","وجبة")}</dd></div>
              <div><dt>{t("Destinations","الوجهات")}</dt><dd>{missing?t("Pending — complete safety evidence","معلقة — أكمل أدلة السلامة"):[...new Set(d.lots.map(l=>labelFor(destination(l),t)))].join(" · ")||"—"}</dd></div>
              <div><dt>{t("Allergens","الحساسية")}</dt><dd>{[
                [...new Set(d.lots.flatMap(l=>l.allergen_status==="listed"?(l.allergens||[]):[]))].map(a=>foodLabel(a,t)).join(", "),
                d.lots.some(l=>l.allergen_status==="none")&&t("none confirmed","تأكد عدم وجودها"),
                d.lots.some(l=>l.allergen_status==="unknown")&&t("unknown · hold","غير معروفة · تعليق"),
                d.lots.some(l=>!l.allergen_status)&&t("not set","غير محددة")].filter(Boolean).join(" · ")||"—"}</dd></div>
              <div><dt>{t("Photo evidence","أدلة الصور")}</dt><dd>{d.photos?.length?d.photos.filter(p=>p.done).length+"/"+d.photos.length+" "+t("analysed","تم تحليلها"):t("No photos — manual evidence only","لا صور — أدلة يدوية فقط")}</dd></div>
              <div><dt>{t("Safety holds","تعليقات السلامة")}</dt><dd>{d.lots.filter((l,i)=>Object.keys(issues[i]).length||safetyLight(l,CATEGORY_META).level!=="green").length} · {missing} {t("fields to complete","حقل للإكمال")}</dd></div>
            </dl>
            <ul>{d.lots.map((l,i)=><li key={l.id}><span>{i+1}. {l.name||t("New dish","صنف جديد")} · {l.grams?kg(l.grams)+" kg":"—"} · {Object.keys(issues[i]).length?t("destination pending","الوجهة معلقة"):labelFor(destination(l),t)}</span><button type="button" onClick={()=>jump("#"+CSS.escape(l.id+"name"))}>{t("Edit","تعديل")}</button></li>)}</ul>
          </section>
          <section className="intake-footer">
            <div className="bar">
              <strong>
                {d.lots.length} {d.lots.length===1?t("dish","صنف"):t("dishes","أصناف")} · {kg(totalGrams)} {t("kg","كغ")} · ≈{Math.floor(totalGrams/400)} {t("meals","وجبة")}
              </strong>
              <small className="footer-sub">{t("Photos and details will be checked on the next step.","ستُفحص الصور والتفاصيل في الخطوة التالية.")}</small>
              <small className="draft-status" role="status">{lastSaved?t("Autosaved ","حُفظ تلقائياً ")+new Date(lastSaved).toLocaleTimeString([], {hour:"numeric",minute:"2-digit"})+" · v"+draftVersion:t("Autosave on — this tab only","الحفظ التلقائي — هذه الصفحة فقط")}</small>
              <button type="button" disabled={!dirty || working} title={!dirty?t("Nothing to save yet — add a photo, note or dish detail","لا شيء لحفظه بعد"):undefined} onClick={() => say(persist())}>
                {saved ? t("Saved in this tab ✓", "حُفظ هنا ✓") : t("Save draft", "حفظ المسودة")}
              </button>
              <button type="button" disabled={!dirty && !lastSaved} title={!dirty&&!lastSaved?t("No draft to delete","لا مسودة لحذفها"):undefined} onClick={()=>{sessionStorage.removeItem(key);setNote("");setLastSaved("");setDraftVersion(0);setConsent(false);patch({lots:[makeLot(kitchens.find(k=>k.id===kitchenId))],photos:[],analysis_summary:"",detected:0});}}>{t("Delete draft","حذف المسودة")}</button>
              <button type="submit" className="button" disabled={!d.lots.length || working || recording || ctx.busy}>
                {duplicates.length
                  ? t("Review duplicates", "مراجعة التكرار")
                  : missing
                    ? t("Review missing fields", "راجع الحقول الناقصة") + " · " + missing
                    : correction
                      ? t("Review changes", "مراجعة التعديلات")
                      : t("Submit surplus", "إرسال الفائض")}
              </button>
            </div>
            {d.photos?.some((p) => !p.done) && (
              <small>
                {t(
                  "Unanalysed photos stay in this tab and won’t be submitted.",
                  "الصور غير المحللة تبقى في هذه الصفحة ولن تُرسل.",
                )}
              </small>
            )}
            {draftError && (
              <p role="alert">
                {t("Draft storage full. Keep this tab open.", "مساحة الحفظ ممتلئة. أبقِ الصفحة مفتوحة.")}
              </p>
            )}
            {formError && <p role="alert">{formError}</p>}
            {!missing && !duplicates.length && !!d.lots.length && (
              <>
                <label className="tick">
                  <input
                    id="global-verify-check"
                    type="checkbox"
                    checked={globalVerified}
                    onChange={(e) => {
                      setGlobalVerified(e.target.checked);
                      setFormError("");
                    }}
                  />
                  {d.lots.every(l=>destination(l)==="compost")
                    ? t("I confirm the weights and contamination checks.", "أؤكد الأوزان وفحوص التلوث.")
                    : t("I confirm weights, readings, handling and ingredient declarations.", "أؤكد الأوزان والقراءات والتداول وإقرارات المكونات.")}
                </label>
                {w.settings?.auto_approve_eligible !== false && (
                  <label className="tick">
                    <input type="checkbox" checked={autoRelease} onChange={(e) => setAutoRelease(e.target.checked)} />
                    {t("Auto-release eligible items only", "إفراج تلقائي عن الأصناف المؤهلة فقط")}
                  </label>
                )}
              </>
            )}
          </section>
        </fieldset>
      </form>
      <Modal open={!!reviewOffer} onClose={() => setReviewOffer(null)} title={t("Review changes", "مراجعة التعديلات")}>
        {reviewOffer && (
          <>
            <strong>
              {reviewOffer.site} · {reviewOffer.minutes} {t("min", "د")}
            </strong>
            {reviewOffer.lots.map((l, i) => (
              <div className="outcome-line" key={i}>
                <span>{l.name}</span>
                <strong>
                  {kg(l.grams)} {t("kg", "كغ")}
                </strong>
              </div>
            ))}
            <div className="modal-actions">
              <Button type="button" onClick={() => setReviewOffer(null)}>
                {t("Back", "رجوع")}
              </Button>
              <Button type="button" className="button" onClick={() => save(reviewOffer)}>
                {t("Resubmit", "إعادة الإرسال")}
              </Button>
            </div>
          </>
        )}
      </Modal>

    </div>
  );
}
