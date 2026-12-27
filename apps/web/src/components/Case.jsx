"use client";
import {DietNote} from "./Dietary";
import {Recovery} from "./Matching";
import {LinkedReviews} from "./Destinations";
import {useState, useEffect} from "react";
import Link from "next/link";
import {Copy, ExternalLink, QrCode, Camera, Sparkles, MessageSquare, BookOpen, Compass} from "lucide-react";
import {Driver, Recommended, localName} from "./FieldWork";
import {AnswerRequest, SafetyReview} from "./Requests";
import DispatchDecision from "./DispatchDecision";
import {Button} from "./ui/button";
import {Receipt, reasonOptions, WeightBar} from "./Outcomes";
import {DispatchSummary} from "./DispatchSummary";
import {foodLabel} from "./foodLabels";
import AgentTimeline from "./AgentTimeline";
import Intake from "./Intake";
import {api, post, kg, time, money, terminal, Badge, status} from "./workspaceApi";
import {Modal, PromptDialog} from "./Modal";

function Scan({ctx: {id, t, setError}}) {
  const [info, set] = useState(), [weight, change] = useState("");
  const [signature, sign] = useState(""), [reading, setReading] = useState("");
  async function scan(confirm) {
    try {
      const r = await post("scan/" + encodeURIComponent(id), {
        confirm,
        signature: signature.trim(),
        temperature: reading === "" ? null : Number(reading),
        grams: Math.round(Number(weight) * 1000),
      });
      set(r);
      change(kg(r.grams));
    } catch (e) { setError(e.message); }
  }
  useEffect(() => { scan(false); }, [id]);
  return info ? (
    <section className="field-shell">
      <h1>{info.name}</h1>
      <p>{kg(info.grams)} {t("kg", "كغ")}</p>
      {info.confirmed ? (
        <p className="pill ok">{t("Handoff recorded", "تم تسجيل التسليم")}</p>
      ) : (
        <>
          {info.action === "pickup" ? (
            <label>{t("Pickup temperature (°C, optional)", "حرارة الجمع (اختياري)")}<input type="number" value={reading} onChange={e => setReading(e.target.value)}/></label>
          ) : (
            <label>{t("Sign with your name (optional)", "التوقيع بالاسم (اختياري)")}<input maxLength={80} value={signature} onChange={e => sign(e.target.value)}/></label>
          )}
          {info.action === "receive" && (
            <label>{t("Received weight (kg)", "الوزن المستلم (كغ)")}<input type="number" step="0.001" min="0" value={weight} onChange={e => change(e.target.value)}/></label>
          )}
          <div className="actions">
            <Button type="button" className="button" disabled={weight === ""} onClick={() => scan(true)}>
              {info.action === "pickup" ? t("Confirm Pickup", "تأكيد الجمع") : t("Confirm Receipt", "تأكيد الاستلام")}
            </Button>
          </div>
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
  const [signature, sign] = useState("");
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
    } catch (e) { setError(e.message); }
    finally { setNlpBusy(false); }
  }

  const active = !terminal.includes(b.status) && b.status !== "paused";
  const canNegotiate = (!w.shared||w.role==="recipient") && ai && active && l.status === "offered" && ["demo", "admin", "operations", "recipient"].includes(w.role);
  const actionBtn = (a, en, ar, primary = false) => can(a) && (
    <Button
      type="button"
      className={primary ? "button" : ""}
      disabled={["accept", "receive"].includes(a) && (weight === "" || Number(weight) < 0 || Number(weight) > Number(kg(total)))}
      onClick={() => {
        if (a === "book") {
          onPrompt({
            title: t("Record carrier booking", "تسجيل حجز الناقل"),
            description: `${b.site} → ${l.name} · ${kg(total)} ${t("kg", "كغ")}`,
            label: t("Carrier reference", "مرجع الناقل"),
            defaultValue: "",
            submitLabel: t("Save booking", "حفظ الحجز"),
            onSubmit: note => act("book", {batch: b.id, leg: l.id, grams: Math.round(Number(weight) * 1000), note}),
          });
        } else {
          act(a, {batch: b.id, leg: l.id, signature: signature.trim(), grams: Math.round(Number(weight) * 1000), note: ""});
        }
      }}
    >
      {t(en, ar)}
      {["receive", "accept"].includes(a) && weight !== "" && <span> · {weight} {t("kg", "كغ")}</span>}
    </Button>
  );

  return (
    <div className="route">
      <div className="bar">
        <strong>{localName(l.name, t)} · {kg(total)} {t("kg", "كغ")}</strong>
        <Badge s={l.status} t={t}/>
      </div>
      <small>
        {Object.entries(l.split).filter(([, v]) => v).map(([i, v]) => `${b.lots[i]?.name} ${kg(v)} ${t("kg", "كغ")}`).join(", ")} · {money(l.price, cur)} · {l.eta} {t("min", "د")}
      </small>
      {l.status === "booked" && can("assign_driver") && (w.drivers?.length > 0 || l.driver) && (
        <label style={{maxWidth: 260}}>
          {t("Assigned driver", "السائق المعين")}
          <select value={l.driver || ""} onChange={e => act("assign_driver", {batch: b.id, leg: l.id, driver: e.target.value})}>
            <option value="" disabled={w.shared}>{t("Unassigned", "غير معين")}</option>
            {w.drivers.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}
          </select>
        </label>
      )}
      {l.pickup_temp != null && <small>{t("Pickup temp:", "حرارة الجمع:")} {l.pickup_temp} °C</small>}
      {l.booking && <small>{t("Carrier ref:", "مرجع الناقل:")} {l.booking}</small>}
      {l.delivered && <small>{t("Received", "المستلم")} {kg(l.received)} {t("kg", "كغ")} · {time(l.delivered, tz, t)}</small>}
      {l.status === "picked" && can("receive") && (
        <label style={{maxWidth: 320}}>
          {t("Sign receipt (optional)", "توقيع الإيصال (اختياري)")}
          <input maxLength={80} value={signature} onChange={e => sign(e.target.value)}/>
        </label>
      )}

      {active && (
        <div className="actions">
          {((l.status === "offered" && can("accept")) || (l.status === "picked" && can("receive"))) && (
            <label className="inline-num">
              <span>{t("Weight (kg)", "الوزن")}</span>
              <input type="number" step=".001" min="0" max={kg(total)} value={weight} onChange={e => set(e.target.value)}/>
            </label>
          )}
          {l.status === "offered" && <>{actionBtn("accept", "Accept", "قبول", true)}{actionBtn("full", "Full", "ممتلئ")}{actionBtn("decline", "Decline", "رفض")}</>}
          {canNegotiate && (
            <Button type="button" onClick={() => setNlpOpen(o => !o)}>
              <MessageSquare size={14}/> {t("Partner Reply", "رد الشريك")}
            </Button>
          )}
          {l.status === "accepted" && <>{actionBtn("book", "Book Transport", "حجز النقل", true)}{actionBtn("decline", "Decline", "رفض")}</>}
          {l.status === "booked" && actionBtn("pickup", "Confirm Pickup", "تأكيد الجمع", true)}
          {l.status === "picked" && actionBtn("receive", "Confirm Receipt", "تأكيد الاستلام", true)}
          {["picked", "booked"].includes(l.status) && (
            <>
              {["admin", "demo", "operations"].includes(w.role) && (
                <Button type="button" onClick={() => onShowQr(l)}><QrCode size={14}/> {t("Custody QR", "رمز التسليم")}</Button>
              )}
              {actionBtn("driver_cancel", "Driver Cancelled", "إلغاء السائق")}
            </>
          )}
          {l.status === "discrepancy" && can("resolve") && (
            <Button type="button" className="button" onClick={() => onPrompt({
              title: t(`Reconcile ${kg(total - l.received)} kg`, `تسوية فرق ${kg(total - l.received)} كغ`),
              description: (
                <>
                  <strong>{l.name}</strong>
                  <div className="bar outcome-line">
                    <span>{t("Expected", "المتوقع")}: <strong>{kg(total)} {t("kg", "كغ")}</strong></span>
                    <span>{t("Received", "المستلم")}: <strong>{kg(l.received)} {t("kg", "كغ")}</strong></span>
                  </div>
                  <WeightBar values={[l.received, total - l.received]}/>
                </>
              ),
              reasons: reasonOptions(t),
              reasonLabel: t("Reason for shortage", "سبب النقص"),
              label: t("Notes", "ملاحظات"),
              submitLabel: t(`Confirm ${kg(l.received)} kg`, `تأكيد ${kg(l.received)} كغ`),
              onSubmit: (note, reason) => act("resolve", {batch: b.id, leg: l.id, note, reason}),
            })}>
              {t("Reconcile Weight", "تسوية الوزن")}
            </Button>
          )}
        </div>
      )}

      {nlpOpen && canNegotiate && (
        <div className="agent-card">
          <div className="note-row">
            <input value={nlpMsg} placeholder={t("Enter partner message (EN or AR)…", "أدخل رسالة الشريك…")} onChange={e => setNlpMsg(e.target.value)}/>
            <Button type="button" className="button" disabled={nlpBusy || !nlpMsg.trim()} onClick={() => runNegotiate()}>
              {nlpBusy ? t("Processing…", "جارٍ المعالجة…") : t("Apply", "تطبيق")}
            </Button>
          </div>
          {nlpResult && (
            <div style={{marginTop: 10}}>
              <small><strong>{nlpResult.intent}</strong> · {nlpResult.reasoning}</small>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export default function Case({ctx}) {
  const {id, w, t, act, can, setError, section, inline} = ctx;
  const cur = w.settings?.currency || "AED";
  const tz = w.settings?.timezone || "Asia/Dubai";
  const [manualDispatch, setManualDispatch] = useState(false);
  const [choices, choose] = useState({});
  const [farm, setFarm] = useState(""), [feedRef, setFeedRef] = useState(""), [verified, setVerified] = useState(false);
  const [note, setNote] = useState("");
  const [dialog, setDialog] = useState(null);
  const [qrModal, setQrModal] = useState(null);
  const [copiedQr, setCopiedQr] = useState(false);
  const [haccpQ, setHaccpQ] = useState(""), [haccpBusy, setHaccpBusy] = useState(false), [haccpAdvice, setHaccpAdvice] = useState(null);
  const [dispatchQ, setDispatchQ] = useState(""), [dispatchBusy, setDispatchBusy] = useState(false), [dispatchAdvice, setDispatchAdvice] = useState(null);

  useEffect(() => () => { if (qrModal?.imgUrl) URL.revokeObjectURL(qrModal.imgUrl); }, [qrModal]);

  const b = w.batches.find(x => x.id === id);
  if (section === "handoff") return <Scan ctx={ctx}/>;
  if (!b) return <section className="empty"><p>{t("Record unavailable for your role.", "هذا السجل غير متاح لدورك.")}</p></section>;
  if (w.role === "courier") return <Driver ctx={ctx} b={b}/>;
  if (b.kitchen_request && b.status === "correction") {
    return (
      <section>
        <h2>{t("Kitchen check requested", "مطلوب فحص من المطبخ")}</h2>
        {can("answer_checks") ? <AnswerRequest ctx={ctx} b={b} key={b.kitchen_request.id}/> : <p>{b.kitchen_request.message}</p>}
      </section>
    );
  }
  if (b.status === "correction" && can("correct")) return <Intake ctx={ctx} correction={b}/>;

  const route = b.lots[0]?.destination || "auto";
  const farms = ["auto","feed"].includes(route) && b.lots.length === 1 && b.lots[0].category === "produce" && b.eligible[0] && !b.lots[0].allergens.length
    ? w.partners.filter(n => n.kind === "farm" && n.approval && n.state === "available" && n.free >= b.lots[0].grams && n.origin.toLowerCase() === b.site.toLowerCase())
    : [];
  const feed = choices[0] === "feed";
  const review = b.status === "review", active = !terminal.includes(b.status);
  const activeLegs = b.legs.filter(l => l.status !== "cancelled");
  const batchMessages = (w.messages || []).filter(m => m.batch === b.id);

  async function askHaccp() {
    setHaccpBusy(true); setError("");
    try { setHaccpAdvice(await post("agents/haccp-advise", {batch: b.id, question: haccpQ})); setHaccpQ(""); await ctx.load(); }
    catch (e) { setError(e.message); }
    finally { setHaccpBusy(false); }
  }

  async function askDispatch() {
    setDispatchBusy(true); setError("");
    try { setDispatchAdvice(await post("agents/dispatch-advise", {batch: b.id, question: dispatchQ})); setDispatchQ(""); await ctx.load(); }
    catch (e) { setError(e.message); }
    finally { setDispatchBusy(false); }
  }

  async function openQr(leg) {
    const phase = leg.status === "booked" ? "pickup" : "dropoff";
    try {
      const blob = await api(`qr/${b.id}/${leg.id}/${phase}`);
      const imgUrl = URL.createObjectURL(blob);
      const token = leg[phase];
      const handoffPath = token ? `/handoff/${token}` : "";
      setCopiedQr(false);
      setQrModal({
        imgUrl, phase, partnerName: leg.name,
        grams: Object.values(leg.split).reduce((a, v) => a + v, 0),
        handoffPath, fullUrl: handoffPath ? `${location.origin}${handoffPath}` : "",
      });
    } catch (e) { setError(e.message); }
  }

  function promptReason(action, title, label) {
    setDialog({title, label, submitLabel: t("Confirm", "تأكيد"), onSubmit: text => act(action, {batch: b.id, note: text})});
  }

  const hasMixedSplit = route !== "compost" && review && can("split_review") && b.lots.length >= 2 && b.lots.filter((_, i) => !b.eligible[i]).length === 1;
  const isChef = w.role === "chef";
  const isRecipient = w.role === "recipient";
  const isSupervisor = w.role === "supervisor";
  const isDispatch = w.role === "operations";
  const showSafetyControls = w.role!=="control" && !isChef && !isRecipient && !isDispatch;
  const showDispatchControls = w.role!=="control" && !isChef && !isRecipient && !isSupervisor;

  return (
    <div className="case-shell">
      {!inline && <Link prefetch={false} href={isChef ? "/rescues" : "/"} style={{fontSize: 13, color: "var(--muted)"}}>← {isChef ? t("My Submissions", "طلباتي") : t("Back", "رجوع")}</Link>}

      <LinkedReviews b={b} w={w} t={t}/>
      <Recovery b={b} ctx={ctx}/>
      {/* Clean Title Block with role-scoped overflow menu */}
      <div className="case-header">
        <div>
          <small style={{margin: 0}}>
            {kg(b.metrics.total)} {t("kg", "كغ")} · {t("Deadline", "الموعد")} {time(b.deadline, tz, t)} · <Badge s={b.status} t={t}/>
          </small>
          <h1>{localName(b.site, t)}</h1>
        </div>

        {!isChef && !isRecipient && (active || b.status === "completed") && (can("pause") || can("resume") || can("cancel") || can("recall")) && (
          <details className="overflow-menu">
            <summary>{t("More ▾", "المزيد ▾")}</summary>
            <div className="overflow-popover">
              {active && can("pause") && b.status !== "correction" && b.status !== "paused" && (
                <button type="button" onClick={() => promptReason("pause", t("Hold rescue", "تعليق الطلب"), t("Reason", "السبب"))}>
                  {t("Hold rescue", "تعليق الطلب")}
                </button>
              )}
              {b.status === "paused" && can("resume") && (
                <button type="button" onClick={() => promptReason("resume", t("Resume rescue", "استئناف الطلب"), t("Supervisor reference", "مرجع المشرف"))}>
                  {t("Resume rescue", "استئناف الطلب")}
                </button>
              )}
              {showDispatchControls && active && b.legs.every(l => ["accepted", "offered", "cancelled"].includes(l.status)) && can("cancel") && (
                <button type="button" onClick={() => promptReason("cancel", t("Cancel rescue", "إلغاء الطلب"), t("Reason", "السبب"))}>
                  {t("Cancel rescue", "إلغاء الطلب")}
                </button>
              )}
              {showSafetyControls && (active || b.status === "completed") && can("recall") && (
                <button type="button" className="danger-item" onClick={() => promptReason("recall", t("Recall & stop distribution", "استرجاع وإيقاف التوزيع"), t("Incident reference", "مرجع الحادث"))}>
                  {t("Recall batch…", "استرجاع الدفعة…")}
                </button>
              )}
            </div>
          </details>
        )}
      </div>

      {b.status === "recalled" && <div className="alert">{t("Recalled — distribution stopped.", "تم الاسترجاع وإيقاف التوزيع.")}</div>}
      {b.status === "paused" && <div className="alert">{t("On hold — supervisor clearance required to resume.", "معلّق — يلزم موافقة المشرف للمتابعة.")}</div>}

      {/* Spacious Flush Hairline Lot List (Hidden for recipient who only sees their delivery leg) */}
      {!isRecipient && (
        <div className="lot-list">
          {b.lots.map((l, i) => {
            const ok = b.eligible[i];
            const issues = b.lot_issues?.[i] || [];
            return (
              <div className="lot-row" key={i}>
                <div style={{minWidth: 0}}>
                  <div>
                    <strong>{localName(l.name, t)}</strong>{" "}
                    <span style={{color: "var(--muted)", marginInlineStart: 6}}>{kg(l.grams)} {t("kg", "كغ")}</span>
                  </div>
                  <small>
                    {route!=="compost" && <>{l.temp ?? "—"} °C · {l.hours ?? "—"}h · {status(l.packaging, t)}</>}
                    {l.contamination && (l.contamination==="none" ? t(" No contamination reported"," لم يبلّغ عن تلوث") : t(" Contamination unresolved · hold"," تلوث غير محسوم · تعليق"))}
                    {l.halal ? t(" · Kitchen confirmed halal", " · أكّد المطبخ الحلال") : ""}
                    {!ok && route!=="compost" && issues[0] ? ` · ${foodLabel(issues[0].code, t, issues[0].message)}` : ""}
                  </small>
                  <DietNote result={l.dietary} lot={l} t={t}/>
                </div>
                <span className="lot-status-inline">
                  <i className={`dot ${ok ? "ok" : "warn"}`}/>
                  {l.contamination && l.contamination!=="none" ? t("Hold","تعليق") :
                    route==="compost" ? t("Compost","سماد") : route==="feed" ? t("Feed review","مراجعة العلف") :
                    ok ? t("Donation review", "مراجعة التبرع") : t("Hold / Check", "معلق / فحص")}
                </span>
              </div>
            );
          })}
        </div>
      )}

      {/* Single Primary Action Surface — Strictly Scoped by Role */}
      {showSafetyControls && review && b.agent_eligible && (can("agent_review") || can("review")) && (
        <div className="case-primary-bar">
          <small style={{margin: 0}}>{b.agent_reason || t("All safety checks complete.", "اكتملت فحوص السلامة.")}</small>
          <Button type="button" className="button" onClick={() => act("agent_review", {batch: b.id})}>
            <Sparkles size={14}/> {t("Approve & Dispatch", "اعتماد وإرسال")} · {kg(b.metrics.total)} {t("kg", "كغ")}
          </Button>
        </div>
      )}

      {showSafetyControls && hasMixedSplit && !b.agent_eligible && <Recommended b={b} ctx={ctx}/>}

      {showDispatchControls && ["partial", "unplaced"].includes(b.status) && can("replan") && <DispatchDecision b={b} ctx={ctx} key={w.version}/>}

      {showDispatchControls && b.remaining > 0 && active && !["partial", "unplaced"].includes(b.status) && <DispatchSummary b={b} ctx={ctx} prompt={setDialog}/>}

      {/* Active Transport Legs */}
      {activeLegs.length > 0 && (
        <div>
          <h2 style={{marginBottom: 4}}>{isRecipient ? t("Your Delivery", "توصيلك") : t("Active Deliveries", "التوصيلات النشطة")}</h2>
          {activeLegs.map(l => <Route key={l.id} ctx={ctx} l={l} b={b} onPrompt={setDialog} onShowQr={openQr}/>)}
        </div>
      )}

      {b.status === "completed" && !(w.shared&&isDispatch) && ["control","admin", "demo", "operations", "supervisor", "analyst"].includes(w.role) && (
        <Receipt b={b} t={t} setError={setError}/>
      )}

      {/* Quiet Progressive Disclosures — Strictly Scoped by Role */}
      {showSafetyControls && review && (can("review") || can("request_checks")) && (
        <details className="quiet-disclosure" open={!hasMixedSplit && !b.agent_eligible}>
          <summary>{t("Manual lot decisions & kitchen checks", "قرارات فردية وفحوص المطبخ")}</summary>
          {can("review") && (
            <div style={{marginBottom: 20}}>
              {b.lots.map((l, i) => (
                <div className="bar" key={i} style={{padding: "10px 0", borderBottom: "1px solid var(--line)"}}>
                  <span><strong>{l.name}</strong> · {kg(l.grams)} {t("kg", "كغ")}</span>
                  <select style={{width: 240, margin: 0}} aria-label={l.name} value={choices[i] || ""} onChange={e => choose({...choices, [i]: e.target.value})}>
                    <option value="">{t("Choose decision…", "اختر قراراً…")}</option>
                    {route!=="feed" && b.eligible[i] && <option value="release">{t("Release for distribution", "السماح بالتوزيع")}</option>}
                    {!!farms.length && <option value="feed">{t("Animal feed review", "مراجعة علف حيواني")}</option>}
                    {(route==="auto" || (route==="compost" && l.contamination==="none")) && <option value="recycle">{t("Compost / processing only", "تسميد / معالجة فقط")}</option>}
                    <option value="reject">{t("Exclude", "استبعاد")}</option>
                  </select>
                </div>
              ))}
              {route==="feed" && !farms.length && <p className="attention">{t("No eligible farm for these checks, location and weight. Return or hold for review.","لا توجد مزرعة مؤهلة لهذه الفحوص والموقع والوزن. أعد الطلب أو علّقه.")}</p>}
              {feed && (
                <div className="fields" style={{marginTop: 12}}>
                  <label>{t("Approved farm", "المزرعة المعتمدة")}
                    <select value={farm} onChange={e => { setFarm(e.target.value); setVerified(false); setFeedRef(""); }}>
                      <option value="">{t("Choose farm", "اختر المزرعة")}</option>
                      {farms.map(n => <option key={n.id} value={n.id}>{n.name} · {n.species}</option>)}
                    </select>
                  </label>
                  <label>{t("Feed reference", "مرجع العلف")}<input value={feedRef} maxLength={100} onChange={e => { setFeedRef(e.target.value); setVerified(false); }}/></label>
                  <label className="tick"><input type="checkbox" checked={verified} onChange={e => setVerified(e.target.checked)}/>{t("Verified authorization", "تم التحقق من التصريح")}</label>
                </div>
              )}
              <label>{t("Supervisor note", "ملاحظة المشرف")}
                <input value={note} placeholder={t("e.g. HACCP #H-104", "مثال: H-104")} onChange={e => setNote(e.target.value)}/>
              </label>
              <label className="tick">
                <input type="checkbox" checked={manualDispatch} onChange={e => setManualDispatch(e.target.checked)}/>
                {t("Select recipients manually before offering", "اختيار المستلمين يدوياً")}
              </label>
              <div className="actions">
                <Button
                  type="button"
                  className="button"
                  disabled={(feed && (!verified || feedRef.trim().length < 4 || !farms.some(n => n.id === farm))) || !note.trim() || b.lots.some((_, i) => !choices[i])}
                  onClick={() => act("review", {batch: b.id, note, farm, feed_reference: feedRef, feed_verified: verified, manual_dispatch: manualDispatch, decisions: b.lots.map((_, i) => choices[i])})}
                >
                  {t("Confirm decisions", "تأكيد القرارات")}
                </Button>
                <Button type="button" disabled={!note.trim()} onClick={() => act("return", {batch: b.id, note})}>{t("Return to kitchen", "إعادة للمطبخ")}</Button>
                <Button type="button" disabled={!note.trim()} onClick={() => act("reject", {batch: b.id, note})}>{t("Reject batch", "رفض الدفعة")}</Button>
              </div>
            </div>
          )}
          {route!=="compost" && can("request_checks") && <SafetyReview ctx={ctx} b={b} key={b.id + ":" + b.lots.length}/>}
        </details>
      )}

      {showDispatchControls && batchMessages.length > 0 && (
        <details className="quiet-disclosure">
          <summary>{t("Partner updates", "تحديثات الشركاء")} ({batchMessages.length})</summary>
          {batchMessages.map((m, i) => (
            <div key={i} className="event">
              <strong>{w.partners.find(p => p.id === m.partner)?.name || t("Partner", "الشريك")}</strong>
              <p style={{margin: "4px 0 0"}}>{m.leg ? m.body.replace(m.leg, "") : m.body}</p>
              <small>{time(m.at, tz, t)} · {status(m.status, t)}</small>
            </div>
          ))}
        </details>
      )}

      {ctx.ai && active && (showSafetyControls || showDispatchControls) && (
        <details className="quiet-disclosure">
          <summary>
            {isSupervisor ? t("AI Food-Safety Advisor", "مستشار سلامة الغذاء الذكي")
              : isDispatch ? t("AI Dispatch Copilot", "مساعد النقل الذكي")
              : t("AI Safety & Dispatch Advisors", "مستشار السلامة والنقل الذكي")}
          </summary>
          {showSafetyControls && (
            <div className="agent-card">
              <div className="bar">
                <strong><BookOpen size={14} style={{verticalAlign: "-2px", marginInlineEnd: 6}}/>{t("HACCP Food-Safety Advisor", "مستشار سلامة الغذاء")}</strong>
                <Button type="button" disabled={haccpBusy} onClick={askHaccp}>{haccpBusy ? t("Analyzing…", "جارٍ التحليل…") : t("Advise", "استشارة")}</Button>
              </div>
              <div className="note-row">
                <input value={haccpQ} placeholder={t("Optional safety question…", "سؤال اختياري…")} onChange={e => setHaccpQ(e.target.value)}/>
              </div>
              {haccpAdvice && <p style={{marginTop: 10}}>{haccpAdvice.summary}</p>}
            </div>
          )}

          {showDispatchControls && (
            <div className="agent-card">
              <div className="bar">
                <strong><Compass size={14} style={{verticalAlign: "-2px", marginInlineEnd: 6}}/>{t("Dispatch Copilot", "مساعد تحسين النقل")}</strong>
                <Button type="button" disabled={dispatchBusy} onClick={askDispatch}>{dispatchBusy ? t("Simulating…", "جارٍ التحليل…") : t("Analyze routes", "تحليل المسارات")}</Button>
              </div>
              <div className="note-row">
                <input value={dispatchQ} placeholder={t("Optional routing question…", "سؤال اختياري…")} onChange={e => setDispatchQ(e.target.value)}/>
              </div>
              {dispatchAdvice && (
                <div style={{marginTop: 10}}>
                  <p>{dispatchAdvice.diagnosis}</p>
                  {(dispatchAdvice.recommendations || []).map((rec, ri) => (
                    <div key={ri} style={{marginTop: 8}}>
                      <strong>{rec.title}</strong>
                      <small>{rec.rationale}</small>
                      {rec.action_type === "replan" && rec.suggested_budget_minor != null && can("replan") && b.remaining > 0 && (
                        <div className="actions">
                          <Button type="button" className="button" onClick={() => act("replan", {batch: b.id, budget: rec.suggested_budget_minor})}>
                            {t("Apply budget & replan", "تطبيق الميزانية وإعادة التخطيط")} ({money(rec.suggested_budget_minor, cur)})
                          </Button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </details>
      )}

      {!isRecipient && !isChef && (
        <details className="quiet-disclosure">
          <summary>{t("Photo, compliance & activity log", "الصورة وسجل النشاط")}</summary>
          {b.photo_url && b.photo_url !== "/demo-rice.jpg" && (
            <div className="photo-preview" style={{marginBottom: 14, maxWidth: 360}}>
              {(b.photo_urls?.length ? b.photo_urls : [b.photo_url]).map((url,i)=>url && <img key={i} src={url} alt={b.site+" · "+(i+1)}/>)}
              {b.analysis_summary && <small>{b.analysis_summary}</small>}
            </div>
          )}
          <AgentTimeline batch={b} t={t} tz={tz} running={ctx.busy ? t("Updating…", "جارٍ التحديث…") : null}/>
          {[...b.events].reverse().map((e, i) => (
            <div className="event" key={i}>
              <strong>{status(e.action, t)}</strong> {e.note}
              <small>{e.actor} · {time(e.at, tz, t)}</small>
            </div>
          ))}
        </details>
      )}

      <PromptDialog
        open={!!dialog}
        onClose={() => setDialog(null)}
        onSubmit={(val, reason) => dialog?.onSubmit?.(val, reason)}
        reasons={dialog?.reasons}
        reasonLabel={dialog?.reasonLabel}
        reasonPlaceholder={t("Choose a reason", "اختر السبب")}
        title={dialog?.title || ""}
        description={dialog?.description}
        label={dialog?.label || ""}
        defaultValue={dialog?.defaultValue || ""}
        submitLabel={dialog?.submitLabel || t("Confirm", "تأكيد")}
        cancelLabel={t("Cancel", "إلغاء")}
      />

      <Modal
        open={!!qrModal}
        onClose={() => setQrModal(null)}
        title={qrModal?.phase === "pickup" ? t("Pickup Handoff QR", "رمز تسليم الجمع") : t("Delivery Receipt QR", "رمز تأكيد الاستلام")}
      >
        {qrModal && (
          <div className="qr-modal-body">
            <p><strong>{qrModal.partnerName}</strong> · {kg(qrModal.grams)} {t("kg", "كغ")}</p>
            <img src={qrModal.imgUrl} width={220} height={220} alt="Handoff QR code"/>
            {qrModal.fullUrl && (
              <div className="actions">
                <Button type="button" onClick={() => { navigator.clipboard?.writeText(qrModal.fullUrl); setCopiedQr(true); }}>
                  <Copy size={14}/> {copiedQr ? t("Copied", "تم النسخ") : t("Copy link", "نسخ الرابط")}
                </Button>
                <Link className="button" href={qrModal.handoffPath} onClick={() => setQrModal(null)}>
                  <ExternalLink size={14}/> {t("Open handoff", "فتح التسليم")}
                </Link>
              </div>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}
