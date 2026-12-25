"use client";
import {DemoFood} from "./FoodThumbnail";
import {Driver,Recommended} from "./FieldWork";
import {AnswerRequest,SafetyReview} from "./Requests";
import DispatchDecision from "./DispatchDecision";

import {Button} from "./ui/button";
import {useState, useEffect} from "react";
import Link from "next/link";
import {Copy, ExternalLink, QrCode, Camera, Check, ShieldAlert, CheckCircle2, Sparkles, Cpu, MessageSquare, BookOpen, Compass} from "lucide-react";
import {Receipt, reasonOptions, WeightBar} from "./Outcomes";
import {DispatchSummary, openLegs} from "./DispatchSummary";
import {foodLabel} from "./foodLabels";
import AgentTimeline from "./AgentTimeline";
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
    <nav aria-label={t("Progress","التقدم")} className="stepper-wrap">
      <div className="step-compact">{t(`Step ${idx+1} of 5`,`الخطوة ${idx+1} من ٥`)} · {t(STEPS[idx].en, STEPS[idx].ar)}</div>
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
  const [signature,sign]=useState(""),[reading,setReading]=useState("");
  async function scan(confirm) {
    try {
      const r = await post("scan/" + encodeURIComponent(id), {confirm, signature:signature.trim(),temperature:reading===""?null:Number(reading), grams: Math.round(Number(weight) * 1000)});
      set(r);
      change(kg(r.grams));
    } catch (e) { setError(e.message); }
  }
  useEffect(() => { scan(false); }, [id]);
  return info ? (
    <section>
      <h2>{info.name} · {info.batch}</h2>
      <p>{kg(info.grams)} {t("kg","كغ")}</p>
      {info.confirmed ? (
        <p className="pill ok">{t("Handoff recorded","تم تسجيل التسليم")}</p>
      ) : (
        <>
          {info.action==="pickup"?<label>{t("Pickup temperature (°C, optional)","حرارة الجمع (اختياري)")}<input type="number" value={reading} onChange={e=>setReading(e.target.value)}/></label>:
            <label>{t("Type your name to sign (optional)","التوقيع بالاسم (اختياري)")}<input maxLength={80} value={signature} onChange={e=>sign(e.target.value)}/></label>}
          {info.action === "receive" && (
            <label>{t("Received weight (kg)","الوزن المستلم (كغ)")}
              <input type="number" step="0.001" min="0" value={weight} onChange={e => change(e.target.value)}/>
            </label>
          )}
          <Button type="button" className="button" disabled={weight === ""} onClick={() => scan(true)}>
            {info.action === "pickup" ? t("Confirm pickup","تأكيد الجمع") : t("Confirm receipt","تأكيد الاستلام")}
          </Button>
        </>
      )}
    </section>
  ) : null;
}

