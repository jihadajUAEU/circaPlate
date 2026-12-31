"use client";
import { useRef, useState } from "react";
import { Camera, Upload, Mic, Sparkles, Trash2 } from "lucide-react";
import { Modal } from "./Modal";
import { api } from "./workspaceApi";
import { parseNote } from "./inference";

async function prepare(file) {
  if (!file.type.startsWith("image/") || file.size > 8000000 || !file.size) throw Error();
  const image = await createImageBitmap(file);
  const canvas = document.createElement("canvas");
  const scale = Math.min(1, 1280 / Math.max(image.width, image.height));
  canvas.width = Math.round(image.width * scale);
  canvas.height = Math.round(image.height * scale);
  canvas.getContext("2d").drawImage(image, 0, 0, canvas.width, canvas.height);
  image.close();
  let data = canvas.toDataURL("image/jpeg", 0.78);
  if (data.length > 490000) data = canvas.toDataURL("image/jpeg", 0.52);
  const hash = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(data));
  return { id: Array.from(new Uint8Array(hash)).join("-"), data };
}

export default function Photos({
  ctx,
  d,
  patch,
  note,
  setNote,
  sound,
  setSound,
  voice,
  recording,
  working,
  setWorking,
  apply,
  voiceLang, setVoiceLang, voiceConsent, setVoiceConsent, voiceError,
}) {
  const { t } = ctx;
  const gallery = useRef(),
    camera = useRef();
  const [preview, show] = useState("");
  const [message, report] = useState("");
  const [processing, setProcessing] = useState(false);
  const abortRef = useRef(null);
  const photos = d.photos || [];
  const pending = photos.filter((p) => !p.done);
  const busy = working || recording;
  const changedNote = note.trim() && note.trim() !== d.lastNote;
  async function add(files) {
    if (busy) return;
    setWorking(true);
    report("");
    const next = [...photos],
      errors = new Set();
    try {
      for (const f of files) {
        if (next.length >= 5) {
          errors.add(t("Five photos maximum. Remove one to add another.", "الحد خمس صور. احذف صورة لإضافة أخرى."));
          break;
        }
        try {
          const item = await prepare(f);
          if (next.some((p) => p.id === item.id)) {
            errors.add(t("Duplicate photo skipped.", "تم تخطي الصورة المكررة."));
            continue;
          }
          next.push({ ...item, num: Math.max(0, ...next.map((p) => p.num), ...d.lots.map((l) => l.source || 0)) + 1 });
        } catch {
          errors.add(t("Choose a readable image up to 8 MB.", "اختر صورة صالحة بحجم يصل إلى ٨ ميغابايت."));
        }
      }
      if (next.length !== photos.length) patch({ photos: next });
      report([...errors].join(" "));
    } finally {
      setWorking(false);
    }
  }
  function input(e) {
    const files = Array.from(e.target.files);
    e.target.value = "";
    add(files);
  }
  async function analyse() {
    if (processing) return;
    if (!pending.length && !sound && note.trim()) {
      // Local note extraction: explicit facts become confirm-each suggestions.
      const parsed = parseNote(note.trim());
      try { apply({ trays: [{ ...parsed, provenance: parsed.provenance }], scene_summary: "", provenance: parsed.provenance }, []); }
      catch (e) { report(e.message); }
      return;
    }
    if (busy || (!pending.length && !changedNote && !sound)) return;
    setProcessing(true);
    setWorking(true);
    report("");
    const controller = new AbortController();
    abortRef.current = controller;
    try {
      const body = new FormData();
      body.append("site", d.site);
      body.append("note", note.trim());
      if (sound) body.append("audio", sound, "voice.webm");
      for (const p of pending) body.append("photo", await (await fetch(p.data)).blob(), "tray-" + p.num + ".jpg");
      const result = await api("extract", { method: "POST", body, signal: AbortSignal.any([controller.signal, AbortSignal.timeout(75000)]) });
      apply(result, pending);
      setSound(null);
    } catch (e) {
      report(e.name === "AbortError"
        ? t("Analysis cancelled. Nothing was changed — run it again or enter dishes manually.", "أُلغي التحليل. لم يتغير شيء.")
        : t(e.message + " Enter dishes manually or try again.", "تعذر التحليل. أدخل الأصناف يدوياً أو أعد المحاولة."));
    } finally {
      setProcessing(false);
      setWorking(false);
    }
  }
  return (
    <div
      className="capture-zone"
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => {
        e.preventDefault();
        add(Array.from(e.dataTransfer.files));
      }}
    >
      <input hidden ref={gallery} type="file" accept="image/*" multiple onChange={input} />
      <input hidden ref={camera} type="file" accept="image/*" capture="environment" onChange={input} />
      <div className="actions">
        <button type="button" disabled={busy || photos.length === 5} onClick={() => camera.current.click()}>
          <Camera size={16} />
          {t("Take photo", "التقاط صورة")}
        </button>
        <button type="button" disabled={busy || photos.length === 5} onClick={() => gallery.current.click()}>
          <Upload size={16} />
          {t("Upload photos", "رفع صور")}
        </button>
        <small>
          {photos.length}/5 · {t("8 MB each", "٨ ميغابايت للصورة")}
        </small>
      </div>
      <div className="photo-strip">
        {photos.map((p) => (
          <div key={p.id}>
            <button type="button" onClick={() => show(p.data)}>
              <img src={p.data} alt={t("Photo ", "صورة ") + p.num} />
              {p.num} {p.empty ? t("Check", "راجع") : p.done ? "✓" : ""}
            </button>
            <button
              type="button"
              disabled={busy}
              aria-label={t("Remove photo ", "حذف صورة ") + p.num}
              onClick={() => {
                patch({
                  photos: photos.filter((x) => x !== p),
                  lots: d.lots.map((l) => (l.source === p.num ? { ...l, source: null } : l)),
                });
                report(p.done ? t("Photo removed. Review its dishes below.", "حُذفت الصورة. راجع الأصناف أدناه.") : "");
              }}
            >
              <Trash2 size={14} />
            </button>
          </div>
        ))}
      </div>
      <Modal title={t("Photo preview", "معاينة الصورة")} open={!!preview} onClose={() => show("")} maxWidth={900}>
        {preview && <img src={preview} alt={t("Surplus", "الفائض")} style={{ width: "100%" }} />}
      </Modal>
      <label className="note-label" htmlFor="kitchen-note">{t("Kitchen note / voice transcript — edit before analysing", "ملاحظة المطبخ / نص الصوت — عدّل قبل التحليل")}</label>
      <div className="capture-tools">
        <textarea
          id="kitchen-note"
          disabled={busy}
          maxLength={8000}
          rows={2}
          value={note}
          placeholder={t("e.g. 2 kg tomato soup, sealed, 4 C, prepared 1 hour ago, in date, contains milk", "مثال: ٢ كغ شوربة، محكم، ٤ درجات")}
          onChange={(e) => setNote(e.target.value)}
        />
        <label className="voice-lang">{t("Voice language","لغة الصوت")}
          <select value={voiceLang} onChange={e=>setVoiceLang(e.target.value)} aria-label={t("Voice language","لغة الصوت")}>
            <option value="en">English</option><option value="ar">العربية</option>
          </select></label>
        <label className="tick voice-consent"><input type="checkbox" checked={voiceConsent} onChange={e=>setVoiceConsent(e.target.checked)} /> {t("Voice consent: audio sent only on analyse, not saved in draft; transcript stays editable here.","موافقة الصوت: يُرسل عند التحليل فقط ولا يُحفظ في المسودة.")}</label>
        <button type="button" disabled={working || !ctx.ai} title={!ctx.ai?t("Cloud analysis unavailable","التحليل السحابي غير متاح"):undefined} onClick={voice} aria-pressed={recording}>
          <Mic size={15} />
          {recording ? t("● Recording — Stop", "● تسجيل — إيقاف") : sound ? t("Recorded ✓", "سُجّل ✓") : t("Voice", "صوت")}
        </button>
        {voiceError && <p className="voice-error" role="alert">{voiceError}</p>}
        {processing ? (
          <button type="button" className="button" onClick={()=>abortRef.current?.abort()}>
            {t("Analysing… Cancel", "جارٍ التحليل… إلغاء")}
          </button>
        ) : (
        <button
          type="button"
          className="button"
          disabled={(!ctx.ai && !note.trim()) || recording || (!pending.length && !sound && !note.trim())}
          title={!pending.length && !sound && !note.trim() ? t("Add a photo, voice note or typed note first","أضف صورة أو ملاحظة أولاً") : undefined}
          onClick={analyse}
        >
          <Sparkles size={15} />
          {pending.length
            ? t("Analyse photos", "تحليل الصور") + " · " + pending.length
            : d.lastNote && note.trim()===d.lastNote
              ? t("Re-run analysis", "إعادة التحليل")
              : t("Analyse with AI", "تحليل ذكي")}
        </button>)}
        {!pending.length && !sound && !note.trim() && <small>{t("Add a photo, voice note or typed note to enable analysis.","أضف صورة أو ملاحظة لتفعيل التحليل.")}</small>}
      </div>
      {!ctx.ai && (
        <small>
          {t("Cloud analysis unavailable. Enter dishes below.", "التحليل السحابي غير متاح. أدخل الأصناف أدناه.")}
        </small>
      )}
      {working && !processing && <small role="status">{t("Preparing photos…", "تجهيز الصور…")}</small>}
      {photos.some((p) => p.done && !p.url) && (
        <small>{t("Analysis complete. Some photos were not stored.", "اكتمل التحليل. لم تُحفظ بعض الصور.")}</small>
      )}
      {message && (
        <p className="photo-message" role="alert">
          {message}
        </p>
      )}
    </div>
  );
}
