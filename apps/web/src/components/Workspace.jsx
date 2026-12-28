"use client";
import {useEffect, useState, useRef} from "react";
import {usePathname, useRouter} from "next/navigation";
import Link from "next/link";
import dynamic from "next/dynamic";
import {Leaf, Plus, Trash2, Pencil, Lock} from "lucide-react";
import {CommandCentre, Relay} from "./CommandCentre";
import {PinGate} from "./PinGate";
import {PartnerDesk, MyRuns, localName} from "./FieldWork";
import {Submitted, ResumeDraft, draftKey} from "./IntakeStatus";
import {Requests} from "./Requests";
import {Exercise} from "./Exercise";
import {LinkedReviews, labelFor} from "./Destinations";
import {Collections, Receipt} from "./Outcomes";
import {Button} from "./ui/button";
import {ConfirmDialog} from "./Modal";
import {api, post, kg, time, money, terminal} from "./workspaceApi";

function Pending() { return <div className="skeleton" aria-busy="true" role="status"/>; }
const Facilities = dynamic(() => import("./Facilities"), {loading: Pending});
const Impact = dynamic(() => import("./Impact"), {loading: Pending});
const Intake = dynamic(() => import("./Intake"), {loading: Pending});
const Network = dynamic(() => import("./Network").then(m => m.Network), {loading: Pending});
const Case = dynamic(() => import("./Case"), {loading: Pending});

/* Strictly scoped top navigation per role — zero irrelevant tabs */
function getRoleNav(role) {
  if (role === "chef") {
    return [
      {url: "intake", match: ["intake"], en: "New Surplus", ar: "فائض جديد"},
      {url: "rescues", match: ["rescues", ""], en: "My Submissions", ar: "طلباتي"},
    ];
  }
  if (role === "supervisor") {
    return [
      {url: "", match: ["", "rescues", "approvals"], en: "Safety Queue", ar: "مراجعة السلامة", showCount: true},
      {url: "settings", match: ["settings"], en: "Facilities", ar: "المنشآت"},
      {url: "esg", match: ["esg", "reports"], en: "Impact", ar: "الأثر"},
    ];
  }
  if (role === "operations") {
    return [
      {url: "", match: ["", "rescues", "dispatch", "messages"], en: "Dispatch", ar: "النقل والتوزيع", showCount: true},
    ];
  }
  if (["recipient", "courier", "analyst"].includes(role)) {
    return []; /* Single-purpose dedicated screen — zero nav tabs needed */
  }
  return [
    {url: "", match: ["", "rescues", "approvals", "dispatch", "messages"], en: "Operations", ar: "العمليات", showCount: true},
    {url: "network", match: ["network"], en: "Partners", ar: "الشركاء"},
    {url: "esg", match: ["esg", "reports"], en: "Impact", ar: "الأثر"},
    {url: "settings", match: ["settings"], en: "Settings", ar: "الإعدادات"},
  ];
}

const ROUTE_ROLES = {
  "": ["control","demo", "admin", "chef", "supervisor", "operations", "recipient", "courier", "analyst"],
  intake: ["demo", "admin", "chef"],
  rescues: ["control","demo", "admin", "chef", "supervisor", "operations", "recipient", "courier", "analyst"],
  approvals: ["demo", "admin", "supervisor"],
  dispatch: ["demo", "admin", "operations", "courier"],
  network: ["control","demo", "admin"],
  messages: ["demo", "admin", "operations", "recipient"],
  esg: ["control","demo", "admin", "analyst", "supervisor"],
  reports: ["control","demo", "admin", "analyst", "supervisor"],
  settings: ["control","demo", "admin", "supervisor"],
};

export const ROLE_META = {
  control: {en: "Operations", ar:"العمليات"},
  demo: {en: "Operations", ar: "كل العمليات"},
  admin: {en: "Admin", ar: "مدير النظام"},
  chef: {en: "Kitchen", ar: "المطبخ"},
  supervisor: {en: "Food Safety", ar: "سلامة الغذاء"},
  operations: {en: "Dispatch", ar: "النقل"},
  recipient: {en: "Partner Desk", ar: "جهة الاستلام"},
  courier: {en: "Courier", ar: "السائق"},
  analyst: {en: "Impact Analyst", ar: "محلل الأثر"},
};

/* Role-specific queue filters so each role ONLY sees batches they can act on */
function isRoleActionNeeded(b, role) {
  if (terminal.includes(b.status)) return false;
  if (role==="control") return ["partial","unplaced","paused","discrepancy"].includes(b.status);
  if (role==="operations" && b.next_roles) return b.next_roles.some(([r])=>r==="operations");
  if (role === "supervisor") return ["review", "paused", "discrepancy"].includes(b.status);
  if (role === "operations") return ["unplaced", "partial", "booking_required"].includes(b.status);
  if (role === "chef") return b.status === "correction";
  return ["review", "correction", "paused", "partial", "unplaced", "discrepancy", "booking_required"].includes(b.status);
}