function Route({ctx: {w, t, can, act, setError, load, ai}, l, b, onPrompt, onShowQr}) {
  const cur = w.settings?.currency || "AED";
  const tz = w.settings?.timezone || "Asia/Dubai";
  const total = Object.values(l.split).reduce((a, v) => a + v, 0);
  const [weight, set] = useState(kg(total));
  const [signature,sign]=useState("");
  const [nlpOpen, setNlpOpen] = useState(false);
  const [nlpMsg, setNlpMsg] = useState("");
  const [nlpBusy, setNlpBusy] = useState(false);
  const [nlpResult, setNlpResult] = useState(null);
  useEffect(() => { set(kg(total)); }, [l.status, total]);

  async function runNegotiate(textOverride) {
    const msg = (textOverride ?? nlpMsg).trim();
    if (!msg) return;
    setNlpBusy(true);
    setError("");
    try {
      const res = await post("agents/negotiate", {batch: b.id, leg: l.id, message: msg, execute: true});
      setNlpResult(res);
      setNlpMsg("");
      await load();
    } catch (e) {
      setError(e.message);
    } finally {
      setNlpBusy(false);
    }
  }

  const active = !terminal.includes(b.status) && b.status !== "paused";
  const canNegotiate = ai && active && l.status === "offered" && ["demo","admin","operations","recipient"].includes(w.role);
  const actionBtn = (a, en, ar, primary = false) => can(a) && (
    <Button
      type="button"
      className={primary ? "button" : ""}
      disabled={["accept", "receive"].includes(a) && (weight === "" || Number(weight)<0 || Number(weight)>Number(kg(total)))}
      onClick={() => {
        if (a === "book") {
          onPrompt({
            title: t("Record confirmed booking","تسجيل تأكيد الحجز"),
            description: `${b.site} → ${l.name} · ${kg(total)} ${t("kg","كغ")}${w.demo ? t(" · Simulation only"," · محاكاة فقط") : ""}`,
            label: t("Carrier confirmation reference","رقم تأكيد الناقل"),
            defaultValue: w.demo ? "SIM-" + l.id : "",
            submitLabel: t("Save booking","حفظ الحجز"),
            onSubmit: note => act("book", {leg: l.id, grams: Math.round(Number(weight) * 1000), note}),
          });
        } else {
          act(a, {leg: l.id, signature:signature.trim(), grams: Math.round(Number(weight) * 1000), note: ""});
        }
      }}
    >
      {t(en, ar)}
      {["receive","accept"].includes(a) && weight !== "" && <span aria-hidden="true"> · {weight} {t("kg","كغ")}</span>}
    </Button>
  );

  return (
    <div className="route">
      <div className="bar"><b>{l.name} · {kg(total)} {t("kg","كغ")}</b><small>{t("Tier","المستوى")} {l.tier} · {l.feed?t("Animal feed","علف حيواني"):t(["","Donation","Sale","Recovery"][l.tier],["","تبرع","بيع","تدوير"][l.tier])}</small><Badge s={l.status} t={t}/></div>
      <p>{Object.entries(l.split).filter(([, v]) => v).map(([i, v]) => b.lots[i]?.name + " " + kg(v) + t(" kg"," كغ")).join(t(", ","، "))} · {money(l.price, cur)} · {l.eta} {t("min","دقيقة")} · {l.distance} {t("km","كم")}</p>
      {l.status==="picked" && can("receive") && weight!=="" && Number(weight)!==Number(kg(total)) && <p role="status">{t("Received weight differs from the booked load. Verify before confirming.","الوزن مختلف، تحقق قبل التأكيد")}</p>}
      {l.status==="booked" && can("assign_driver") && (w.drivers?.length>0 || l.driver) && <label>{t("Assigned driver","السائق المعين")}
        <select value={l.driver||""} onChange={e=>act("assign_driver",{leg:l.id,driver:e.target.value})}>
          <option value="">{t("Site courier","سائق الموقع")}</option>
          {w.drivers.map(d=><option key={d.id} value={d.id}>{d.name}</option>)}
        </select></label>}
      {l.pickup_temp!=null && <small>{t("Pickup","الجمع")} · {l.pickup_temp} °C</small>}
      {l.signature && <small>{t("Signed by","توقيع")} · {l.signature}</small>}
      {l.status==="picked" && can("receive") && <label>{t("Type your name to sign the receipt (optional)","اكتب اسمك لتوقيع الإيصال (اختياري)")}<input maxLength={80} value={signature} onChange={e=>sign(e.target.value)}/></label>}
      {l.booking && <small>{t("Carrier ref:","مرجع الناقل:")} {l.booking}</small>}
      {l.delivered && <p>{t("Received","المستلم")} {kg(l.received)} {t("kg","كغ")} · {time(l.delivered, tz, t)}</p>}
      {active && (
        <div className="actions">
          {((l.status === "offered" && can("accept")) || (l.status === "picked" && can("receive"))) && (
            <label className="inline-num">{t("Weight (kg)","الوزن")}<input type="number" step=".001" min="0" max={kg(total)} value={weight} onChange={e => set(e.target.value)}/></label>
          )}
          {l.status === "offered" && <>{actionBtn("accept","Accept","قبول",true)}{actionBtn("full","No space","ممتلئ")}{actionBtn("decline","Decline","رفض")}</>}
          {canNegotiate && (
            <Button type="button" onClick={() => setNlpOpen(o => !o)}>
              <MessageSquare size={15}/>{t("AI Partner Reply","رد ذكي")}
            </Button>
          )}
          {l.status === "accepted" && <>{actionBtn("book","Record booking","سجل الحجز",true)}{actionBtn("decline","Decline","رفض")}</>}
          {l.status === "booked" && actionBtn("pickup","Confirm pickup","تأكيد الجمع",true)}
          {l.status === "picked" && actionBtn("receive","Confirm receipt","تأكيد الاستلام",true)}
          {["picked","booked"].includes(l.status) && (
            <>
              {actionBtn("driver_cancel","Driver cancelled","ألغى السائق")}
              {["admin","demo","operations"].includes(w.role) && (
                <Button type="button" onClick={() => onShowQr(l)}>
                  <QrCode size={15}/>{t("Show QR","رمز التسليم")}
                </Button>
              )}
            </>
          )}
          {l.status === "discrepancy" && can("resolve") && (
            <Button type="button" className="button" onClick={() => onPrompt({
              title: t(`Reconcile ${kg(total-l.received)} kg`,`تسوية فرق ${kg(total-l.received)} كغ`),
              description: <>
                <b>{l.name}</b>
                <div className="bar outcome-line">
                  <span>{t("Expected","المتوقع")}<strong className="quantity">{kg(total)} {t("kg","كغ")}</strong></span>
                  <span>{t("Received","المستلم")}<strong className="quantity">{kg(l.received)} {t("kg","كغ")}</strong></span>
                </div>
                <WeightBar values={[l.received, total-l.received]}/>
                {t("Only the weight actually received counts toward diversion.","يُحتسب الوزن المستلم فعلياً فقط في نسبة التحويل.")}
                {b.remaining > 0 && <p>{kg(b.remaining)} {t("kg unassigned is separate from this shortage.","كغ غير مخصصة منفصلة عن هذا النقص.")}</p>}
              </>,
              reasons: reasonOptions(t), reasonLabel: t("Reason for shortage","سبب النقص"),
              label: t("Account for the missing weight","سبب الفرق"),
              submitLabel: t(`Confirm ${kg(l.received)} kg received`,`تأكيد استلام ${kg(l.received)} كغ`),
              onSubmit: (note,reason) => act("resolve", {leg: l.id, note, reason}),
            })}>{t("Reconcile","تسوية")}</Button>
          )}
        </div>
      )}

      {nlpOpen && canNegotiate && (
        <div className="agent-card">
          <div className="bar">
            <b><MessageSquare size={14} style={{verticalAlign: "-2px", marginInlineEnd: 5}}/>{t("Partner Negotiation Agent","وكيل تفاوض الشركاء")}</b>
            <small>{t("Type any multilingual WhatsApp reply","اكتب أي رد طبيعي بالعربية أو الإنجليزية")}</small>
          </div>
          <div className="chip-row" style={{marginBottom: 8}}>
            {[
              `We can only take ${Math.max(1, Math.floor(kg(total) / 2))} kg right now`,
              "Sorry, our fridge is full today",
              "نعم، يمكننا استلام الكمية كاملة الآن",
              "الثلاجة ممتلئة اليوم",
            ].map(ex => (
              <Button type="button" key={ex} className="chip" disabled={nlpBusy} onClick={() => runNegotiate(ex)}>{ex}</Button>
            ))}
          </div>
          <div className="note-row">
            <input
              value={nlpMsg}
              placeholder={t("e.g. We can take 8 kg, send driver now","مثال: يمكننا استلام ٨ كغ الآن")}
              onChange={e => setNlpMsg(e.target.value)}
            />
            <Button type="button" className="button" disabled={nlpBusy || !nlpMsg.trim()} onClick={() => runNegotiate()}>
              {nlpBusy ? t("Interpreting…","جارٍ التحليل…") : t("Send","إرسال")}
            </Button>
          </div>
        </div>
      )}

      {nlpResult && (
        <div className="agent-result" aria-live="polite">
          <div className="pill-row" style={{marginTop: 0}}>
            <span className="pill accent"><Sparkles size={12}/>{nlpResult.model} · {(nlpResult.elapsed_ms / 1000).toFixed(1)}s</span>
            <span className="pill subtle">{t("Intent:","النية:")} {nlpResult.intent} ({Math.round((nlpResult.confidence ?? 0) * 100)}%)</span>
            {nlpResult.executed && <span className="pill ok">{t("Executed:","نُفّذ:")} {nlpResult.executed_action}</span>}
          </div>
          <small><b>{t("Reasoning:","التحليل:")}</b> {nlpResult.reasoning}</small>
          {nlpResult.reply_message && <small><b>{t("Auto-reply:","الرد المقترح:")}</b> “{nlpResult.reply_message}”</small>}
        </div>
      )}
    </div>
  );
}

