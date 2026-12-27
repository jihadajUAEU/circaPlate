"use client";
import {useEffect, useRef, useState} from "react";
import Link from "next/link";
import {Button} from "./ui/button";
import {kg, time, terminal, post} from "./workspaceApi";
import {localName} from "./localName";
export {localName};

function Hold({ctx:{t,act},b,l}){
  return <details className="quiet-disclosure">
    <summary>{t("Hold rescue","تعليق الطلب")}</summary>
    <form className="actions" onSubmit={e=>{
      e.preventDefault();
      act("pause",{batch:b.id,leg:l.id,note:e.currentTarget.elements.reason.value});
    }}>
      <input name="reason" required maxLength={160} placeholder={t("Reason","السبب")} aria-label={t("Reason","السبب")}/>
      <button type="submit">{t("Confirm hold","تأكيد التعليق")}</button>
    </form>
  </details>
}

const sum = l => Object.values(l.split).reduce((a, v) => a + v, 0);

export function Recommended({b, ctx: {act, t}}) {
  const held = b.lots.filter((_, i) => !b.eligible[i]);
  const [confirmed, check] = useState(false);
  if (held.length !== 1 || b.lots.length < 2) return null;
  const grams = b.metrics.total - held[0].grams;
  return (
    <div className="case-primary-bar">
      <label className="tick" style={{margin: 0}}>
        <input type="checkbox" checked={confirmed} onChange={e => check(e.target.checked)}/>
        <span>{t(`Authorize release of ${kg(grams)} kg & request check on ${localName(held[0].name, t)}`, `اعتماد ${kg(grams)} كغ وطلب فحص ${localName(held[0].name, t)}`)}</span>
      </label>
      <Button
        type="button"
        variant="primary"
        disabled={!confirmed}
        onClick={() => act("split_review", {
          batch: b.id,
          note: t("Supervisor verified eligible items. Please recheck held item before release.", "تم اعتماد المؤهل. يرجى إعادة فحص المعلق."),
        })}
      >
        {t("Approve & Dispatch", "اعتماد وإرسال")} · {kg(grams)} {t("kg", "كغ")}
      </Button>
    </div>
  );
}

function OfferCard({ctx: {t, act}, b, l}) {
  const [weight, set] = useState(kg(sum(l)));
  const [decline, ask] = useState(false);
  const valid = Number(weight) > 0 && Number(weight) <= kg(sum(l));
  const fields = {batch: b.id, leg: l.id};
  return (
    <div className="offer">
      <div className="bar">
        <span className="lot-status-inline"><i className="dot warn"/>{t("Incoming Offer", "عرض وارد")}</span>
        <small style={{margin: 0}}>{l.eta} {t("min away", "دقيقة")}</small>
      </div>

      {Object.entries(l.split).filter(([, g]) => g).map(([i, g]) => {
        const lot = b.lots[i];
        return (
          <div key={i}>
            <h2 style={{fontSize: 18}}>{localName(lot.name, t)} · {kg(g)} {t("kg", "كغ")}</h2>
            <small>
              {localName(b.site, t)}
              {lot.halal ? t(" · Halal", " · حلال") : ""}
              {lot.vegetarian ? t(" · Vegetarian", " · نباتي") : ""}
              {lot.allergens?.length ? ` · ${lot.allergens.join(", ")}` : ""}
            </small>
          </div>
        );
      })}

      <label className="inline-num">
        <span>{t("Accept (kg)", "قبول (كغ)")}</span>
        <input type="number" step="0.001" min=".001" max={kg(sum(l))} value={weight} onChange={e => set(e.target.value)}/>
      </label>

      <div className="bar" style={{justifyContent: "flex-start"}}>
        <Button type="button" variant="primary" disabled={!valid} onClick={() => act("accept", {...fields, grams: Math.round(weight * 1000)})}>
          {t("Accept", "قبول")} {weight} {t("kg", "كغ")}
        </Button>
        <Button type="button" onClick={() => ask(!decline)}>{t("Decline", "رفض")}</Button>
        <Link prefetch={false} className="btn-ghost" style={{padding: "6px 10px", fontSize: 13}} href={"/rescues/" + b.id}>
          {t("Details", "التفاصيل")}
        </Link>
      </div>

      {decline && (
        <Button type="button" variant="danger" onClick={() => act("decline", fields)}>
          {t("Confirm decline & reassign", "تأكيد الرفض وإعادة التوزيع")}
        </Button>
      )}
    </div>
  );
}

