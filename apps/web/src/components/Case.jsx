"use client";
import {useState, useEffect} from "react";
import Link from "next/link";
import {Copy, ExternalLink, QrCode, Camera, Check, ShieldAlert, CheckCircle2, Sparkles, Cpu} from "lucide-react";
import Intake from "./Intake";
import {api, post, kg, time, money, terminal, Badge, status} from "./Workspace";
import {Modal, PromptDialog} from "./Modal";

const STEPS = [
  {key: "review", en: "Safety review", ar: "مراجعة السلامة"},
  {key: "matching", en: "Partner match", ar: "تخصيص الشريك"},
  {key: "booked", en: "Booked", ar: "حجز النقل"},
  {key: "in_transit", en: "In transit", ar: "في الطريق"},
  {key: "completed", en: "Verified receipt", ar: "استلام مؤكد"},
];

function stepIndex(b) {
  if (["review", "correction"].includes(b.status)) return 0;
  if (["awaiting_recipient", "partial", "unplaced", "booking_required"].includes(b.status)) return 1;
  if (b.status === "booked") return 2;
  if (["in_transit", "discrepancy"].includes(b.status)) return 3;
  if (b.status === "completed") return 4;
  return -1;
}

function Stepper({b, t}) {
  const idx = stepIndex(b);
  if (idx < 0) return null;
  return (
    <nav aria-label="Progress" className="stepper-wrap">
      <ol className="stepper">
        {STEPS.map((s, i) => {
          const state = i < idx ? "done" : i === idx ? "active" : "todo";
          return (
            <li key={s.key} className={state} aria-current={i === idx ? "step" : undefined}>
              <span className="step-dot">{i < idx ? <Check size={12}/> : i + 1}</span>
              <span>{t(s.en, s.ar)}</span>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

function Scan({ctx: {id, t, setError}}) {
  const [info, set] = useState(), [weight, change] = useState("");
  async function scan(confirm) {
    try {
      const r = await post("scan/" + encodeURIComponent(id), {confirm, grams: Math.round(Number(weight) * 1000)});
      set(r);
      change(kg(r.grams));
    } catch (e) { setError(e.message); }
  }
  useEffect(() => { scan(false); }, [id]);
  return info ? (
    <section>
      <h2>{info.name} · {info.batch}</h2>
      <p>{kg(info.grams)} kg</p>
      {info.confirmed ? (
        <p className="pill ok">{t("Handoff recorded","تم تسجيل التسليم")}</p>
      ) : (
        <>
          {info.action === "receive" && (
            <label>{t("Received weight (kg)","الوزن المستلم (كغ)")}
              <input type="number" step="0.001" min="0" value={weight} onChange={e => change(e.target.value)}/>
            </label>
          )}
          <button type="button" className="button" disabled={weight === ""} onClick={() => scan(true)}>
            {info.action === "pickup" ? t("Confirm pickup","تأكيد الجمع") : t("Confirm receipt","تأكيد الاستلام")}
          </button>
        </>
      )}
    </section>
  ) : null;
}

function Route({ctx: {w, t, can, act, setError}, l, b, onPrompt, onShowQr}) {
  const cur = w.settings?.currency || "AED";
  const tz = w.settings?.timezone || "Asia/Dubai";
  const total = Object.values(l.split).reduce((a, v) => a + v, 0);
  const [weight, set] = useState(kg(total));
  useEffect(() => { set(kg(total)); }, [l.status, total]);

  const active = !terminal.includes(b.status) && b.status !== "paused";
  const actionBtn = (a, en, ar, primary = false) => can(a) && (
    <button
      type="button"
      className={primary ? "button" : ""}
      disabled={["accept", "receive"].includes(a) && weight === ""}
      onClick={() => {
        if (a === "book") {
          onPrompt({
            title: t("Record confirmed booking","تسجيل تأكيد الحجز"),
            description: `${l.name} · ${kg(total)} kg`,
            label: t("Carrier confirmation reference","رقم تأكيد الناقل"),
            defaultValue: w.demo ? "SIM-" + l.id : "",
            submitLabel: t("Save booking","حفظ الحجز"),
            onSubmit: note => act("book", {leg: l.id, grams: Math.round(Number(weight) * 1000), note}),
          });
        } else {
          act(a, {leg: l.id, grams: Math.round(Number(weight) * 1000), note: ""});
        }
      }}
    >
      {t(en, ar)}
    </button>
  );

  return (
    <div className="route">
      <div className="bar"><b>{l.name} · {kg(total)} kg</b><Badge s={l.status} t={t}/></div>
      <p>{Object.entries(l.split).filter(([, v]) => v).map(([i, v]) => b.lots[i]?.name + " " + kg(v) + " kg").join(", ")} · {money(l.price, cur)} · {l.eta} min · {l.distance} {t("km","كم")}</p>
      {l.booking && <small>{t("Carrier ref:","مرجع الناقل:")} {l.booking}</small>}
      {l.delivered && <p>{t("Received","المستلم")} {kg(l.received)} kg · {time(l.delivered, tz)}</p>}
      {active && (
        <div className="actions">
          {((l.status === "offered" && can("accept")) || (l.status === "picked" && can("receive"))) && (
            <label className="inline-num">{t("Weight (kg)","الوزن")}<input type="number" step=".001" min="0" max={kg(total)} value={weight} onChange={e => set(e.target.value)}/></label>
          )}
          {l.status === "offered" && <>{actionBtn("accept","Accept","قبول",true)}{actionBtn("full","No space","ممتلئ")}{actionBtn("decline","Decline","رفض")}</>}
          {l.status === "accepted" && <>{actionBtn("book","Record booking","سجل الحجز",true)}{actionBtn("decline","Decline","رفض")}</>}
          {l.status === "booked" && actionBtn("pickup","Confirm pickup","تأكيد الجمع",true)}
          {l.status === "picked" && actionBtn("receive","Confirm receipt","تأكيد الاستلام",true)}
          {["picked","booked"].includes(l.status) && (
            <>
              {actionBtn("driver_cancel","Driver cancelled","ألغى السائق")}
              {["admin","demo","operations"].includes(w.role) && (
                <button type="button" onClick={() => onShowQr(l)}>
                  <QrCode size={15}/>{t("Show QR","رمز التسليم")}
                </button>
              )}
            </>
          )}
          {l.status === "discrepancy" && can("resolve") && (
            <button type="button" className="button" onClick={() => onPrompt({
              title: t("Reconcile weight mismatch","تسوية فرق الوزن"),
              description: `${l.name} — ${t("Expected","المتوقع")} ${kg(total)} kg, ${t("received","المستلم")} ${kg(l.received)} kg`,
              label: t("Account for the missing weight","سبب الفرق"),
              submitLabel: t("Reconcile","تسوية"),
              onSubmit: note => act("resolve", {leg: l.id, note}),
            })}>{t("Reconcile","تسوية")}</button>
          )}
        </div>
      )}
    </div>
  );
}

export default function Case({ctx}) {
  const {id, w, t, act, can, setError, section} = ctx;
  const cur = w.settings?.currency || "AED";
  const tz = w.settings?.timezone || "Asia/Dubai";
  const [choices, choose] = useState({});
  const [note, setNote] = useState("");
  const [dialog, setDialog] = useState(null);
  const [qrModal, setQrModal] = useState(null);
  const [copiedQr, setCopiedQr] = useState(false);

  useEffect(() => () => {
    if (qrModal?.imgUrl) URL.revokeObjectURL(qrModal.imgUrl);
  }, [qrModal]);

  const b = w.batches.find(x => x.id === id);
  if (section === "handoff") return <Scan ctx={ctx}/>;
  if (!b) return <section><p>{t("This record is unavailable for your role or workspace.","هذا السجل غير متاح لهذا الدور.")}</p></section>;
  if (b.status === "correction" && can("correct")) return <Intake ctx={ctx} correction={b}/>;

  const review = b.status === "review", active = !terminal.includes(b.status);

  async function pdf() {
    try {
      const a = document.createElement("a");
      a.href = URL.createObjectURL(await api("report/" + id));
      a.download = id + ".pdf";
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    } catch (e) { setError(e.message); }
  }

  async function openQr(leg) {
    const phase = leg.status === "booked" ? "pickup" : "dropoff";
    try {
      const blob = await api("qr/" + b.id + "/" + leg.id + "/" + phase);
      const imgUrl = URL.createObjectURL(blob);
      const token = leg[phase];
      const handoffPath = token ? `/handoff/${token}` : "";
      const fullUrl = handoffPath ? `${location.origin}${handoffPath}` : "";
      setCopiedQr(false);
      setQrModal({
        imgUrl,
        phase,
        partnerName: leg.name,
        grams: Object.values(leg.split).reduce((a, v) => a + v, 0),
        handoffPath,
        fullUrl,
      });
    } catch (e) {
      setError(e.message);
    }
  }

  function promptReason(action, title, label) {
    setDialog({
      title,
      label,
      submitLabel: t("Confirm","تأكيد"),
      onSubmit: text => act(action, {note: text}),
    });
  }

  return <>
    <section>
      <div className="bar"><h2>{b.site}</h2><Badge t={t} s={b.status}/></div>
      <p>{t("Deliver by","الموعد")} {time(b.deadline, tz)} · {kg(b.metrics.total)} kg · {money(b.metrics.cost, cur)} / {money(b.budget, cur)}</p>
      <Stepper b={b} t={t}/>

      {b.status === "recalled" && <div className="alert">{t("Recalled — stop distribution and notify carrier & recipient.","تم الاسترجاع — أوقف التوزيع وأبلغ الناقل والمستلم.")}</div>}
      {b.status === "paused" && <div className="alert">{t("On hold — supervisor clearance required to resume.","معلّق — يتطلب موافقة المشرف للمتابعة.")}</div>}
      {b.remaining > 0 && active && (
        <div className="alert bar">
          <span>{kg(b.remaining)} kg {t("unassigned","غير مخصص")}</span>
          {can("replan") && b.status !== "paused" && (
            <button type="button" onClick={() => setDialog({
              title: t("Replan with updated budget","إعادة التخطيط"),
              label: t(`Transport limit (${cur})`,"ميزانية النقل"),
              type: "number",
              step: "0.01",
              min: String(b.metrics.cost / 100),
              defaultValue: String(b.budget / 100),
              submitLabel: t("Replan routes","إعادة التخطيط"),
              onSubmit: v => act("replan", {budget: Math.round(Number(v) * 100)}),
            })}>{t("Replan","أعد التخطيط")}</button>
          )}
        </div>
      )}

      {(() => {
        const autoReleased = (b.events || []).some(e => e.action === "decisions_recorded" && e.actor === "Food Safety Agent");
        return (
          <div className="agent-strip">
            <span className="pill subtle"><Sparkles size={13}/>{t("Perception:","التحليل:")} {b.analysis_summary || b.photo_url ? t("AI extracted","ذكاء اصطناعي") : t("Manual","يدوي")}</span>
            <span className={"pill " + (b.eligible.every(Boolean) ? "ok" : "warn")}>
              <ShieldAlert size={13}/>{t("Safety Agent:","السلامة:")} {autoReleased ? t("Auto-released","إفراج تلقائي") : `${b.eligible.filter(Boolean).length}/${b.lots.length} ${t("eligible","مؤهل")}`}
            </span>
            <span className="pill subtle"><Cpu size={13}/>{t("Planner:","المخطط:")} {b.legs.length ? `${b.legs.filter(l => l.status !== "cancelled").length} ${t("active route(s)","مسار نشط")}` : t("Waiting for release","بانتظار الموافقة")}</span>
          </div>
        );
      })()}

      <div className="actions">
        {b.status === "completed" && ["admin","demo","operations","supervisor","analyst"].includes(w.role) && (
          <button type="button" className="button" onClick={pdf}>{t("Download receipt report","تحميل التقرير")}</button>
        )}
        {["partial","unplaced"].includes(b.status) && can("close_balance") && (
          <button type="button" onClick={() => promptReason("close_balance", t("Document unplaced balance","توثيق الكمية المتبقية"), t("Disposal or retention record","سجل التخلص أو الاحتفاظ"))}>{t("Document unplaced balance","توثيق الكمية المتبقية")}</button>
        )}
        {active && can("pause") && b.status !== "correction" && b.status !== "paused" && (
          <button type="button" onClick={() => promptReason("pause", t("Put rescue on hold","تعليق الطلب"), t("Reason for hold","سبب التعليق"))}>{t("Put on hold","تعليق")}</button>
        )}
        {b.status === "paused" && can("resume") && (
          <button type="button" className="button" onClick={() => promptReason("resume", t("Resume after review","متابعة بعد المراجعة"), t("Supervisor clearance reference","مرجع موافقة المشرف"))}>{t("Resume after review","متابعة")}</button>
        )}
        {active && b.legs.every(l => ["accepted","offered","cancelled"].includes(l.status)) && can("cancel") && (
          <button type="button" onClick={() => promptReason("cancel", t("Cancel rescue","إلغاء الطلب"), t("Cancellation reason","سبب الإلغاء"))}>{t("Cancel rescue","إلغاء الطلب")}</button>
        )}
        {(active || b.status === "completed") && can("recall") && (
          <button type="button" onClick={() => promptReason("recall", t("Recall and stop distribution","استرجاع وإيقاف التوزيع"), t("Recall reason & incident reference","سبب الاسترجاع والمرجع"))}>{t("Recall and stop","استرجاع وإيقاف")}</button>
        )}
      </div>
    </section>

    {(b.photo_url || b.analysis_summary) && (
      <section className="case-photo-card">
        <h2><Camera size={17} style={{verticalAlign: "-3px", marginInlineEnd: 6}}/>{t("Intake photo & AI summary","صورة المطبخ وملخص الذكاء الاصطناعي")}</h2>
        <div className={b.photo_url ? "analysis-grid" : ""}>
          {b.photo_url && <div className="photo-preview"><img src={b.photo_url} alt={b.site}/></div>}
          <div>
            {b.analysis_summary && <p className="scene-summary">{b.analysis_summary}</p>}
            <small>{t("EXIF stripped · Verify physical readings before release.","تمت إزالة الموقع · تحقق من القراءات الفعلية قبل الإفراج.")}</small>
          </div>
        </div>
      </section>
    )}

    <div className="split">
      <div>
        <section>
          <h2>{t("Food lots","الأصناف")}</h2>
          {review && b.agent_eligible && (can("agent_review") || can("review")) && (
            <div className="agent-banner">
              <div>
                <b><CheckCircle2 size={15} style={{verticalAlign: "-2px", marginInlineEnd: 5}}/>{t("Food Safety Agent ready","وكيل سلامة الغذاء جاهز")}</b>
                <small>{b.agent_reason}</small>
              </div>
              <button type="button" className="button" onClick={() => act("agent_review")}>
                <Sparkles size={15}/>{t("Auto-release & match","إفراج تلقائي وتخصيص")}
              </button>
            </div>
          )}
          {b.lots.map((l, i) => {
            const issues = b.lot_issues?.[i] || [];
            return (
            <div className="route" key={i}>
              <div className="bar">
                <b>{l.name} · {kg(l.grams)} kg</b>
                <span className={"pill " + (b.eligible[i] ? "ok" : "warn")}>
                  {b.eligible[i] ? <><CheckCircle2 size={13}/>{t("Eligible","مؤهل")}</> : <><ShieldAlert size={13}/>{t("Blocked","محظور")}</>}
                </span>
              </div>
              <p>{l.temp ?? "—"} °C · {l.hours ?? "—"} h · {status(l.packaging, t)} · {l.category.replace("_", " ")} · {l.allergens.join(", ") || t("No allergens","بلا حساسية")}</p>
              <small>{l.checked ? t("Verified","تم التحقق") : t("Unverified","غير مؤكد")} · {l.expired === true ? t("Expired","منتهي") : l.expired === false ? t("In date","صالح") : t("Expiry unknown","صلاحية مجهولة")}{l.halal ? " · Halal" : ""}{l.vegetarian ? " · Vegetarian" : ""}{l.resale ? ` · ${t("Resale OK","البيع مسموح")}` : ""}</small>
              {!b.eligible[i] && (
                <div className="alert" style={{marginTop: 10}}>
                  <b>{t("Why donation is blocked:","سبب حظر التبرع:")}</b>
                  {issues.length > 0 ? (
                    <ul className="safety-flags">
                      {issues.map((iss, j) => <li key={j}><ShieldAlert size={13}/><span><b>{iss.rule}</b> — {iss.message}</span></li>)}
                    </ul>
                  ) : (
                    <p style={{margin: "4px 0 0"}}>{t("Check temperature, packaging, expiry, and verification.","راجع الحرارة والتغليف والصلاحية والتحقق.")}</p>
                  )}
                  {review && can("review") && <small>{t("Tip: Click Request correction below so the kitchen can update packaging or readings.","نصيحة: اضغط طلب تصحيح ليقوم المطبخ بتحديث التغليف أو القراءات.")}</small>}
                </div>
              )}
              {review && can("review") ? (
                <select aria-label={l.name} value={choices[i] || ""} onChange={e => choose({...choices, [i]: e.target.value})}>
                  <option value="">{t("Choose a decision","اختر قراراً")}</option>
                  {b.eligible[i] && <option value="release">{t("Release for distribution","السماح بالتوزيع")}</option>}
                  <option value="reject">{t("Exclude","استبعاد")}</option>
                  <option value="recycle">{t("Processing / compost only","للمعالجة فقط")}</option>
                </select>
              ) : <small>{status(l.decision, t)}</small>}
            </div>
          );})}
          {review && can("review") && (
            <>
              <label>{t("Supervisor log / note","مرجع المشرف")}
                <input value={note} placeholder={t("e.g. HACCP #H-104","مثال: H-104")} onChange={e => setNote(e.target.value)}/>
              </label>
              <div className="actions">
                <button type="button" className="button" disabled={!note.trim() || b.lots.some((_, i) => !choices[i])} onClick={() => act("review", {note, decisions: b.lots.map((_, i) => choices[i])})}>{t("Confirm decisions","تأكيد")}</button>
                <button type="button" disabled={!note.trim()} onClick={() => act("return", {note})}>{t("Request correction","طلب تصحيح")}</button>
                <button type="button" disabled={!note.trim()} onClick={() => act("reject", {note})}>{t("Reject batch","رفض الطلب")}</button>
              </div>
            </>
          )}
        </section>
        {b.legs.length > 0 && (
          <section>
            <h2>{t("Routes","المسارات")}</h2>
            {b.legs.map(l => <Route key={l.id} ctx={ctx} l={l} b={b} onPrompt={setDialog} onShowQr={openQr}/>)}
          </section>
        )}
      </div>
      <div>
        <section>
          <div className="bar"><h2>{t("Planning","التخطيط")}</h2><span className="pill subtle">{t("Charity → Buyer → Processor","جمعية ← مشترٍ ← معالج")}</span></div>
          {b.alternatives?.length > 0 && <>
            <h3>{t("Backup options","خيارات بديلة")}</h3>
            {b.alternatives.map((n, i) => <article key={i}>{n.name}<small>{kg(n.grams)} kg · {money(n.price, cur)} · {n.eta} min</small></article>)}
          </>}
          {b.reasons.length > 0 && <h3>{t("Skipped partners","شركاء مستبعدون")}</h3>}
          {b.reasons.map(([n, r]) => <article key={n}>{n}<small>{status(r, t)}</small></article>)}
          <p>{t("Confirmed receipts:","الاستلام المؤكد:")} <b>{kg(b.metrics.received)} kg</b></p>
        </section>
        <section>
          <h2>{t("Activity","النشاط")}</h2>
          {[...b.events].reverse().map((e, i) => <div className="event" key={i}><b>{status(e.action, t)}</b> {e.note}<small>{e.actor} · {time(e.at, tz)}</small></div>)}
        </section>
      </div>
    </div>

    <PromptDialog
      open={!!dialog}
      onClose={() => setDialog(null)}
      onSubmit={val => dialog?.onSubmit?.(val)}
      title={dialog?.title || ""}
      description={dialog?.description}
      label={dialog?.label || ""}
      defaultValue={dialog?.defaultValue || ""}
      type={dialog?.type || "text"}
      step={dialog?.step}
      min={dialog?.min}
      submitLabel={dialog?.submitLabel || t("Confirm","تأكيد")}
      cancelLabel={t("Cancel","إلغاء")}
    />

    <Modal
      open={!!qrModal}
      onClose={() => setQrModal(null)}
      title={qrModal?.phase === "pickup" ? t("Pickup Handoff QR","رمز تسليم الجمع") : t("Delivery Receipt QR","رمز تأكيد الاستلام")}
    >
      {qrModal && (
        <div className="qr-modal-body">
          <p><b>{qrModal.partnerName}</b> · {kg(qrModal.grams)} kg</p>
          <img src={qrModal.imgUrl} width={220} height={220} alt="Handoff QR code"/>
          <small>{t("Scan with the assigned courier or recipient device to confirm chain-of-custody.","امسح الرمز بجهاز السائق أو المستلم لتوثيق التسليم.")}</small>
          {qrModal.fullUrl && (
            <div className="actions" style={{justifyContent: "center"}}>
              <button type="button" onClick={() => { navigator.clipboard?.writeText(qrModal.fullUrl); setCopiedQr(true); }}>
                <Copy size={15}/>{copiedQr ? t("Link copied","تم النسخ") : t("Copy handoff link","نسخ الرابط")}
              </button>
              <Link className="button" href={qrModal.handoffPath} onClick={() => setQrModal(null)}>
                <ExternalLink size={15}/>{t("Open handoff screen","فتح شاشة التسليم")}
              </Link>
            </div>
          )}
        </div>
      )}
    </Modal>
  </>;
}