export default function Case({ctx}) {
  const {id, w, t, act, can, setError, section} = ctx;
  const cur = w.settings?.currency || "AED";
  const tz = w.settings?.timezone || "Asia/Dubai";
  const [manualDispatch,setManualDispatch]=useState(false);
  const [choices, choose] = useState({});
  const [farm,setFarm]=useState(""),[feedRef,setFeedRef]=useState(""),[verified,setVerified]=useState(false);
  const [note, setNote] = useState("");
  const [dialog, setDialog] = useState(null);
  const [qrModal, setQrModal] = useState(null);
  const [copiedQr, setCopiedQr] = useState(false);
  const [haccpQ, setHaccpQ] = useState("");
  const [haccpBusy, setHaccpBusy] = useState(false);
  const [haccpAdvice, setHaccpAdvice] = useState(null);
  const [dispatchQ, setDispatchQ] = useState("");
  const [dispatchBusy, setDispatchBusy] = useState(false);
  const [dispatchAdvice, setDispatchAdvice] = useState(null);

  async function askHaccp() {
    setHaccpBusy(true); setError("");
    try {
      setHaccpAdvice(await post("agents/haccp-advise", {batch: id, question: haccpQ}));
      setHaccpQ("");
      await ctx.load();
    } catch (e) { setError(e.message); }
    finally { setHaccpBusy(false); }
  }

  async function askDispatch() {
    setDispatchBusy(true); setError("");
    try {
      setDispatchAdvice(await post("agents/dispatch-advise", {batch: id, question: dispatchQ}));
      setDispatchQ("");
      await ctx.load();
    } catch (e) { setError(e.message); }
    finally { setDispatchBusy(false); }
  }

  useEffect(() => () => {
    if (qrModal?.imgUrl) URL.revokeObjectURL(qrModal.imgUrl);
  }, [qrModal]);

  const b = w.batches.find(x => x.id === id);
  if (section === "handoff") return <Scan ctx={ctx}/>;
  if (!b) return <section><p>{t("This record is unavailable for your role or workspace.","هذا السجل غير متاح لهذا الدور.")}</p></section>;
  if (w.role==="courier") return <Driver ctx={ctx} b={b}/>;
  if (b.kitchen_request && b.status==="correction") return <section>
    <h2>{t("Kitchen checks requested","تم طلب فحوصات المطبخ")}</h2>
    {can("answer_checks")?<AnswerRequest ctx={ctx} b={b} key={b.kitchen_request.id}/>:<p>{b.kitchen_request.message}</p>}
    {b.parent && <Link href={"/rescues/"+b.parent}>{t("Original rescue","الطلب الأصلي")} · {b.parent}</Link>}
  </section>;
  if (b.status === "correction" && can("correct")) return <Intake ctx={ctx} correction={b}/>;

  const farms=w.demo && b.lots.length===1 && b.lots[0].category==="produce" && b.eligible[0] && !b.lots[0].allergens.length ?
    w.partners.filter(n=>n.kind==="farm" && n.approval && n.state==="available" && n.free>=b.lots[0].grams && n.origin.toLowerCase()===b.site.toLowerCase()) : [];
  const feed=choices[0]==="feed";
  const review = b.status === "review", active = !terminal.includes(b.status);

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
    {b.parent && <p><Link href={"/rescues/"+b.parent}>{t("Original rescue","الطلب الأصلي")} · {b.parent}</Link></p>}
    {b.separated?.map(child=><p key={child}><Link href={"/rescues/"+child}>{t("Separate review","مراجعة منفصلة")} · {child}</Link></p>)}
    {review && can("split_review") && <Recommended b={b} ctx={ctx}/>}
    {review && can("request_checks") && !b.eligible.every(Boolean) && <SafetyReview ctx={ctx} b={b} key={b.id+":"+b.lots.length}/>}
    {["partial","unplaced"].includes(b.status) && can("replan") && <DispatchDecision b={b} ctx={ctx} key={w.version}/>}
    <section className="case-head" data-role={w.role}>
      {w.demo && w.role==="demo" && active && <small>{t("Next role","الدور التالي")} · {{
        review:t("Food Safety Supervisor","مشرف السلامة"), correction:t("Kitchen / Chef","المطبخ"),
        awaiting_recipient:t("Recipient Partner","المستلم"), booking_required:t("Operations / Dispatch","النقل"),
        booked:t("Courier / Driver","السائق"), in_transit:t("Recipient Partner","المستلم")
      }[b.status] || t("Review routes","مراجعة المسارات")}</small>}
      <div className="bar"><Badge t={t} s={b.status}/></div>
      <p>{t("Deliver by","الموعد")} {time(b.deadline, tz, t)} · {kg(b.metrics.total)} {t("kg","كغ")} · {money(b.metrics.cost, cur)} / {money(b.budget, cur)}</p>
      {b.illustration!=null && <div className="demo-evidence">
        <DemoFood index={b.illustration} label={b.lots[0].name}/>
        <div>
          <small>{t("Simulation · illustrative image","محاكاة · صورة توضيحية")}</small>
          <h3>{b.lots[0].name}</h3>
          <b>{b.legs[0].name} · {kg(b.legs[0].received)} {t("kg","كغ")}</b>
          <p>{t("Pickup","الجمع")} · {time(b.legs[0].collected,tz,t)} · {b.legs[0].pickup_temp} °C</p>
          <p>{t("Delivery","التسليم")} · {time(b.legs[0].delivered,tz,t)} · {b.legs[0].booking}</p>
          <small>{b.events.find(e=>e.action==="decisions_recorded")?.note}</small>
        </div>
      </div>}
      <Stepper b={b} t={t}/>
      <AgentTimeline batch={b} t={t} tz={tz} running={
        haccpBusy ? t("Checking safety…","مراجعة السلامة…") :
        dispatchBusy ? t("Simulating routes…","محاكاة المسارات…") :
        ctx.busy ? t("Updating rescue…","تحديث الطلب…") : null
      }/>

      {b.status === "recalled" && <div className="alert">{t("Recalled — stop distribution and notify carrier & recipient.","تم الاسترجاع — أوقف التوزيع وأبلغ الناقل والمستلم.")}</div>}
      {b.status === "paused" && <div className="alert">{t("On hold — supervisor clearance required to resume.","معلّق — يتطلب موافقة المشرف للمتابعة.")}</div>}
      {b.remaining > 0 && active && <DispatchSummary b={b} ctx={ctx} prompt={setDialog}/>}
      {b.status === "completed" && ["admin","demo","operations","supervisor","analyst"].includes(w.role) &&
        <Receipt b={b} t={t} setError={setError}/>}
      {(() => {
        const autoReleased = (b.events || []).some(e => e.action === "decisions_recorded" && e.actor === "Food Safety Agent");
        return (
          <div className="agent-strip">
            <span className="pill subtle"><Sparkles size={13}/>{t("Source","المصدر")} {b.illustration!=null || b.photo_url==="/demo-rice.jpg" ? t("Demo sample","مثال تجريبي") : b.analysis_summary ? t("AI extracted","ذكاء اصطناعي") : b.photo_url ? t("Photo","صورة") : t("Manual","يدوي")}</span>
            <span className={"pill " + (b.eligible.every(Boolean) ? "ok" : "warn")}>
              <ShieldAlert size={13}/>{t("Safety","السلامة")} {autoReleased ? t("Auto-released","إفراج تلقائي") : `${b.eligible.filter(Boolean).length}/${b.lots.length} ${t("eligible","مؤهل")}`}
            </span>
            <span className="pill subtle"><Cpu size={13}/>{t("Planner:","المخطط:")} {!["review","correction"].includes(b.status) ? `${active ? openLegs(b).length : 0} ${t("active routes","مسارات نشطة")}` : t("Waiting for release","بانتظار الموافقة")}</span>
          </div>
        );
      })()}

      <div className="actions">
        {active && can("pause") && b.status !== "correction" && b.status !== "paused" && (
          <Button type="button" onClick={() => promptReason("pause", t("Put rescue on hold","تعليق الطلب"), t("Reason for hold","سبب التعليق"))}>{t("Pause entire rescue","تعليق الطلب بالكامل")}</Button>
        )}
        {b.status === "paused" && can("resume") && (
          <Button type="button" className="button" onClick={() => promptReason("resume", t("Resume after review","متابعة بعد المراجعة"), t("Supervisor clearance reference","مرجع موافقة المشرف"))}>{t("Resume after review","متابعة")}</Button>
        )}
        {active && b.legs.every(l => ["accepted","offered","cancelled"].includes(l.status)) && can("cancel") && (
          <Button type="button" className="danger" onClick={() => promptReason("cancel", t("Cancel rescue","إلغاء الطلب"), t("Cancellation reason","سبب الإلغاء"))}>{t("Cancel rescue","إلغاء الطلب")}</Button>
        )}
        {(active || b.status === "completed") && can("recall") && (
          <Button type="button" className="danger" onClick={() => promptReason("recall", t("Recall and stop distribution","استرجاع وإيقاف التوزيع"), t("Recall reason & incident reference","سبب الاسترجاع والمرجع"))}>{t("Recall and stop","استرجاع وإيقاف")}</Button>
        )}
      </div>
    </section>

    {((b.photo_url && b.photo_url!=="/demo-rice.jpg") || b.analysis_summary) && (
      <details className="case-photo-card"><summary>{t("View intake photo and analysis","عرض الصورة والتحليل")}</summary>
        <h2><Camera size={17} style={{verticalAlign: "-3px", marginInlineEnd: 6}}/>{t("Intake photo & AI summary","صورة المطبخ وملخص الذكاء الاصطناعي")}</h2>
        <div className={b.photo_url ? "analysis-grid" : ""}>
          {b.photo_url && <div className="photo-preview"><img src={b.photo_url} alt={b.site}/></div>}
          <div>
            {b.analysis_summary && <p className="scene-summary">{b.analysis_summary}</p>}
            <small>{t("EXIF stripped · Verify physical readings before release.","تمت إزالة الموقع · تحقق من القراءات الفعلية قبل الإفراج.")}</small>
          </div>
        </div>
      </details>
    )}

    <div className="split">
      <div>
        {b.legs.some(l => l.status !== "cancelled") && (
          <section>
            <h2>{t("Routes","المسارات")}</h2>
            {w.role==="courier" && <small>{w.kitchens?.find(k=>k.name===b.site)?.address}</small>}
            {b.legs.filter(l => l.status !== "cancelled").map(l => <Route key={l.id} ctx={ctx} l={l} b={b} onPrompt={setDialog} onShowQr={openQr}/>)}
          </section>
        )}
        <section>
          <details open={review || !b.legs.length}>
          <summary className="section-title">{t("Food lots","الأصناف")} · {b.lots.length}</summary>
          {review && b.agent_eligible && (can("agent_review") || can("review")) && (
            <div className="agent-banner">
              <div>
                <b><CheckCircle2 size={15} style={{verticalAlign: "-2px", marginInlineEnd: 5}}/>{t("Food Safety Agent ready","وكيل سلامة الغذاء جاهز")}</b>
                <small>{b.agent_reason}</small>
              </div>
              <Button type="button" className="button" onClick={() => act("agent_review")}>
                <Sparkles size={15}/>{t("Auto-release & match","إفراج تلقائي وتخصيص")}
              </Button>
            </div>
          )}
          {review && can("review") && b.eligible.some(v=>!v) && <div className="attention">
            {b.lots.filter((_,i)=>!b.eligible[i]).map(l=>l.name).join(", ")} · {t("Check before release","تحقق قبل الإفراج")}
          </div>}
          <div id="decisions" className="decision-tools">{review && can("review") && (
            <>
              <label className="tick"><input type="checkbox" checked={manualDispatch} onChange={e=>setManualDispatch(e.target.checked)}/>
                {t("Let dispatch choose recipients before offering","اختيار المستلمين يدوياً قبل تقديم العروض")}</label>
              <label>{t("Supervisor log / note","مرجع المشرف")}
                <input value={note} placeholder={t("e.g. HACCP #H-104","مثال: H-104")} onChange={e => setNote(e.target.value)}/>
              </label>
              <div className="actions">
                <Button type="button" className="button" disabled={(feed && (!verified || feedRef.trim().length<4 || !farms.some(n=>n.id===farm))) || !note.trim() || b.lots.some((_, i) => !choices[i])} onClick={() => act("review", {note, farm, feed_reference:feedRef, feed_verified:verified, manual_dispatch:manualDispatch, decisions: b.lots.map((_, i) => choices[i])})}>{t("Confirm decisions","تأكيد")}</Button>
                <Button type="button" disabled={!note.trim()} onClick={() => act("return", {note})}>{t("Request correction","طلب تصحيح")}</Button>
                <Button type="button" disabled={!note.trim()} onClick={() => act("reject", {note})}>{t("Reject batch","رفض الطلب")}</Button>
              </div>
            </>
          )}</div>
            {review && can("review") && <div className="review-count">
            <span>{t("Decisions","القرارات")} · {b.lots.filter((_,i)=>choices[i]).length} / {b.lots.length}</span>
            <progress max={b.lots.length} value={b.lots.filter((_,i)=>choices[i]).length}/>
          </div>}
          {b.lots.map((l,i)=>({l,i})).sort((a,c)=>Number(b.eligible[a.i])-Number(b.eligible[c.i])).map(({l,i}) => {
            const issues = b.lot_issues?.[i] || [];
            return (
            <div className="route lot-review" key={i}>
              <div className="bar">
                <b>{l.name} · {kg(l.grams)} {t("kg","كغ")}</b>
                <span className={"pill " + (b.eligible[i] ? "ok" : "warn")}>
                  {b.eligible[i] ? <><CheckCircle2 size={13}/>{t("Eligible","مؤهل")}</> : <><ShieldAlert size={13}/>{t("Blocked","محظور")}</>}
                </span>
              </div>
              <p className="reading-summary">{l.temp ?? "—"} °C · {l.hours ?? "—"} {t("h","س")} · {status(l.packaging, t)} · {status(l.category,t)} · {l.allergens.map(a => foodLabel(a,t)).join(t(", ","، ")) || t("No allergens","بلا حساسية")}</p>
              <small>{l.checked ? t("Verified","تم التحقق") : t("Unverified","غير مؤكد")} · {l.expired === true ? t("Expired","منتهي") : l.expired === false ? t("In date","صالح") : t("Expiry unknown","صلاحية مجهولة")}{l.halal ? t(" · Halal"," · حلال") : ""}{l.vegetarian ? t(" · Vegetarian"," · نباتي") : ""}{l.resale ? ` · ${t("Resale OK","البيع مسموح")}` : ""}</small>
              {!b.eligible[i] && (
                <div className="alert" style={{marginTop: 10}}>
                  <b>{t("Why donation is blocked:","سبب حظر التبرع:")}</b>
                  {issues.length > 0 ? (
                    <ul className="safety-flags">
                      {issues.map((iss, j) => <li key={j}><ShieldAlert size={13}/><span><b>{iss.rule}</b> — {foodLabel(iss.code, t, iss.message)}</span></li>)}
                    </ul>
                  ) : (
                    <p style={{margin: "4px 0 0"}}>{t("Check temperature, packaging, expiry, and verification.","راجع الحرارة والتغليف والصلاحية والتحقق.")}</p>
                  )}
                  {review && can("review") && <small>{t("Tip: Click Request correction below so the kitchen can update packaging or readings.","نصيحة: اضغط طلب تصحيح ليقوم المطبخ بتحديث التغليف أو القراءات.")}</small>}
                </div>
              )}
              {review && can("review") ? (
                <select className="lot-decision" aria-label={l.name} value={choices[i] || ""} onChange={e => choose({...choices, [i]: e.target.value})}>
                  <option value="">{t("Choose a decision","اختر قراراً")}</option>
                  {b.eligible[i] && <option value="release">{t("Release for distribution","السماح بالتوزيع")}</option>}
                  {!!farms.length && <option value="feed">{t("Animal feed · separate review","علف حيواني · مراجعة منفصلة")}</option>}
                  <option value="reject">{t("Exclude","استبعاد")}</option>
                  <option value="recycle">{t("Processing / compost only","للمعالجة فقط")}</option>
                </select>
              ) : <small>{status(l.decision, t)}</small>}
              {review && feed && can("review") && <div className="fields">
                <label>{t("Approved farm and species","المزرعة المعتمدة ونوع الحيوان")}<select value={farm} onChange={e=>{setFarm(e.target.value);setVerified(false);setFeedRef("")}}>
                <option value="">{t("Choose farm","اختر المزرعة")}</option>
                {farms.map(n=><option key={n.id} value={n.id}>{n.name} · {n.species}</option>)}</select></label>
                <label>{t("Feed eligibility reference","مرجع أهلية العلف")}<input value={feedRef} maxLength={100} onChange={e=>{setFeedRef(e.target.value);setVerified(false)}}/></label>
                <label className="tick"><input type="checkbox" checked={verified} onChange={e=>setVerified(e.target.checked)}/>{t("Demo only. I reviewed separate authorization for this lot, farm and species.","محاكاة فقط. راجعت موافقة مستقلة لهذا الصنف والمزرعة ونوع الحيوان.")}</label>
              </div>}
              {l.feed_reference && <small>{t("Feed review","مراجعة العلف")} · {l.feed_reference}</small>}
            </div>
          );})}
          {review && can("request_checks") && b.eligible.every(Boolean) && <details><summary>{t("Request additional kitchen checks","طلب فحوص إضافية")}</summary><SafetyReview ctx={ctx} b={b}/></details>}
          {review && can("review") && <a className="queue-action" href="#decisions">{t("Back to decisions","الرجوع إلى القرارات")} ↑</a>}
          {ctx.ai && active && ["demo","admin","supervisor","chef","operations"].includes(w.role) && (
            <div className="agent-card">
              <div className="bar">
                <b><BookOpen size={15} style={{verticalAlign: "-2px", marginInlineEnd: 5}}/>{t("HACCP Food-Safety Advisor (RAG)","مستشار سلامة الغذاء (RAG)")}</b>
                <Button type="button" disabled={haccpBusy} onClick={askHaccp}>
                  <Sparkles size={14}/>{haccpBusy ? t("Analyzing…","جارٍ التحليل…") : t("Advise on lots","استشارة السلامة")}
                </Button>
              </div>
              <div className="note-row" style={{marginTop: 8}}>
                <input
                  value={haccpQ}
                  placeholder={t("Optional question: e.g. How do we make the open trays safe to donate?","سؤال اختياري: كيف نعالج الصواني المفتوحة للتبرع؟")}
                  onChange={e => setHaccpQ(e.target.value)}
                />
              </div>
              {haccpAdvice && (
                <div className="agent-result" aria-live="polite">
                  <details className="advisor-sources"><summary>{t("Sources and model","المصادر والنموذج")}</summary><div className="pill-row" style={{marginTop: 0}}>
                    <span className="pill accent"><Sparkles size={12}/>{haccpAdvice.model} · {haccpAdvice.retrieval_mode} · {(haccpAdvice.elapsed_ms / 1000).toFixed(1)}s</span>
                    {(haccpAdvice.citations || []).map((c, ci) => (
                      <span key={ci} className="pill subtle" title={c.relevance}>{c.rule_code}</span>
                    ))}
                  </div></details>
                  <p className="scene-summary">{haccpAdvice.summary}</p>
                  {haccpAdvice.answer && <p style={{margin: "4px 0 8px", fontSize: 13}}>{haccpAdvice.answer}</p>}
                  {(haccpAdvice.lot_guidance || []).map((g, gi) => (
                    <div key={gi} className="detected-item" style={{marginTop: 8}}>
                      <div className="bar">
                        <b>{g.lot_name}</b>
                        <span className={"pill " + (g.recommended_action === "release" ? "ok" : "warn")}>{g.recommended_action}</span>
                      </div>
                      <small>{g.rationale}</small>
                      {g.remediation_steps?.length > 0 && (
                        <ul className="remediation-list">
                          {g.remediation_steps.map((s, si) => <li key={si}>{s}</li>)}
                        </ul>
                      )}
                    </div>
                  ))}
                  <small>{haccpAdvice.disclaimer}</small>
                </div>
              )}
            </div>
          )}
          </details>
        </section>
        </div>
      <div>
        <section>
          <div className="bar"><h2>{t("Planning","التخطيط")}</h2><span className="pill subtle">{t("Charity → Buyer → Processor","جمعية ← مشترٍ ← معالج")}</span></div>
          {active && b.alternatives?.length > 0 && <>
            <h3>{t("Backup options","خيارات بديلة")}</h3>
            {b.alternatives.map((n, i) => <article key={i}>{n.name}<small>{kg(n.grams)} {t("kg","كغ")} · {money(n.price, cur)} · {n.eta} {t("min","دقيقة")}</small></article>)}
          </>}
          {active && b.reasons.length > 0 && !b.remaining && <h3>{t("Skipped partners","شركاء مستبعدون")}</h3>}
          {active && !b.remaining && b.reasons.map(([n, r]) => <article key={n}>{n}<small>{status(r, t)}</small></article>)}
          <p>{t("Confirmed receipts:","الاستلام المؤكد:")} <b>{kg(b.metrics.received)} {t("kg","كغ")}</b></p>

          {ctx.ai && active && ["demo","admin","operations","supervisor"].includes(w.role) && (
            <div className="agent-card">
              <div className="bar">
                <b><Compass size={15} style={{verticalAlign: "-2px", marginInlineEnd: 5}}/>{t("Dispatch Exception Copilot","مساعد تحسين النقل")}</b>
                <Button type="button" disabled={dispatchBusy} onClick={askDispatch}>
                  <Sparkles size={14}/>{dispatchBusy ? t("Simulating…","جارٍ المحاكاة…") : t("Analyze bottlenecks","تحليل المسارات")}
                </Button>
              </div>
              <div className="note-row" style={{marginTop: 8}}>
                <input
                  value={dispatchQ}
                  placeholder={t("Optional: e.g. How can we place the remaining kg?","سؤال اختياري: كيف نخصص الكمية المتبقية؟")}
                  onChange={e => setDispatchQ(e.target.value)}
                />
              </div>
              {dispatchAdvice && (
                <div className="agent-result" aria-live="polite">
                  <div className="pill-row" style={{marginTop: 0}}>
                    <span className="pill accent"><Sparkles size={12}/>{dispatchAdvice.model} · {dispatchAdvice.simulations_run} {t("optimizer sims","محاكاة")} · {(dispatchAdvice.elapsed_ms / 1000).toFixed(1)}s</span>
                  </div>
                  <p className="scene-summary">{dispatchAdvice.diagnosis}</p>
                  {(dispatchAdvice.recommendations || []).map((rec, ri) => (
                    <div key={ri} className="detected-item" style={{marginTop: 8}}>
                      <div className="bar">
                        <b>{rec.title}</b>
                        {rec.expected_extra_kg > 0 && <span className="pill ok">+{rec.expected_extra_kg} kg</span>}
                      </div>
                      <small>{rec.rationale}</small>
                      {rec.action_type === "replan" && rec.suggested_budget_minor != null && can("replan") && b.remaining > 0 && active && b.status !== "paused" && (
                        <div className="actions" style={{marginTop: 8}}>
                          <Button type="button" className="button" onClick={() => act("replan", {budget: rec.suggested_budget_minor})}>
                            {t("Apply budget & replan","تطبيق الميزانية وإعادة التخطيط")} ({money(rec.suggested_budget_minor, cur)})
                          </Button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </section>
        <section>
          <details><summary className="section-title">{t("Activity","النشاط")}</summary>
          {b.legs.filter(l => l.status === "cancelled").map(l => <div key={l.id} className="event">
            <b>{t("Cancelled route","مسار ملغى")}</b> · {l.name} · {kg(Object.values(l.split).reduce((a,v) => a+v,0))} {t("kg","كغ")}
          </div>)}
          {[...b.events].reverse().map((e, i) => <div className="event" key={i}><b>{status(e.action, t)}</b> {e.note}<small>{e.actor} · {time(e.at, tz, t)}</small></div>)}
          </details>
        </section>
      </div>
    </div>

    <PromptDialog
      open={!!dialog}
      onClose={() => setDialog(null)}
      onSubmit={(val,reason) => dialog?.onSubmit?.(val,reason)}
      reasons={dialog?.reasons}
      reasonLabel={dialog?.reasonLabel}
      reasonPlaceholder={t("Choose a reason","اختر السبب")}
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
          <p><b>{qrModal.partnerName}</b> · {kg(qrModal.grams)} {t("kg","كغ")}</p>
          <img src={qrModal.imgUrl} width={220} height={220} alt="Handoff QR code"/>
          <small>{t("Scan with the assigned courier or recipient device to confirm chain-of-custody.","امسح الرمز بجهاز السائق أو المستلم لتوثيق التسليم.")}</small>
          {qrModal.fullUrl && (
            <div className="actions" style={{justifyContent: "center"}}>
              <Button type="button" onClick={() => { navigator.clipboard?.writeText(qrModal.fullUrl); setCopiedQr(true); }}>
                <Copy size={15}/>{copiedQr ? t("Link copied","تم النسخ") : t("Copy handoff link","نسخ الرابط")}
              </Button>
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