function ArrivingCard({ctx: {w, t, act}, b, l}) {
  const expectedKg = kg(sum(l));
  const [weight, setWeight] = useState(expectedKg);
  const [signature, setSignature] = useState("");
  const isArriving = l.status === "picked";
  const valid = Number(weight) >= 0 && Number(weight) <= Number(expectedKg);

  return (
    <section style={{marginBottom: 0}}>
      <div className="bar">
        <span className="lot-status-inline">
          <i className={`dot ${isArriving ? "ok" : "warn"}`}/>
          {isArriving
            ? `${t("Arriving · ETA", "في الطريق · الوصول")} ${time(l.collected + 60 * l.eta, w.settings.timezone, t)}`
            : t("Awaiting Kitchen Pickup", "بانتظار الجمع من المطبخ")}
        </span>
        <small style={{margin: 0}}>{expectedKg} {t("kg", "كغ")}</small>
      </div>

      <h2 style={{marginTop: 10}}>{localName(b.site, t)}</h2>
      <small>{Object.entries(l.split).filter(([, g]) => g).map(([i, g]) => `${localName(b.lots[i]?.name, t)} (${kg(g)} ${t("kg", "كغ")})`).join(", ")}</small>

      {isArriving && (
        <div style={{marginTop: 16, paddingTop: 14, borderTop: "1px solid var(--line)"}}>
          <div className="fields">
            <label style={{margin: 0}}>
              {t("Received weight (kg)", "الوزن المستلم (كغ)")}
              <input type="number" step="0.001" min="0" max={expectedKg} value={weight} onChange={e => setWeight(e.target.value)}/>
            </label>
            <label style={{margin: 0}}>
              {t("Your name to sign (optional)", "اسمك للتوقيع (اختياري)")}
              <input maxLength={80} value={signature} onChange={e => setSignature(e.target.value)}/>
            </label>
          </div>
          <div className="actions">
            <Button
              type="button"
              variant="primary"
              disabled={weight === "" || !valid}
              onClick={() => act("receive", {batch: b.id, leg: l.id, grams: Math.round(Number(weight) * 1000), signature: signature.trim(), note: ""})}
            >
              {t("Confirm Receipt & Sign", "تأكيد الاستلام والتوقيع")} · {weight} {t("kg", "كغ")}
            </Button>
          </div>
        </div>
      )}
    </section>
  );
}

export function PartnerDesk({ctx}) {
  const {w, t, act} = ctx;
  const site = w.partners[0];
  const [customSpace, setCustomSpace] = useState("");
  const [savedMsg, setSavedMsg] = useState("");
  const deliveries = w.batches.flatMap(b => b.legs.filter(l => l.status !== "cancelled").map(l => ({b, l})));
  const active = deliveries.filter(({b}) => !terminal.includes(b.status) && b.status !== "paused");
  const freeKg = site ? kg(site.free) : 0;

  async function updateCapacity(valKg) {
    setSavedMsg("");
    if (await act("capacity", {grams: Math.round(Number(valKg) * 1000)})) {
      setSavedMsg(t(`Capacity updated to ${valKg} kg.`, `تم تحديث السعة إلى ${valKg} كغ.`));
      setCustomSpace("");
    }
  }

  return (
    <div className="field-shell">
      <section style={{marginBottom: 0}}>
        <div className="bar">
          <h1>{localName(site?.name, t) || t("Receiving Desk", "مكتب الاستلام")}</h1>
          <span className="lot-status-inline">
            <i className={`dot ${freeKg > 0 ? "ok" : "warn"}`}/>
            {freeKg > 0 ? `${freeKg} ${t("kg open", "كغ متاحة")}` : t("Full", "ممتلئ")}
          </span>
        </div>

        {site && (
          <div style={{marginTop: 20}}>
            <span className="strip-label">{t("Available capacity", "السعة المتاحة")}</span>
            <div className="bar" style={{justifyContent: "flex-start", gap: 10}}>
              <div className="segmented">
                {[0, 15, 30, 50].map(preset => (
                  <button
                    key={preset}
                    type="button"
                    aria-pressed={Math.round(freeKg) === preset}
                    onClick={() => updateCapacity(preset)}
                  >
                    {preset === 0 ? t("Full", "ممتلئ") : `${preset} ${t("kg", "كغ")}`}
                  </button>
                ))}
              </div>
              <form className="bar" style={{gap: 6}} onSubmit={e => { e.preventDefault(); if (customSpace !== "") updateCapacity(customSpace); }}>
                <input
                  type="number"
                  min="0"
                  max="100000"
                  step="any"
                  className="compact-num"
                  placeholder={t("Other kg", "وزن آخر")}
                  value={customSpace}
                  onChange={e => setCustomSpace(e.target.value)}
                />
                {customSpace !== "" && <Button type="submit">{t("Save", "حفظ")}</Button>}
              </form>
            </div>
            {savedMsg && <small role="status">{savedMsg}</small>}
          </div>
        )}
      </section>

      {active.map(({b, l}) =>
        l.status === "offered" ? (
          <OfferCard key={l.id} ctx={ctx} l={l} b={b}/>
        ) : ["booked", "accepted", "picked"].includes(l.status) ? (
          <ArrivingCard key={l.id} ctx={ctx} l={l} b={b}/>
        ) : null
      )}

      {w.shared&&active.map(({b,l})=><div className="bar" key={l.id}>
        <Link href={"/rescues/"+b.id}>{localName(b.site,t)} · {t("View handover","عرض التسليم")} {t("→","←")}</Link>
        <Hold ctx={ctx} b={b} l={l}/>
      </div>)}
      {!active.length && (
        <section className="empty" style={{marginBottom: 0}}>
          <p>{t("No active offers or deliveries right now.", "لا توجد عروض أو توصيلات نشطة حالياً.")}</p>
        </section>
      )}
    </div>
  );
}