function isRoleInProgress(b, role) {
  if (terminal.includes(b.status)) return false;
  if (role === "supervisor") return !["review", "paused", "discrepancy"].includes(b.status);
  if (role === "operations") return ["awaiting_recipient", "booked", "in_transit"].includes(b.status);
  if (role === "chef") return b.status !== "correction";
  return ["awaiting_recipient", "booked", "in_transit"].includes(b.status);
}

function formatCountdown(deadline, now, t) {
  const diffMin = Math.round((deadline - now) / 60);
  if (diffMin <= 0) return {label: t("Window expired", "انتهت المهلة"), urgent: true};
  if (diffMin < 60) return {label: `${diffMin}m`, urgent: diffMin <= 15};
  const h = Math.floor(diffMin / 60);
  const m = diffMin % 60;
  return {label: m ? `${h}h ${m}m` : `${h}h`, urgent: false};
}

function OperationsWorkbench({ctx}) {
  const {w, t, section} = ctx;
  const role = w.role;
  const rows = w.batches || [];
  const [bucket, setBucket] = useState(["control","chef"].includes(role) ? "all" : "action");
  const [search, setSearch] = useState("");
  const [selectedId, setSelectedId] = useState("");

  useEffect(() => {
    if (section === "approvals") setBucket("action");
    else if (section === "dispatch") setBucket(role === "operations" ? "action" : "transit");
    else if (section === "rescues" && role === "chef") setBucket("all");
  }, [section, role]);

  const roleRows = !w.shared && role === "operations"
    ? rows.filter(b => !["review", "correction"].includes(b.status))
    : rows;

  const activeRows = roleRows.filter(b => !terminal.includes(b.status));
  const actionRows = activeRows.filter(b => isRoleActionNeeded(b, role));
  const transitRows = activeRows.filter(b => isRoleInProgress(b, role));

  const visible = (bucket === "action" ? actionRows : bucket === "transit" ? transitRows : roleRows)
    .filter(b => {
      const q = search.trim().toLowerCase();
      if (!q) return true;
      return [b.site, b.id, ...b.lots.map(l => l.name)].join(" ").toLowerCase().includes(q);
    })
    .sort((a, b) => a.deadline - b.deadline);

  const selected = visible.find(b => b.id === selectedId) || visible[0] || null;

  const actionTabLabel = role==="control"?t("Needs attention","بحاجة للمراجعة"):role === "supervisor"
    ? t("Needs Review", "بحاجة لمراجعة")
    : role === "operations"
      ? t("Needs Routing", "بحاجة لتوجيه")
      : role === "chef"
        ? t("Needs Check", "بحاجة لفحص")
        : t("Needs Action", "بحاجة لإجراء");

  const transitTabLabel = role === "supervisor"
    ? t("Released", "تم الإفراج")
    : role === "chef"
      ? t("Active", "نشط")
      : t("In Transit", "في الطريق");

  if (!rows.length && ["demo","admin"].includes(role)) return <section className="prototype-start">
    <small>{t("Use fictional data only","استخدم بيانات تجريبية فقط")}</small>
    <h1>{t("Start a rescue","ابدأ عملية إنقاذ")}</h1>
    <p>{t("Log surplus from a kitchen or try a guided simulation.","سجّل فائض المطبخ أو جرّب المحاكاة الموجهة.")}</p>
    <div className="actions"><Link className="button" href="/intake">{t("New Surplus","فائض جديد")}</Link>
      <Link href="/play">{t("Play AI Rescue","جرّب لعبة الإنقاذ")}</Link></div>
    <p>{w.kitchens.length} {t("kitchens","مطابخ")} · {w.partners.filter(n=>n.state==="available").length} {t("available partners","شركاء متاحون")}</p>
  </section>;
  return (
    <div>
      {role==="control"&&<CommandCentre ctx={ctx}/>}
      {w.shared&&role!=="control"&&<div className="page-head"><h1>{ctx.roleName(role)}</h1></div>}
      {Object.entries(w.pending_sites||{}).filter(([,n])=>n>0).map(([kind,n])=>
        <Link className="handover" key={kind} href={"/settings?tab="+(kind==="farm"?"farms":"compost")}>
          {kind==="farm"?t("Farms","المزارع"):t("Compost plants","مصانع السماد")} · {n} {t("awaiting Food Safety review","بانتظار مراجعة السلامة")} {t("→","←")}
        </Link>)}
      {ctx.can("answer_checks") && <Requests ctx={ctx}/>}
      <div className="ops-toolbar">
        <div className="segmented" role="group" aria-label={t("Filter queue", "تصفية القائمة")}>
          <button type="button" aria-pressed={bucket === "action"} onClick={() => setBucket("action")}>
            {actionTabLabel} · {actionRows.length}
          </button>
          <button type="button" aria-pressed={bucket === "transit"} onClick={() => setBucket("transit")}>
            {transitTabLabel} · {transitRows.length}
          </button>
          <button type="button" aria-pressed={bucket === "all"} onClick={() => setBucket("all")}>
            {t("All", "الكل")} · {roleRows.length}
          </button>
        </div>
        <input
          type="search"
          aria-label={t("Search rescues", "البحث في الطلبات")}
          placeholder={t("Search…", "بحث…")}
          value={search}
          onChange={e => setSearch(e.target.value)}
        />
      </div>

      {!visible.length ? (
        <section className="empty">
          <p>
            {role === "supervisor"
              ? t("No batches awaiting safety review.", "لا توجد دفعات بانتظار مراجعة السلامة.")
              : role === "operations"
                ? t("No batches awaiting routing or booking.", "لا توجد دفعات بانتظار التوجيه أو الحجز.")
                : t("No pending rescues in this view.", "لا توجد طلبات معلقة في هذا العرض.")}
          </p>
          {ctx.can("submit") && (
            <Link prefetch={false} className="button empty-state-btn" href="/intake">
              <Plus size={15}/> {t("New Surplus", "فائض جديد")}
            </Link>
          )}
        </section>
      ) : (
        <div className="ops-split">
          <div className="ops-list" aria-label={t("Rescue queue", "قائمة الطلبات")}>
            {visible.map(b => {
              const cd = formatCountdown(b.deadline, w.now, t);
              const needsAct = isRoleActionNeeded(b, role);
              const dotClass = cd.urgent && needsAct ? "err" : needsAct ? "warn" : "ok";
              const dishTitle = localName(b.lots[0]?.name || b.site, t) + (b.lots.length > 1 ? ` +${b.lots.length - 1}` : "");
              return (
                <button
                  key={b.id}
                  type="button"
                  className="ops-row"
                  data-selected={selected?.id === b.id}
                  onClick={() => setSelectedId(b.id)}
                >
                  <div className="ops-row-top">
                    <strong>{localName(b.site, t)}</strong>
                    <span className="lot-status-inline" style={{fontSize: 12, color: cd.urgent && needsAct ? "var(--danger)" : "var(--muted)"}}>
                      <i className={`dot ${dotClass}`}/>{cd.label}
                    </span>
                  </div>
                  <div className="ops-row-meta">
                    <span>{dishTitle}{b.lots[0]?.destination && b.lots[0].destination!=="auto" && " · "+labelFor(b.lots[0].destination,t)}</span>
                    <span>{kg(b.metrics.total)} {t("kg", "كغ")}</span>
                  </div>
                </button>
              );
            })}
          </div>
          <div className="ops-detail">
            <Relay b={selected} ctx={ctx}/>
            {selected && (
              <Case
                key={[selected.id, w.role, selected.status, selected.lots.length, w.version].join(":")}
                ctx={{
                  ...ctx,
                  id: selected.id,
                  inline: true,
                  act: (action, fields = {}) => ctx.act(action, {batch: selected.id, ...fields}),
                }}
              />
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function ImpactHub({ctx}) {
  const {w, t} = ctx;
  const tz = w.settings?.timezone || "Asia/Dubai";
  const rows = w.batches || [];
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("");
  const lastReceipt = b => Math.max(0, ...b.legs.map(l => l.delivered || 0));
  const completed = rows.filter(b => b.status === "completed").sort((a, b) => lastReceipt(b) - lastReceipt(a));
  const sum = k => rows.reduce((n, b) => n + b.metrics[k], 0);
  const diversion = sum("total") ? (100 * sum("received") / sum("total")).toFixed(1) + "%" : "—";

  const matches = completed.filter(b =>
    (!filter || b.metrics[filter] > 0) &&
    [b.site, b.id, ...b.lots.map(l => l.name), ...b.legs.map(l => l.name)].join(" ").toLowerCase().includes(search.trim().toLowerCase())
  );

  return (
    <div>
      <div className="page-head">
        <h1>{t("Impact", "الأثر")}</h1>
      </div>

      <div className="stats">
        <div>
          <span>{t("Diverted", "المُحوّل")}</span>
          <strong>{kg(sum("received"))} <em>{t("kg", "كغ")}</em></strong>
          <small>{diversion} {t("of offered weight", "من الوزن المعروض")}</small>
        </div>
        <div>
          <span>{t("Meals Donated", "الوجبات المتبرع بها")}</span>
          <strong>{Math.floor(sum("donated") / 400)}</strong>
          <small>{kg(sum("donated"))} {t("kg verified donations", "كغ تبرعات مؤكدة")}</small>
        </div>
        <div>
          <span>{t("Signed Receipts", "الإيصالات الموقّعة")}</span>
          <strong>{completed.length}</strong>
          <small>{t("Dual-QR verified", "موثّق برمز الاستجابة")}</small>
        </div>
      </div>

      <Impact ctx={ctx}/>

      <section>
        <div className="bar">
          <h2>{t("Reconciled Receipts", "الإيصالات المكتملة")} · {matches.length}</h2>
          {completed.length > 0 && (
            <div className="bar">
              <input type="search" style={{width: 220, margin: 0}} placeholder={t("Search receipts…", "بحث الإيصالات…")} value={search} onChange={e => setSearch(e.target.value)}/>
              <select style={{width: 160, margin: 0}} aria-label={t("Destination", "الوجهة")} value={filter} onChange={e => setFilter(e.target.value)}>
                <option value="">{t("All", "الكل")}</option>
                <option value="donated">{t("Donation", "تبرع")}</option>
                <option value="sold">{t("Sale", "بيع")}</option>
                <option value="feed">{t("Animal feed", "علف حيواني")}</option>
                <option value="recycled">{t("Compost", "تسميد")}</option>
              </select>
            </div>
          )}
        </div>
        {!matches.length ? (
          <p className="empty">{t("Confirmed receipts appear here once delivery weight is reconciled.", "تظهر الإيصالات المؤكدة هنا بعد تسوية الوزن.")}</p>
        ) : (
          <Collections rows={matches} t={t} tz={tz} reports setError={ctx.setError}/>
        )}
      </section>
    </div>
  );
}

function SettingsView({ctx}) {
  const {w, t, act} = ctx;
  const isAdmin = ["admin", "demo"].includes(w.role);
  const canKitchen = isAdmin || ctx.can("kitchen");
  const [fieldIssue, showIssue] = useState("");
  const [panel, setPanel] = useState(() => {
    const tab = new URLSearchParams(location.search).get("tab");
    return ["farms","compost"].includes(tab) ? tab : canKitchen ? "kitchens" : "farms";
  });
  const [editingKitchenId, setEditingKitchenId] = useState(null);
  const kitchenFormRef = useRef(null);
  const emptyKitchen = {name: "", address: "", lat: w.settings?.lat ?? 25.2425, lng: w.settings?.lng ?? 55.3412, budget: 65, minutes: 45, halal_default: true, resale_default: false};
  const [kForm, setKForm] = useState(emptyKitchen);
  function startEditKitchen(k) {
    setEditingKitchenId(k.id);
    setKForm({
      name: k.name || "", address: k.address || "",
      lat: k.lat ?? 25.2425, lng: k.lng ?? 55.3412,
      budget: (k.budget || 0) / 100, minutes: k.minutes || 45,
      halal_default: !!k.halal_default, resale_default: !!k.resale_default,
    });
    requestAnimationFrame(() => kitchenFormRef.current?.scrollIntoView({behavior: "smooth", block: "start"}));
  }

  async function saveKitchen(e) {
    e.preventDefault();
    const res = await act("kitchen", {
      id: editingKitchenId || undefined,
      kitchen: {
        name: kForm.name, address: kForm.address,
        lat: Number(kForm.lat), lng: Number(kForm.lng),
        budget: Math.round(Number(kForm.budget) * 100), minutes: Number(kForm.minutes),
        halal_default: !!kForm.halal_default, resale_default: !!kForm.resale_default,
      },
    });
    if (res) { setEditingKitchenId(null); setKForm(emptyKitchen); }
  }
  return (
    <div style={{maxWidth: 820, margin: "0 auto"}}>
      <div className="page-head">
        <h1>{t("Settings", "الإعدادات")}</h1>
          <div className="segmented" role="group" aria-label={t("Settings sections", "أقسام الإعدادات")}>
            {[
              ...(canKitchen ? [["kitchens", t("Kitchens", "المطابخ")]] : []),
              ["farms", t("Farms","المزارع")],
              ["compost", t("Compost Plants","مصانع السماد")],
            ].map(([tabId, label]) => (
              <button
                key={tabId}
                type="button"
                aria-pressed={tabId === panel}
                onClick={() => { setPanel(tabId); history.replaceState(history.state, "", "?tab=" + tabId); }}
              >
                {label}
              </button>
            ))}
          </div>
      </div>

      {canKitchen && (
        <section hidden={panel !== "kitchens"}>
          <h2>{t("Saved Kitchens", "المطابخ المحفوظة")}</h2>
          {(w.kitchens || []).map(k => (
            <article key={k.id}>
              <div>
                <strong>{k.name}</strong>
                <small>{k.address || `${k.lat}, ${k.lng}`} · {k.minutes} {t("min", "د")} · {money(k.budget, w.settings?.currency)}{k.halal_default ? t(" · Halal", " · حلال") : ""}</small>
              </div>
              <div className="bar">
                <Button type="button" className="btn-ghost" onClick={() => startEditKitchen(k)}><Pencil size={14}/> {t("Edit", "تعديل")}</Button>
                <Button type="button" className="btn-ghost" aria-label={"Delete " + k.name} onClick={() => act("kitchen", {id: k.id, delete: true})}><Trash2 size={14}/></Button>
              </div>
            </article>
          ))}

          <form ref={kitchenFormRef} onSubmit={saveKitchen} className="subform" onInvalid={e => showIssue(e.target.validationMessage)} onInput={() => showIssue("")}>
            {fieldIssue && <p role="alert">{fieldIssue}</p>}
            <div className="bar">
              <h3>{editingKitchenId ? t("Edit kitchen", "تعديل مطبخ") : t("Add kitchen", "إضافة مطبخ")}</h3>
              {editingKitchenId && <Button type="button" className="btn-ghost" onClick={() => { setEditingKitchenId(null); setKForm(emptyKitchen); }}>{t("Cancel", "إلغاء")}</Button>}
            </div>
            <div className="fields">
              <label>{t("Kitchen name", "اسم المطبخ")}<input required pattern=".*\S.*" maxLength={120} value={kForm.name} onChange={e => setKForm({...kForm, name: e.target.value})} placeholder="Main Banquet Kitchen"/></label>
              <label>{t("Address / Wing", "العنوان")}<input value={kForm.address} onChange={e => setKForm({...kForm, address: e.target.value})} placeholder="Loading Bay B"/></label>
              <label>{t("Default window (min)", "المهلة (د)")}<input type="number" required min={5} max={1440} value={kForm.minutes} onChange={e => setKForm({...kForm, minutes: e.target.value})}/></label>
              <label>{t(`Default budget (${w.settings?.currency || "AED"})`, "الميزانية")}<input type="number" required min={0} step="0.01" value={kForm.budget} onChange={e => setKForm({...kForm, budget: e.target.value})}/></label>
              <label>{t("Latitude", "خط العرض")}<input type="number" required step="any" value={kForm.lat} onChange={e => setKForm({...kForm, lat: e.target.value})}/></label>
              <label>{t("Longitude", "خط الطول")}<input type="number" required step="any" value={kForm.lng} onChange={e => setKForm({...kForm, lng: e.target.value})}/></label>
            </div>
            <div className="actions">
              <label className="tick"><input type="checkbox" checked={kForm.halal_default} onChange={e => setKForm({...kForm, halal_default: e.target.checked})}/>{t("Halal by default", "حلال افتراضياً")}</label>
              <label className="tick"><input type="checkbox" checked={kForm.resale_default} onChange={e => setKForm({...kForm, resale_default: e.target.checked})}/>{t("Allow resale", "السماح بالبيع")}</label>
            </div>
            <div className="actions">
              <Button type="submit" className="button">{editingKitchenId ? t("Update kitchen", "تحديث المطبخ") : t("Save kitchen", "حفظ المطبخ")}</Button>
            </div>
          </form>
        </section>
      )}
      {panel !== "kitchens" && <Facilities key={panel} ctx={ctx} kind={panel==="farms"?"farm":"compost"}/>}
    </div>
  );
}

export default function Workspace() {
  const path = usePathname(), router = useRouter();
  const [, section = "", id] = path.split("/");
  const [w, setW] = useState(null), [error, setError] = useState(""), [busy, setBusy] = useState(false);
  const [ar, setAr] = useState(false), [health, setHealth] = useState(null);
  const [demoRole, setDemoRole] = useState("demo"), [demoPartner, setDemoPartner] = useState("shelter-a");
  const [submitted, setSubmitted] = useState(null);
  const [dupPrompt, setDupPrompt] = useState(null);
  const [showPin, setShowPin] = useState(false);
  const [pinState, setPinState] = useState({checked: false, required: false, authenticated: true, label: null});
  const lock = useRef(false), retry = useRef({});
  const generation = useRef(0), loaded = useRef(0), checked = useRef(0);
  const t = (en, arabic) => ar ? arabic : en;

  async function load() {
    const ticket = ++generation.current;
    try {
      let next = await api("workspace");
      const step = sessionStorage.exerciseStart;
      if (section === "rescues" && sessionStorage.practice && next.role === "demo" && step) {
        if (!next.exercise) {
          await post("actions", {action:"walkthrough", interactive:true, step, version:0, request:sessionStorage.practice});
          next = await api("workspace");
        }
        sessionStorage.removeItem("exerciseStart");
      }
      if (ticket === generation.current) {
        loaded.current = Date.now();
        if(next.shared)setDemoRole(next.role);
        setW(next);
        setError("");
      }
    } catch (e) { setError(e.message); }
    if (Date.now() - checked.current < 60000) return;
    checked.current = Date.now();
    api("health").then(setHealth).catch(() => setHealth(null));
  }

  useEffect(() => {
    const lang = new URLSearchParams(location.search).get("lang");
    if (lang === "en" || lang === "ar") localStorage.lang = lang;
    setAr(localStorage.lang === "ar");
    if(!Object.hasOwn(ROLE_META,sessionStorage.demoRole)||sessionStorage.demoRole==="admin") sessionStorage.removeItem("demoRole");
    if(location.pathname==="/intake")sessionStorage.demoRole="chef";
    if(location.pathname==="/settings"&&new URLSearchParams(location.search).has("register"))sessionStorage.demoRole="control";
    if (location.pathname.split("/")[1] !== "rescues") {
      sessionStorage.removeItem("practice");
      sessionStorage.removeItem("exerciseStart");
    } else if (sessionStorage.practice) {
      setAr(sessionStorage.exerciseLang === "ar");
    }
    sessionStorage.removeItem("operator");
    setDemoRole(sessionStorage.getItem("demoRole") || "demo");
    setDemoPartner(sessionStorage.getItem("demoPartner") || "shelter-a");
    const onPinRequired = () => setPinState(prev => ({...prev, checked: true, required: true, authenticated: false}));
    window.addEventListener("circaplate:pin-required", onPinRequired);
    fetch("/api/auth/status", {cache: "no-store", credentials: "same-origin"})
      .then(r => (r.ok ? r.json() : null))
      .then(data => {
        if (data) setPinState({...data, checked: true, required: !!data.required, authenticated: !!data.authenticated, label: data.label || null});
        else setPinState(prev => ({...prev, checked: true}));
      })
      .catch(() => setPinState(prev => ({...prev, checked: true})));
    return () => window.removeEventListener("circaplate:pin-required", onPinRequired);
  }, []);

  useEffect(() => {
    if (!id) setSubmitted(null);
    setDupPrompt(null);
    if (!w || id || Date.now() - loaded.current > 10000) load();
    window.scrollTo(0, 0);
  }, [path]);

  useEffect(() => {
    if (section === "intake" || section === "settings") return;
    const timer = setInterval(async () => {
      if (lock.current || document.hidden) return;
      try {
        const ticket = generation.current;
        const next = await api("workspace");
        if (ticket === generation.current && !lock.current) setW(old => old && next.version >= old.version ? next : old);
      } catch {
        setError(t("Connection interrupted. Refresh to check status.", "انقطع الاتصال. قم بالتحديث."));
      }
    }, 30000);
    return () => clearInterval(timer);
  }, [section, ar]);

  useEffect(() => {
    document.documentElement.lang = ar ? "ar" : "en";
    document.documentElement.dir = ar ? "rtl" : "ltr";
    document.documentElement.classList.remove("dark");
  }, [ar]);

  async function act(action, fields = {}, _retried = false) {
    if (lock.current) return;
    lock.current = true; setBusy(true); setError("");
    const currentVersion = fields._version ?? w.version;
    const {_version, ...cleanFields} = fields;
    const targetBatch = cleanFields.batch || id;
    const data = {version: currentVersion, batch: targetBatch, action, ...cleanFields};
    const fingerprint = JSON.stringify(data);
    retry.current[fingerprint] ||= crypto.randomUUID();
    try {
      const result = await post("actions", {...data, request: retry.current[fingerprint]});
      await load();
      if (action === "submit") {
        sessionStorage.removeItem(draftKey(w, false));
        setSubmitted(result.id);
        router.replace("/rescues/" + result.id);
      } else if (action === "correct") {
        router.push("/rescues/" + result.id);
      }
      if(w.shared&&!id&&targetBatch&&["request_rematch","review","agent_review","accept","book","assign_driver","pickup","receive","return","pause","request_checks"].includes(action)) router.push("/rescues/"+targetBatch);
      return result;
    } catch (e) {
      if (e.message.startsWith("Updates available") && ["facility","farm_review","split_review", "capacity", "accept", "assign_driver", "request_rematch", "request_checks", "answer_checks", "review", "replan", "hold_balance"].includes(action)) {
        await load();
        setError(t("The rescue changed. Check latest details before confirming.", "تم تعديل الطلب. راجع التفاصيل قبل التأكيد."));
        return null;
      }
      if (!_retried && e.message.startsWith("Updates available")) {
        try {
          const freshWs = await api("workspace");
          setW(freshWs);
          lock.current = false; setBusy(false);
          return await act(action, {...cleanFields, _version: freshWs.version}, true);
        } catch {}
      }
      if (action === "submit" && !cleanFields.distinct && e.message.startsWith("Possible duplicate")) {
        setDupPrompt({message: e.message, fields: cleanFields});
        return null;
      }
      setError(e.message); window.scrollTo(0, 0);
    } finally { lock.current = false; setBusy(false); }
  }

  function switchRole(nextRole, scope, path) {
    if(busy)return;
    setW(null);setError("");setSubmitted(null);setDupPrompt(null);
    setDemoRole(nextRole);
    sessionStorage.demoRole=nextRole;
    if(scope){
      if(nextRole==="chef")sessionStorage.demoKitchen=scope;
      if(nextRole==="courier")sessionStorage.demoDriver=scope;
      if(nextRole==="recipient"){sessionStorage.demoPartner=scope;setDemoPartner(scope)}
    }
    router.push(path||(nextRole==="chef"?"/intake":"/"));
    load();
  }
  const roleName=r=>ROLE_META[r]?t(ROLE_META[r].en,ROLE_META[r].ar):r;
  const can = a => ["demo", "admin"].includes(w?.role) || w?.permissions?.includes(a);
  const ctx = {w, t, ar, roleName, switchRole, can, busy, ai: health?.extraction, section, id, act, router, setError, load};

  const allowedRoles = ROUTE_ROLES[section];
  const blocked = w && allowedRoles && (section === "intake" ? !can("submit") : !allowedRoles.includes(w.role));
  const visibleNav = w ? getRoleNav(w.role) : [];
  const actionCount = w ? w.counts?.[w.role] ?? (w.batches || []).filter(b => isRoleActionNeeded(b, w.role)).length : 0;
  const currentBatch = id && w?.batches?.find(b => b.id === id);
  const original = dupPrompt && w?.batches.find(b => dupPrompt.message.includes(b.id));
  const tz = w?.settings?.timezone || "Asia/Dubai";
  const showHeaderCta = w && (section || w.batches.length > 0) && can("submit") && w.role !== "chef" && section !== "intake";

  function renderMainView() {
    if (blocked) {
      return (
        <section role="alert">
          <h2>{t("Unavailable for this role", "غير متاح لهذا الدور")}</h2>
          <div className="actions"><Link prefetch={false} className="button" href="/">{t("Return home", "العودة للرئيسية")}</Link></div>
        </section>
      );
    }
    if(w.shared&&w.role==="analyst"){
      if(section==="rescues"&&currentBatch?.status==="completed")return <section>
        <Link href="/esg">← {t("Impact","الأثر")}</Link>
        <h1>{currentBatch.site}</h1><p>{currentBatch.id}</p>
        <LinkedReviews b={currentBatch} w={w} t={t}/>
        <Receipt b={currentBatch} t={t} setError={setError}/>
      </section>;
      return <ImpactHub ctx={ctx}/>;
    }
    if (currentBatch && submitted === id) return <Submitted b={currentBatch} t={t} w={w} view={() => setSubmitted(null)}/>;
    if (section === "settings") return <SettingsView key={w.role} ctx={ctx}/>;
    if (section === "network") return <Network ctx={ctx}/>;
    if (section === "intake") return <Intake key={w.partner} ctx={ctx}/>;
    if (section === "esg" || section === "reports") return <ImpactHub ctx={ctx}/>;
    if (id || section === "handoff") return <Case key={[id, w.role, currentBatch?.status, currentBatch?.lots?.length].join(":")} ctx={ctx}/>;

    if (w.role === "recipient") return <PartnerDesk ctx={ctx}/>;
    if (w.role === "courier") {
      const runs = (w.batches || []).filter(b => !terminal.includes(b.status) && b.legs.some(l => ["booked", "picked"].includes(l.status)));
      return <MyRuns ctx={ctx} rows={runs}/>;
    }
    if (w.role === "analyst") return <ImpactHub ctx={ctx}/>;
    if (w.role === "chef" && !section) return <Intake ctx={ctx}/>;

    return <OperationsWorkbench ctx={ctx}/>;
  }

  async function lockWorkspace() {
    try {
      const res = await fetch("/api/auth/logout", {method: "POST", credentials: "same-origin"});
      if (!res.ok) throw new Error();
    } catch { setError(t("Could not sign out", "تعذر تسجيل الخروج")); return; }
    if (!pinState.required) {
      setPinState(prev => ({...prev, authenticated: false, label: null}));
      return;
    }
    setW(null);
    setError("");
    setPinState({checked: true, required: true, authenticated: false, label: null});
  }

  // PIN gate protects all operational workspace views (QR handoffs stay accessible outside the PIN gate)
  if (section !== "handoff" && pinState.checked && pinState.required && !pinState.authenticated) {
    return (
      <PinGate
        ar={ar}
        setAr={setAr}
        onUnlocked={label => {
          setPinState({checked: true, required: true, authenticated: true, label});
          setError("");
          load();
        }}
      />
    );
  }

  // Live Rescue opens a simulation in its own tab. Keep its actions away from the shared ledger.
  if (w?.role === "demo" && section === "rescues" && sessionStorage.practice) {
    return <main className="content">
      <a href="/play">{t("Back to AI Rescue","العودة إلى الإنقاذ")}</a>
      {error && <p role="alert">{error}</p>}
      <fieldset disabled={busy}>
        {w.exercise ? <Exercise ctx={ctx}/> : currentBatch && <Receipt b={currentBatch} t={t} setError={setError}/>}
      </fieldset>
    </main>;
  }

  return (
    <div className="workspace">
      <a className="skip-link" href="#workspace-content">{t("Skip to content", "تخطي إلى المحتوى")}</a>

      <header className="topbar">
        <div className="topbar-inner">
          <div className="topbar-left">
            <Link prefetch={false} className="brand-link" href={w?.role === "chef" ? "/intake" : "/"}>
              <span className="brand-mark"><Leaf size={13}/></span>
              <span>SaveEvery<span className="brand-bite">Bite</span></span>
            </Link>

            {visibleNav.length > 0 && (
              <nav className="topnav" aria-label={t("Primary", "التنقل الرئيسي")}>
                {visibleNav.map(item => {
                  const isCurrent = item.match.includes(section);
                  return (
                    <Link
                      key={item.url}
                      prefetch={false}
                      href={"/" + item.url}
                      onPointerEnter={() => { if (item.url === "network") import("leaflet"); }}
                      className={isCurrent ? "current" : ""}
                      aria-current={isCurrent ? "page" : undefined}
                    >
                      <span>{t(item.en, item.ar)}</span>
                      {item.showCount && actionCount > 0 && <span className="nav-count">{actionCount}</span>}
                    </Link>
                  );
                })}
              </nav>
            )}
          </div>

          <div className="topbar-right">
            {showHeaderCta && (
              <Link prefetch={false} className="button" href="/intake">
                <Plus size={15}/> {t("New Surplus", "فائض جديد")}
              </Link>
            )}

            <Button type="button" className="btn-ghost" onClick={() => { setAr(!ar); localStorage.lang = ar ? "en" : "ar"; }}>
              {ar ? "EN" : "عربي"}
            </Button>

            {pinState.available && !pinState.required && (
              <Button type="button" className="btn-ghost quota-pin"
                onClick={pinState.authenticated ? lockWorkspace : () => setShowPin(true)}
                title={pinState.authenticated ? t("Sign out", "خروج") : t("Use evaluation PIN", "استخدم رمز التقييم")}>
                <Lock size={14}/> {pinState.authenticated ? t("Sign out", "خروج") : t("PIN", "رمز")}
              </Button>
            )}
            {showPin && (
              <dialog className="quota-dialog" ref={el => { if (el && !el.open) el.showModal(); }}
                onCancel={() => setShowPin(false)}>
                <PinGate ar={ar} setAr={setAr} limit={pinState.pin_limit} onCancel={() => setShowPin(false)}
                  onUnlocked={label => {
                    setPinState(prev => ({...prev, authenticated: true, label}));
                    setShowPin(false);
                  }}/>
              </dialog>
            )}
            {pinState.required && pinState.authenticated && (
              <Button
                type="button"
                className="btn-ghost"
                title={t("Lock workspace", "قفل مساحة العمل")}
                aria-label={t("Lock workspace", "قفل مساحة العمل")}
                onClick={lockWorkspace}
              >
                <Lock size={14}/>
              </Button>
            )}

            {w?.demo && (
              <select
                className="role-select"
                aria-label={t("Role", "الدور")}
                disabled={busy} value={w.shared?w.role:demoRole}
                onChange={e => switchRole(e.target.value)}
              >
                {Object.entries(ROLE_META).filter(([k]) => k !== "admin" && k!==(w.shared?"demo":"control")).map(([k, v]) => (
                  <option key={k} value={k}>{t(v.en, v.ar)}{w.counts?.[k]?" · "+w.counts[k]:""}</option>
                ))}
              </select>
            )}

            {w?.shared&&["chef","courier"].includes(w.role)&&(
              <select className="role-select scope-select" disabled={busy} aria-label={w.role==="chef"?t("Kitchen site","موقع المطبخ"):t("Courier assignment","تعيين السائق")}
                value={w.partner} onChange={e=>switchRole(w.role,e.target.value)}>
                {(w.role==="chef"?w.site_choices:w.drivers).map(p=><option key={p.id} value={p.id}>{p.name}{w.scope_counts?.[p.id]?" · "+w.scope_counts[p.id]:""}</option>)}
              </select>
            )}
            {w?.demo && demoRole === "recipient" && (w.demo_partners?.length > 0) && (
              <select
                className="role-select"
                id="demo-site"
                aria-label={t("Partner site", "موقع الشريك")}
                disabled={busy} value={w.partner||demoPartner}
                onChange={e => switchRole("recipient", e.target.value)}
              >
                {w.demo_partners.map(p => <option key={p.id} value={p.id}>{p.name}{w.scope_counts?.[p.id]?" · "+w.scope_counts[p.id]:""}</option>)}
              </select>
            )}


          </div>
        </div>
      </header>

      <main className="content" id="workspace-content" tabIndex={-1}>
        {error && (
          <div className="alert bar" role="alert">
            <span>{error}</span>
            {!w&&<button type="button" onClick={()=>{sessionStorage.removeItem("demoKitchen");sessionStorage.removeItem("demoPartner");sessionStorage.removeItem("demoDriver");switchRole("control")}}>{t("Operations","العمليات")}</button>}
            <Button type="button" onClick={load}>{t("Refresh", "تحديث")}</Button>
          </div>
        )}

        {w ? (
          <fieldset disabled={busy}>
            {!section && can("submit") && w.role !== "chef" && <ResumeDraft w={w} t={t}/>}
            {currentBatch&&section==="rescues"&&<Relay ctx={ctx} b={currentBatch}/>}
            {renderMainView()}
          </fieldset>
        ) : !error && <Pending/>}
      </main>

      <ConfirmDialog
        open={!!dupPrompt}
        onClose={() => setDupPrompt(null)}
        onConfirm={() => dupPrompt && act("submit", {...dupPrompt.fields, distinct: true})}
        title={t("Possible duplicate rescue", "احتمال تكرار الطلب")}
        message={
          <>
            {original ? (
              <Link href={"/rescues/" + original.id} onClick={() => setDupPrompt(null)}>
                {original.lots.map(l => l.name).join(", ")} · {time(original.created, tz, t)} ↗
              </Link>
            ) : dupPrompt?.message}{" "}
            {t("Submit as a separate rescue?", "هل تريد إرساله كطلب مستقل؟")}
          </>
        }
        confirmLabel={t("Submit separate rescue", "إرسال كطلب مستقل")}
        cancelLabel={t("Cancel", "إلغاء")}
      />
    </div>
  );
}