export function MyRuns({ctx: {w, t}, rows}) {
  const legs = rows.flatMap(b => b.legs.filter(l => ["picked", "booked"].includes(l.status)).map(l => ({b, l})));
  return (
    <div className="field-shell">
      <div className="page-head" style={{marginBottom: 4}}>
        <h1>{t("My Runs", "رحلاتي")}</h1>
        <small style={{margin: 0}}>{legs.length} {t("active stops", "محطات نشطة")}</small>
      </div>

      {!legs.length ? (
        <section className="empty">
          <p>{t("Assigned pickups will appear here.", "ستظهر رحلات الاستلام المعينة هنا.")}</p>
        </section>
      ) : (
        <div className="sheet-flush">
          {legs.map(({b, l}, idx) => (
            <div key={l.id} style={{padding: "24px 28px", borderBottom: idx < legs.length - 1 ? "1px solid var(--line)" : 0}}>
              <div className="bar">
                <span className="lot-status-inline">
                  <i className={`dot ${l.status === "picked" ? "ok" : "warn"}`}/>
                  {l.status === "picked" ? t("In Transit · Dropoff Next", "في الطريق · التسليم التالي") : t("Pickup Pending", "بانتظار الجمع")}
                </span>
                <small style={{margin: 0}}>{time(b.deadline, w.settings.timezone, t)}</small>
              </div>
              <h2 style={{marginTop: 10}}>{localName(b.site, t)} → {localName(l.name, t)}</h2>
              <small>{kg(sum(l))} {t("kg", "كغ")} · {l.eta} {t("min", "د")}</small>
              <div className="actions">
                <Link prefetch={false} className="button" href={"/rescues/" + b.id}>
                  {l.status === "picked" ? t("Open Delivery", "فتح التسليم") : t("Start Pickup", "بدء الجمع")}
                </Link>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function Scanner({b, l, temperature, ctx: {t, load}}) {
  const video = useRef(), [on, start] = useState(false), [error, fail] = useState("");
  useEffect(() => {
    if (!on) return;
    let stopped = false, stream, timer;
    const stop = () => { stream?.getTracks().forEach(track => track.stop()); clearTimeout(timer); };
    async function run() {
      try {
        const detector = new BarcodeDetector({formats: ["qr_code"]});
        stream = await navigator.mediaDevices.getUserMedia({video: {facingMode: "environment"}});
        if (stopped) return stop();
        video.current.srcObject = stream;
        await video.current.play();
        async function tick() {
          try {
            if (stopped) return;
            const [code] = await detector.detect(video.current);
            if (stopped) return;
            if (!code) { timer = setTimeout(tick, 300); return; }
            stop();
            const token = new URL(code.rawValue).pathname.match(/^\/handoff\/([\w-]+)$/)?.[1];
            if (!token) throw Error();
            const info = await post("scan/" + token, {confirm: false});
            if (stopped || info.batch !== b.id || info.leg !== l.id || info.name !== l.name || info.action !== "pickup" || info.grams !== sum(l)) throw Error();
            await post("scan/" + token, {confirm: true, temperature: temperature === "" ? null : Number(temperature)});
            if (!stopped) { start(false); await load(); }
          } catch { if (!stopped) { start(false); fail(t("Check the pickup QR and try again.", "تحقق من رمز الجمع.")); } }
        }
        tick();
      } catch { if (!stopped) { start(false); fail(t("Camera unavailable. Confirm manually below.", "الكاميرا غير متاحة. أكد يدوياً أدناه.")); } }
    }
    run();
    return () => { stopped = true; stop(); };
  }, [on]);

  return (
    <div>
      <Button type="button" onClick={() => { fail(""); start(!on); }}>
        {on ? t("Stop camera", "إيقاف الكاميرا") : t("Scan Pickup QR", "مسح رمز الجمع")}
      </Button>
      {on && <video ref={video} muted playsInline style={{marginTop: 10, borderRadius: 8}}/>}
      {error && <p role="alert">{error}</p>}
    </div>
  );
}

function Stop({ctx, b, l}) {
  const {t, act, w} = ctx;
  const [temp, set] = useState(""), [issue, ask] = useState(false);
  const valid = temp === "" || (+temp >= -80 && +temp <= 150);
  const nav = coords => coords?.every(Number.isFinite) && (
    <a className="button" style={{background: "var(--paper)", color: "var(--ink)", borderColor: "var(--line-strong)"}} target="_blank" rel="noopener noreferrer" href={"https://www.google.com/maps/dir/?api=1&destination=" + coords.join(",")}>
      {t("Map ↗", "الخريطة ↗")}
    </a>
  );
  const active = !terminal.includes(b.status) && b.status !== "paused";

  return (
    <div className="sheet-flush" style={{marginBottom: 20}}>
      <div style={{padding: "24px 28px", borderBottom: "1px solid var(--line)"}}>
        <div className="bar">
          <span className="lot-status-inline">
            <i className={`dot ${l.collected ? "ok" : "warn"}`}/>
            01 · {t("Pickup", "الجمع")} {l.collected ? "✓" : ""}
          </span>
          <small style={{margin: 0}}>{kg(sum(l))} {t("kg", "كغ")} · {time(b.deadline, w.settings.timezone, t)}</small>
        </div>
        <h2 style={{marginTop: 10}}>{localName(b.site, t)}</h2>
        <small>{b.address || [b.lat, b.lng].join(", ")}</small>
        {active && l.status === "booked" && (
          <div style={{marginTop: 16}}>
            <label className="inline-num">
              <span>{t("Pickup Temp (°C)", "حرارة الجمع (°م)")}</span>
              <input type="number" min="-80" max="150" step=".1" value={temp} onChange={e => set(e.target.value)}/>
            </label>
            {valid ? (
              <div className="actions">
                <Scanner key={temp} b={b} l={l} temperature={temp} ctx={ctx}/>
                <Button variant="primary" type="button" onClick={() => act("pickup", {batch: b.id, leg: l.id, temperature: temp === "" ? null : +temp})}>
                  {t("Confirm Pickup", "تأكيد الجمع")}
                </Button>
                {nav([b.lat, b.lng])}
              </div>
            ) : <p role="alert">{t("Check temperature", "تحقق من الحرارة")}</p>}
          </div>
        )}
      </div>

      <div style={{padding: "24px 28px"}}>
        <div className="bar">
          <span className="lot-status-inline">
            <i className={`dot ${l.delivered ? "ok" : "warn"}`}/>
            02 · {t("Delivery", "التسليم")} {l.delivered ? "✓" : ""}
          </span>
          {nav(l.destination)}
        </div>
        <h2 style={{marginTop: 10}}>{localName(l.name, t)}</h2>
        <small>{l.address || l.destination?.join(", ")}</small>
        <p style={{marginTop: 8}}>{l.delivered ? t("Receipt recorded.", "تم تسجيل الاستلام.") : t("Ask recipient to verify weight and sign on their device.", "اطلب من المستلم تأكيد الوزن والتوقيع على جهازه.")}</p>

        {active && w.shared && <Hold ctx={ctx} b={b} l={l}/>}
        {active && ["booked", "picked"].includes(l.status) && (
          <details className="quiet-disclosure" style={{marginTop: 16}}>
            <summary>{t("Report a problem", "الإبلاغ عن مشكلة")}</summary>
            <div className="actions">
              <Button type="button" onClick={() => ask(true)}>{t("Carrier cancellation", "إلغاء الناقل")}</Button>
              {issue && (
                <Button type="button" variant="danger" onClick={() => act("driver_cancel", {batch: b.id, leg: l.id, note: "Carrier cancelled"})}>
                  {t("Confirm cancellation", "تأكيد الإلغاء")}
                </Button>
              )}
            </div>
          </details>
        )}
      </div>
    </div>
  );
}

export function Driver({ctx, b}) {
  return (
    <div className="field-shell">
      <Link prefetch={false} href="/" style={{fontSize: 13, color: "var(--muted)"}}>← {ctx.t("My Runs", "رحلاتي")}</Link>
      {b.legs.filter(l => l.status !== "cancelled").map(l => <Stop key={l.id} ctx={ctx} b={b} l={l}/>)}
    </div>
  );
}
