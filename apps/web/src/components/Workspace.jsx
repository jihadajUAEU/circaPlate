"use client";
import {PartnerDesk,localName} from "./FieldWork";
import Impact from "./Impact";
import {DemoTools,MyRuns} from "./DemoTools";
import {Button} from "./ui/button";
import {useEffect, useState, useRef} from "react";
import {usePathname, useRouter} from "next/navigation";
import Link from "next/link";
import {
  Box, Clock3, Layers, LayoutDashboard, Truck, Inbox, ClipboardList, Users, Settings,
  ChartNoAxesCombined, FileText, ClipboardCheck, Plus, ArrowRight,
  RefreshCw, Moon, Sun, Menu, X, Leaf, Globe, Check, ChevronRight,
  MapPin, ArrowUpRight, ShieldCheck, Eye, EyeOff, KeyRound, Copy, Trash2, ChefHat
} from "lucide-react";
import {FoodThumbnail} from "./FoodThumbnail";
import {ApprovalQueue} from "./ApprovalQueue";
import {Requests} from "./Requests";
import Intake from "./Intake";
import {Network, Locations} from "./Network";
import {Collections} from "./Outcomes";
import {Exercise,DecisionList} from "./Exercise";
import Case from "./Case";
import {ConfirmDialog, PromptDialog} from "./Modal";

const NAV_ITEMS = [
  {url: "", en: "Overview", ar: "نظرة عامة", icon: LayoutDashboard, roles: ["demo","admin","chef","supervisor","operations","recipient","courier","analyst"]},
  {url: "intake", en: "New rescue", ar: "طلب جديد", icon: Plus, roles: ["chef"]},
  {url: "rescues", en: "Rescues", ar: "الطلبات", icon: ClipboardList, roles: ["demo","admin","chef","supervisor","operations","recipient","courier","analyst"]},
  {url: "approvals", en: "Approvals", ar: "الموافقات", icon: ClipboardCheck, roles: ["demo","admin","supervisor"]},
  {url: "dispatch", en: "Dispatch", ar: "النقل", icon: Truck, roles: ["demo","admin","operations","courier"]},
  {url: "network", en: "Recipients", ar: "المستلمون", icon: Users, roles: ["demo","admin","operations"]},
  {url: "messages", en: "Inbox", ar: "الرسائل", icon: Inbox, roles: ["demo","admin","operations","recipient"]},
  {url: "esg", en: "Impact", ar: "الأثر", icon: ChartNoAxesCombined, roles: ["demo","admin","analyst","supervisor"]},
  {url: "reports", en: "Reports", ar: "التقارير", icon: FileText, roles: ["demo","admin","analyst","supervisor","operations"]},
  {url: "settings", en: "Settings", ar: "الإعدادات", icon: Settings, roles: ["demo","admin","chef","supervisor","operations","recipient","courier","analyst"]},
];

export const ROLE_META = {
  demo: {en: "All Roles (Demo)", ar: "كل الصلاحيات (تجريبي)", desc: ["Full workflow across all roles.","جميع الصلاحيات في مساحة تجريبية."]},
  admin: {en: "Admin", ar: "مدير النظام", desc: ["Manage operations, kitchens, settings, and team keys.","إدارة الموقع والإعدادات وصلاحيات الفريق."]},
  chef: {en: "Kitchen / Chef", ar: "المطبخ / الطاهي", desc: ["Snap photos, log surplus, and fix returned lots.","تصوير الفائض وتسجيله وتصحيح الطلبات."]},
  supervisor: {en: "Food Safety Supervisor", ar: "مشرف سلامة الغذاء", desc: ["Review safety checks, release lots, or handle holds.","مراجعة السلامة والموافقة والاستبعاد وتسوية الفروقات."]},
  operations: {en: "Operations / Dispatch", ar: "العمليات والنقل", desc: ["Manage recipients, replan budgets, and book transport.","إدارة الجهات المستلمة والميزانية والنقل."]},
  recipient: {en: "Recipient Partner", ar: "جهة الاستلام", desc: ["Accept offers and confirm received weight.","قبول العروض وتأكيد الوزن المستلم."]},
  courier: {en: "Courier / Driver", ar: "السائق / الناقل", desc: ["Confirm pickups and report delivery issues.","تأكيد الاستلام من المطبخ والإبلاغ عن مشكلات التوصيل."]},
  analyst: {en: "ESG Analyst", ar: "محلل الأثر", desc: ["Read-only impact metrics and receipt PDFs.","عرض مؤشرات الأثر وتقارير الاستلام."]},
};

const labels = {
  declined:["Declined","تم الرفض"], corrected:["Corrected","تم التصحيح"],
  prepared_meals:["Prepared meals","وجبات جاهزة"],protein_meat:["Meat & poultry","لحوم ودواجن"],
  seafood:["Seafood","بحريات"],dairy:["Dairy","ألبان"],produce:["Produce","خضار وفواكه"],
  bakery:["Bakery","مخبوزات"],beverages:["Beverages","مشروبات"],
  decisions_recorded:["Review completed","اكتملت المراجعة"],driver_cancel:["Driver cancelled","ألغى السائق"],
  replan:["Replanned","إعادة التخطيط"],pause:["Paused","معلّق"],resume:["Resumed","استئناف"],
  correct:["Corrected","تم التصحيح"],return:["Returned to kitchen","إعادة للمطبخ"],resolve:["Reconciled","تمت التسوية"],
  close_balance:["Unplaced balance documented","توثيق الرصيد"],failed:["Failed","فشل"],
  sending:["Sending","جارٍ الإرسال"],recall:["Recalled","مسترجع"],cancel:["Cancelled","ملغى"],
  simulation:["Simulation","محاكاة"],clarification_required:["Clarification needed","يتطلب توضيحاً"],
  over_budget:["Over remaining budget","فوق الميزانية"],different_origin:["Quote for another kitchen","سعر لمطبخ آخر"],
  late:["Outside pickup window","خارج المهلة"],incompatible:["Diet or allergen mismatch","عدم توافق غذائي"],
  feed:["Animal feed","علف حيواني"],pending:["Pending","قيد الانتظار"],release:["Released","مسموح"],reject:["Excluded","مستبعد"],recycle:["Processing only","معالجة فقط"],
  sealed:["Sealed","محكم"],open:["Open","مفتوح"],covered:["Covered","مغطى"],unknown:["Unknown","غير معروف"],
  submitted:["Submitted","تم الإرسال"],plan_updated:["Route plan updated","تحديث المسار"],
  reservation_released:["Reservation released","إلغاء الحجز"],accept:["Accepted","تم القبول"],receive:["Receipt","استلام"],
  pickup:["Pickup","جمع"],book:["Booking recorded","تسجيل الحجز"],decline:["Declined","تم الرفض"],
  review:["Needs review","للمراجعة"],correction:["Needs correction","للتصحيح"],paused:["On hold","معلّق"],
  unplaced:["No route","لا يوجد مسار"],partial:["Partly allocated","تخصيص جزئي"],
  awaiting_recipient:["Awaiting reply","بانتظار الرد"],booking_required:["Record booking","احجز النقل"],
  booked:["Booked","تم الحجز"],in_transit:["In transit","في الطريق"],discrepancy:["Weight mismatch","فرق في الوزن"],
  completed:["Completed","مكتمل"],rejected:["Rejected","مرفوض"],recalled:["Recalled","تم الاسترجاع"],
  cancelled:["Cancelled","ملغى"],accepted:["Accepted","مقبول"],offered:["Offered","عرض مرسل"],
  picked:["Collected","تم الاستلام"],received:["Received","تم التسليم"],available:["Available","متاح"],
  full:["Full","ممتلئ"],closed:["Closed","مغلق"],unconfirmed:["Unconfirmed","غير مؤكد"],suspended:["Suspended","متوقف"],
  kitchen:["Kitchen updated","تحديث المطبخ"],settings:["Settings updated","تحديث الإعدادات"],
  safety_agent_hold:["Safety Agent hold","توقف وكيل السلامة"],
};

export const terminal = ["recalled","completed","rejected","cancelled"];
export const kg = g => Number((g/1000).toFixed(3));
export const money = (v, currency) => {
  const num = (v/100).toLocaleString("en-US",{maximumFractionDigits:2});
  return currency ? `${currency} ${num}` : num;
};
export function status(s, t) { return labels[s] ? t(...labels[s]) : String(s || "").replaceAll("_"," "); }
export function time(ts, tz = "Asia/Dubai", t = en => en) {
  try {
    return new Date(ts*1000).toLocaleString(t("en-GB","ar-AE"),{timeZone:tz,hour:"2-digit",minute:"2-digit",day:"numeric",month:"short"});
  } catch {
    return new Date(ts*1000).toLocaleString(t("en-GB","ar-AE"),{hour:"2-digit",minute:"2-digit",day:"numeric",month:"short"});
  }
}
export function Badge({s, t}) { return <span className={"badge "+s}>{status(s, t)}</span>; }

export async function api(path, options = {}) {
  const key = sessionStorage.getItem("operator");
  const demo = sessionStorage.getItem("practice") || localStorage.getItem("demo") || crypto.randomUUID();
  if (!options.headers?.["X-Demo"] && !sessionStorage.getItem("practice")) localStorage.setItem("demo", demo);
  const headers = key ? {Authorization: "Bearer " + key} : {"X-Demo": demo};
  if (!key) {
    const demoRole = sessionStorage.getItem("demoRole") || "";
    const demoPartner = sessionStorage.getItem("demoPartner") || "";
    if (demoRole && demoRole !== "demo") headers["X-Demo-Role"] = demoRole;
    if (demoPartner) headers["X-Demo-Partner"] = demoPartner;
  }
  const r = await fetch("/api/" + path, {
    cache: "no-store",
    signal: AbortSignal.timeout(45000),
    ...options,
    headers: {...headers, ...options.headers},
  });
  if (!r.ok) {
    const err = await r.json().catch(() => null);
    throw new Error(typeof err?.detail === "string" ? err.detail : "Request failed (" + r.status + ")");
  }
  return r.headers.get("Content-Type")?.includes("json") ? r.json() : r.blob();
}
export const post = (path, body) => api(path, {method:"POST", body:JSON.stringify(body), headers:{"Content-Type":"application/json"}});

function Ledger({rows, t, tz, empty, reports, setError}) {
  return !rows.length ? <p className="empty">{empty || t("No matching collections.","لا توجد طلبات مطابقة.")}</p> :
    <>
    <Collections rows={rows} t={t} tz={tz} reports={reports} setError={setError}/>
    {!reports && <div className="scroll desktop-ledger"><table><thead><tr>{[t("Kitchen / rescue","المطبخ والطلب"),t("Deadline","الموعد"),t("Offered","المعروض"),t("Received","المستلم"),t("Status","الحالة"),""].map(x=><th key={x}>{x}</th>)}</tr></thead>
    <tbody>{rows.map(b=><tr key={b.id}><td><Link className="food-title" href={"/rescues/"+b.id}><FoodThumbnail batch={b}/><span>{b.site}<small>{b.id} · {b.lots.map(l=>l.name).join(", ")}</small></span></Link></td>
    <td>{time(b.deadline, tz, t)}</td><td>{kg(b.metrics.total)} {t("kg","كغ")}</td><td>{kg(b.metrics.received)} {t("kg","كغ")}</td><td><Badge s={b.status} t={t}/></td><td><ChevronRight aria-hidden size={17}/></td></tr>)}</tbody></table></div>}</>;
}

const loadGrams = leg => Object.values(leg.split).reduce((n,v)=>n+v,0);
const approval = b => ["review","paused","discrepancy"].includes(b.status) || readyToClose(b);
const dispatch = b => !terminal.includes(b.status) && (["partial","unplaced"].includes(b.status) || b.legs.some(l => !["cancelled","received"].includes(l.status)));
const readyToClose = b => ["partial","unplaced"].includes(b.status) &&
  b.legs.every(l => ["received","cancelled"].includes(l.status));

function RecentRescues({rows,t,tz}) {
  if (!rows.length) return <p>{t("New rescues will appear here.","ستظهر الطلبات الجديدة هنا.")}</p>;
  return <>
    <Collections rows={rows} t={t} tz={tz}/>
    <div className="scroll desktop-ledger"><table>
      <thead><tr>{[t("ID","المعرّف"), t("Source","المصدر"), t("Recipient","المستلم"), t("Weight","الوزن"), t("Status","الحالة")].map(label=><th key={label}>{label}</th>)}</tr></thead>
      <tbody>{rows.map(b=><tr key={b.id}>
        <td><Link href={"/rescues/"+b.id}>{b.id}</Link></td>
        <td><Link className="food-title" href={"/rescues/"+b.id}><FoodThumbnail batch={b}/><span>{b.site}<small>{b.lots.map(l=>l.name).join(", ")}</small></span></Link></td>
        <td>{b.legs.filter(l=>l.status!=="cancelled").map(l=>l.name).join(", ") || "—"}</td>
        <td>{kg(b.metrics.total)} {t("kg","كغ")}</td>
        <td><Badge s={b.status} t={t}/></td>
      </tr>)}</tbody>
    </table></div>
  </>;
}

function Queue({section,rows,t,tz}) {
  const [choice,choose]=useState("");
  const item=rows.find(b=>b.id===choice)||rows[0];
  const List=section==="approvals"?ApprovalQueue:Ledger;
  if(!item || section==="rescues")return <List rows={rows} t={t} tz={tz}/>;
  return <div className="queue-view"><div><List rows={rows} t={t} tz={tz}/></div>
    <div className="queue-detail">
      <label>{t("Preview","معاينة")}<select value={item.id} onChange={e=>choose(e.target.value)}>
        {rows.map(b=><option value={b.id} key={b.id}>{b.site} · {b.id}</option>)}</select></label>
      <h3>{item.site}</h3><Badge s={item.status} t={t}/> · {time(item.deadline,tz,t)}
      <DecisionList rows={[item]} t={t}/>
      <Link className="button" href={"/rescues/"+item.id}>{t("Open rescue","فتح الطلب")}</Link>
    </div></div>
}

function Dashboard({ctx}) {
  const {w, t, section, can} = ctx;
  const tz = w.settings?.timezone || "Asia/Dubai";
  const cur = w.settings?.currency || "AED";
  const [filter, setFilter] = useState(""), [search, setSearch] = useState("");
  const rows = w.batches;
  const [booking, setBooking] = useState(null);
  const [date,setDate] = useState("");
  const lastReceipt = b => Math.max(0,...b.legs.map(l=>l.delivered||0));
  const completed = rows.filter(b=>b.status==="completed").sort((a,b)=>lastReceipt(b)-lastReceipt(a));
  const site = w.partners.find(p=>p.id===w.partner)?.name || w.partner;
  const prompts = {
    chef: t("Start a rescue with a dish and its weight.","ابدأ باسم الصنف والوزن"),
    supervisor: t("Submissions that need review will appear here.","ستظهر هنا الطلبات للمراجعة"),
    operations: t("Record a booking once a partner accepts.","سجّل الحجز بعد قبول الشريك"),
    recipient: t("No incoming offers or deliveries","لا توجد عروض أو توصيلات"),
    courier: t("No confirmed pickups","لا توجد طلبات استلام مؤكدة"),
    demo: t("Start in the kitchen, then review, dispatch and confirm delivery.","ابدأ بالمطبخ ثم المراجعة والنقل والتسليم")
  };
  const sum = k => rows.reduce((n, b) => n + b.metrics[k], 0);
  const pending = rows.filter(b => !terminal.includes(b.status)).sort((a, b) => a.deadline - b.deadline);


  // Role-specific attention queue
  const queue = pending.filter(b => {
    if (w.role === "chef") return ["correction", "review", "booked", "in_transit"].includes(b.status);
    if (w.role === "supervisor") return approval(b);
    if (w.role === "operations") return ["booking_required", "partial", "unplaced", "awaiting_recipient"].includes(b.status);
    if (w.role === "recipient") return b.legs.some(l => ["offered", "picked", "discrepancy"].includes(l.status));
    if (w.role === "courier") return b.legs.some(l => ["booked", "picked"].includes(l.status));
    return b.deadline - w.now < 900 || ["review","paused","correction","partial","discrepancy","unplaced","booking_required"].includes(b.status);
  });

  const overview = !section && ["demo","admin","operations"].includes(w.role);
  const recent = overview || section==="esg" || w.role==="analyst" ? rows : rows.filter(b=>!queue.slice(0,6).includes(b));
  const diversion = sum("total") ? (100 * sum("received") / sum("total")).toFixed(1) + "%" : "—";
  const stats = [
    [t("Surplus offered","الفائض المعروض"), kg(sum("total")), t("kg","كغ")],
    [t("Donation receipts","التبرعات المستلمة"), kg(sum("donated")), t("kg","كغ")],
    [t("Meal equivalents","ما يعادل وجبات"), Math.floor(sum("donated") / 400), ""],
    [t("Received / all offered","المستلم من الإجمالي"), diversion, ""],
  ];

  const list = section === "dispatch"
    ? pending.filter(dispatch)
    : section === "approvals"
      ? pending.filter(approval)
      : rows;

  if (w.role==="recipient" && !section) return <PartnerDesk ctx={ctx}/>;
  if (w.role==="courier" && (!section || section==="dispatch")) return <MyRuns ctx={ctx} rows={queue}/>;
  if (section === "reports") {
    const matches=completed.filter(b=>(!filter || b.metrics[filter]>0) &&
      [b.site,b.id,...b.lots.map(l=>l.name),...b.legs.map(l=>l.name)].join(" ").toLowerCase().includes(search.trim().toLowerCase()) &&
      (!date || new Intl.DateTimeFormat("sv-SE",{timeZone:tz}).format(lastReceipt(b)*1000)===date));
    return <section><h2>{t("Reconciled collections","الطلبات المكتملة")} · {matches.length}</h2>{completed.length>0 && <div className="fields">
        <label>{t("Kitchen, food, recipient or ID","المطبخ أو الطعام أو المستلم أو المعرّف")}<input type="search" value={search} onChange={e=>setSearch(e.target.value)}/></label>
        <label>{t("Destination","الوجهة")}<select value={filter} onChange={e=>setFilter(e.target.value)}>
          <option value="">{t("All destinations","كل الوجهات")}</option>
          <option value="donated">{t("Donation","تبرع")}</option><option value="sold">{t("Sale","بيع")}</option>
          <option value="feed">{t("Animal feed","علف حيواني")}</option><option value="recycled">{t("Compost","تسميد")}</option>
        </select></label>
        <label>{t("Delivery date","تاريخ التسليم")}<input type="date" value={date} onChange={e=>setDate(e.target.value)}/></label>
      </div>}
      {!completed.length && <p>{t("Confirm receipt and reconcile any weight differences to unlock the impact PDF.","أكد الاستلام وسوّ فروق الوزن لتنزيل تقرير الأثر.")}</p>}
      <Ledger reports setError={ctx.setError} rows={matches} t={t} tz={tz}/></section>;
  }
  if (section === "messages") {
    return <section><h2>{t("Partner messages","رسائل الشركاء")}</h2>
      {!w.messages.length && <p className="empty">{t("No messages yet. Partner offers and delivery updates appear here.","لا توجد رسائل.")}</p>}
      {[...w.messages].reverse().map((m, i) => <article key={i}>
        <div>{w.demo && <span className="pill subtle">{t("WhatsApp · simulated","واتساب · محاكاة")}</span>} {m.batch ? <Link href={"/rescues/" + m.batch}>{w.partners.find(p=>p.id===m.partner)?.name || t("Partner","الشريك")} · {m.leg ? m.body.replace(m.leg,"") : m.body}</Link> : m.body}<small>{time(m.at, tz, t)} · {status(m.status, t)}</small></div>
        {can("notify") && ["pending","failed"].includes(m.status) && rows.some(b => b.id === m.batch && b.legs.some(l => l.id === m.leg && l.status === "offered")) &&
          <Button type="button" onClick={() => ctx.act("notify", {batch: m.batch, leg: m.leg})}>{t("Send offer","إرسال العرض")}</Button>}
      </article>)}
    </section>;
  }
  if (section && section !== "esg") {
    return <section>
      <search>
        <div className="bar filter-bar">
          <input type="search" placeholder={t("Find kitchen, food or ID","البحث بالمطبخ أو الطعام")} value={search} onChange={e => setSearch(e.target.value)}/>
          <select aria-label={t("Status","الحالة")} value={filter} onChange={e => setFilter(e.target.value)}>
            <option value="">{t("All statuses","كل الحالات")}</option>
            {[...new Set(list.map(b => b.status))].map(s => <option value={s} key={s}>{status(s, t)}</option>)}
          </select>
        </div>
      </search>
      <Queue section={section} t={t} tz={tz} rows={list.filter(b => (!filter || filter === b.status) && [b.site, b.id, ...b.lots.map(l => l.name)].join(" ").toLowerCase().includes(search.toLowerCase()))}/>
    </section>;
  }

  const roleMeta = ROLE_META[w.role] || ROLE_META.demo;
  const queueHeading = w.role === "chef" ? t("My kitchen submissions","طلبات مطبخي")
    : w.role === "supervisor" ? t("Safety approval queue","قائمة مراجعة السلامة")
    : w.role === "operations" ? t("Dispatch queue","قائمة النقل")
    : w.role === "recipient" ? t("Incoming offers & deliveries","العروض والتسليمات")
    : w.role === "courier" ? t("Assigned pickups & runs","مهام التوصيل")
    : t("Needs attention","بحاجة إلى متابعة");

  const showCapacity = ["demo","admin","operations"].includes(w.role);

  return <>
    {!section && can("answer_checks") && <Requests ctx={ctx}/>}
    <div className="role-banner" hidden={w.role==="demo"}>
      <div>
        <span className="pill accent"><ShieldCheck size={14}/> {t(roleMeta.en, roleMeta.ar)}{w.partner ? ` · ${site}` : ""}</span>
        <p>{t(...roleMeta.desc)}</p>
        {!section && queue.length>0 && ["supervisor","recipient","operations"].includes(w.role) &&
          <Link className="queue-action" href={"/rescues/"+queue[0].id}>{w.role==="supervisor"?t("Review next","راجع التالي"):w.role==="recipient"?t("Open next delivery","عرض التوصيل التالي"):t("Open next dispatch","عرض النقل التالي")} →</Link>}
        {!section && w.role==="analyst" && <Link href="/esg">{t("View verified impact","عرض الأثر المؤكد")}</Link>}
      </div>
    </div>

    {overview && <div className="stats overview-stats">
      <div><Box/><span>{t("Active rescues","الطلبات النشطة")}</span><strong>{pending.length}</strong></div>
      <div><Clock3/><span>{t("Approval queue","بانتظار المراجعة")}</span><strong>{pending.filter(approval).length}</strong></div>
      <div><Layers/><span>{t("Food rescued","الطعام المُنقذ")}</span><strong>{kg(sum("received"))} {t("kg","كغ")}</strong>
        {sum("total")>0 && <small><b>{diversion}</b> {t("of offered weight","من الوزن المعروض")}</small>}</div>
    </div>}
    {((w.role==="analyst" && rows.length>0) || section === "esg") && (
      <div className="stats">
        {section!=="esg" && w.role!=="analyst" && <div className="compact-metric">
          <span>{t("Received","المستلم")}</span>
          <strong>{kg(sum("received"))} {t("of","من")} {kg(sum("total"))} {t("kg","كغ")}</strong>
          <b>{diversion}</b>
        </div>}
        {stats.map(([title, num, unit]) => <div key={title}><span>{title}</span><strong>{num} <em>{unit}</em>{num===diversion && diversion!=="—" && <i className="ring" style={{"--portion":diversion}}/>}</strong></div>)}</div>
    )}

    {w.role==="admin" && !section && <section className="bar">
      <Link href="/settings">{t("Kitchens","المطابخ")} · {w.kitchens?.length||0}</Link>
      <Link href="/network">{t("Recipients","المستلمون")} · {w.partners.length}</Link>
      <Link href="/settings?panel=team">{t("Team access","صلاحيات الفريق")}</Link>
    </section>}
    {section==="esg" && <Impact ctx={ctx}/>}
    {section === "esg" ? (
      <section><h2>{t("Receipt breakdown","تفاصيل الاستلام")}</h2>
        {[[t("Donations","التبرعات"), sum("donated")],[t("Commercial sales","المبيعات"), sum("sold")],[t("Compost / processing","تسميد ومعالجة"), sum("recycled")],[t("Animal feed","علف حيواني"),sum("feed")],[t("Pending or unconfirmed","معلق أو غير مؤكد"), sum("total") - sum("received")]].map(([label, v]) =>
          <article key={label}>{label}<progress value={v} max={sum("total") || 1}/><b>{kg(v)} {t("kg","كغ")}</b></article>)}
        <p>{t("400 g confirmed donation = 1 meal equivalent · Recalls excluded.","٤٠٠ غرام تبرع مؤكد = وجبة واحدة · تستبعد الطلبات المسترجعة.")}</p>
      </section>
    ) : w.role==="analyst" ? (
      <section><h2>{t("Latest receipt","آخر إيصال")}</h2>
        <Ledger reports setError={ctx.setError} rows={completed.slice(0,1)} t={t} tz={tz} empty={t("Confirmed receipts will appear here.","ستظهر الإيصالات المؤكدة هنا")}/>
        <Link href="/reports">{t("All reports","كل التقارير")}</Link>
      </section>
    ) : (
      <div className={showCapacity ? "split overview-grid" : ""}>
        <section>
          <h2>{queueHeading} <em>{queue.length>6?"6 / ":""}{queue.length}</em></h2>
          {queue.length>6 && <Link href={w.role==="supervisor"?"/approvals":"/rescues"}>{t("View all","عرض الكل")}</Link>}
          {!queue.length && <div className="blank"><Check/><h3>{t("All clear","لا توجد مهام معلقة")}</h3>
            <p>{prompts[w.role] || t("No pending actions.","لا توجد مهام")}{site && <> · {site}</>}</p>
            {site && w.demo && <Button type="button" onClick={()=>{
              const select=document.getElementById("demo-site");
              select?.focus();
              select?.showPicker?.();
            }}>{t("Change demo site","تغيير الموقع التجريبي")}</Button>}
            {w.role==="operations" && <Link href="/network">{t("Check capacity","عرض السعة")}</Link>}
            {w.demo && can("submit") && !rows.length && <Link className="button" href="/intake?sample=1">{t("Try a sample","جرّب مثالاً")} <ArrowRight size={16}/></Link>}
          </div>}
          {queue.slice(0, 6).map(b => {
            const legs = b.legs.filter(l=>!["received","cancelled"].includes(l.status));
            const accepted = legs.filter(l=>l.status==="accepted");
            const bookable = w.role==="operations" && ctx.can("book") ? accepted : [];
            const reason = b.status==="correction" && b.events?.findLast(e=>e.action==="return")?.note;
            const issue = ["review","correction"].includes(b.status) && b.lots.find((_,i)=>!b.eligible[i]);
            const verb = w.role==="recipient" ? (legs.some(l=>l.status==="offered") ? t("Review offer","مراجعة العرض") : t("View delivery","عرض التسليم"))
              : w.role==="courier" ? (legs.some(l=>l.status==="booked") ? t("Open pickup","عرض الاستلام") : t("View trip","عرض الرحلة"))
              : b.status==="correction" && w.role==="chef" ? t("Fix details","تصحيح البيانات") : null;
            return <div key={b.id} className="task-row"><Link className="task" key={b.id} href={"/rescues/" + b.id}>
            <FoodThumbnail batch={b}/>
            <div><b>{issue?localName(issue.name,t)+" · "+kg(issue.grams)+t(" kg to check"," كغ للفحص"):localName(b.lots?.[0]?.name || b.site,t)} {legs.length>0 && <small>{legs.map(l=>l.name+" · "+kg(loadGrams(l))+" "+t("kg","كغ")).join(" / ")}</small>}</b>
              {reason && <small dir="auto">{reason}</small>}
              {w.role==="recipient" && legs.some(l=>l.status==="picked") && <small>{t("Check weight on arrival","تحقق من الوزن عند الوصول")}</small>}
              <small>{b.lots?.[0]?.name && b.site+" · "}{b.deadline <= w.now ? t("Window closed · ","انتهت المهلة · ") : b.deadline - w.now < 900 ? t("Due soon · ","عاجل · ") : ""}{b.remaining ? kg(b.remaining) + t(" kg unassigned · "," كغ غير مخصص · ") : kg(b.metrics.total)+t(" kg total · "," كغ إجمالي · ")}{time(b.deadline, tz, t)} · {b.id}</small></div>
            <span className="queue-action">{verb || (bookable.length ? t("View details","عرض التفاصيل") : b.status==="review"?t("Review lots","مراجعة الأصناف"):b.status==="discrepancy"?t("Reconcile","تسوية"):b.remaining?t("Review routes","مراجعة المسارات"):status(b.status,t))}<ArrowRight size={16}/></span>
          </Link>
            {bookable.map(leg=><Button key={leg.id} className="button" type="button" onClick={()=>setBooking({b,leg})}>{t("Record booking","تسجيل الحجز")} · {leg.name}</Button>)}
            </div>})}
          {booking && <PromptDialog open onClose={()=>setBooking(null)}
            title={t("Record confirmed booking","تسجيل حجز مؤكد")}
            description={booking.b.site+" → "+booking.leg.name+" · "+kg(loadGrams(booking.leg))+t(" kg"," كغ")+(w.demo?t(" · Simulation only"," · محاكاة فقط"):"")}
            label={t("Carrier confirmation reference","مرجع تأكيد الناقل")}
            defaultValue={w.demo?"SIM-"+booking.leg.id:""}
            submitLabel={t("Save booking","حفظ الحجز")}
            onSubmit={note=>ctx.act("book",{batch:booking.b.id,leg:booking.leg.id,grams:loadGrams(booking.leg),note})}/>}
        </section>

        {showCapacity && (
          <section>
            <div className="bar"><h2>{t("Recipient network","شبكة المستلمين")}</h2><Link className="queue-action" href="/network?view=map">{t("View map","عرض الخريطة")}<ArrowUpRight size={16}/></Link></div>
            <div className="capacity-map"><Locations nodes={w.partners.filter(n=>Number.isFinite(n.lat) && Number.isFinite(n.lng))} center={[w.settings?.lat??25.2425,w.settings?.lng??55.3412]}/></div>
            <details className="capacity-details"><summary>{t("Receiving capacity","سعة الاستقبال")}</summary>
            {w.partners.filter(n => n.tier === 1).map(n => <div className="capacity" key={n.id}>
              <div className="bar"><span>{n.name}</span><b>{n.state === "available" ? kg(n.free) + t(" kg · "," كغ · ") + money(n.price, cur) : status(n.state, t)}</b></div>
              <progress value={n.state === "available" ? n.free : 0} max={Math.max(1, ...w.partners.filter(x => x.tier === 1).map(x => x.free))}/>
            </div>)}
            </details>
            {!w.partners.length && <Link href="/network">{t("Set up recipients","أضف المستلمين")}</Link>}
          </section>
        )}
      </div>
    )}
    {(recent.length>0 || overview) && <section><div className="bar"><h2>{t("Recent rescues","أحدث الطلبات")}</h2><Link href="/rescues">{t("View all","عرض الكل")}</Link></div>{overview ? <RecentRescues rows={recent.slice(0,6)} t={t} tz={tz}/> : <Ledger t={t} tz={tz} rows={recent.slice(0,6)}/>}</section>}
  </>;
}

function SettingsView({ctx, health, changeKey, onResetRequest}) {
  const {w, t, act} = ctx;
  const isAdmin = ["admin","demo"].includes(w.role);
  const canKitchen = isAdmin || w.role === "operations";
  const [fieldIssue,showIssue]=useState("");
  const [panel,setPanel] = useState(()=>{
    const params=new URLSearchParams(location.search);
    const tab = params.get("tab") || params.get("panel");
    if (tab==="access" || !canKitchen) return "access";
    return isAdmin && ["team","region"].includes(tab) ? tab : "kitchens";
  });
  const [showKey, setShowKey] = useState(false);
  const [newKeyResult, setNewKeyResult] = useState(null);
  const [memberRole, setMemberRole] = useState("chef");
  const [memberPartner, setMemberPartner] = useState("");
  const [memberName, setMemberName] = useState("");
  const [copied, setCopied] = useState(false);
  const [kForm, setKForm] = useState({name:"", address:"", lat:w.settings?.lat ?? 25.2425, lng:w.settings?.lng ?? 55.3412, budget:65, minutes:45, halal_default:true, resale_default:false});
  const [sForm, setSForm] = useState(w.settings || {city:"Dubai", currency:"AED", timezone:"Asia/Dubai", lat:25.2425, lng:55.3412});

  useEffect(() => { if (w.settings) setSForm(w.settings); }, [w.settings]);

  async function addKitchen(e) {
    e.preventDefault();
    const res = await act("kitchen", {
      kitchen: {
        name: kForm.name,
        address: kForm.address,
        lat: Number(kForm.lat),
        lng: Number(kForm.lng),
        budget: Math.round(Number(kForm.budget) * 100),
        minutes: Number(kForm.minutes),
        halal_default: !!kForm.halal_default,
        resale_default: !!kForm.resale_default,
      },
    });
    if (res) setKForm({...kForm, name:"", address:""});
  }

  async function saveSettings(e) {
    e.preventDefault();
    await act("settings", {
      settings: {
        city: sForm.city,
        currency: sForm.currency.toUpperCase(),
        timezone: sForm.timezone,
        lat: Number(sForm.lat),
        lng: Number(sForm.lng),
        auto_approve_eligible: sForm.auto_approve_eligible !== false,
      },
    });
  }

  async function createMember(e) {
    e.preventDefault();
    const res = await act("member", {name: memberName, role: memberRole, partner: memberRole==="recipient" ? memberPartner : ""});
    if (res?.api_key) {
      setNewKeyResult(res);
      setMemberName("");
      setCopied(false);
    }
  }

  return <>
    {canKitchen && <div className="chip-row settings-tabs">
      {[["kitchens",t("Kitchens","المطابخ")],["access",t("Access","الدخول")],...(isAdmin?[["team",t("Team","الفريق")],["region",t("Region","المنطقة")]]:[])].map(([id,label])=>
        <Button key={id} aria-pressed={id===panel} className={"chip"+(id===panel?" active":"")} onClick={()=>{setPanel(id);history.replaceState(history.state,"","?tab="+id)}}>{label}</Button>)}
    </div>}
    <section hidden={canKitchen && panel!=="access"}>
      <h2>{t("Workspace access","الدخول")}</h2>
      <form className="inline-form" onSubmit={e => { e.preventDefault(); changeKey(e.currentTarget.elements.key.value); }}>
        <label htmlFor="op-key">{t("Workspace sign-in key","مفتاح دخول مساحة العمل")}</label>
        <div className="password-wrap">
          <input id="op-key" required name="key" type={showKey ? "text" : "password"} autoComplete="current-password" placeholder={t("Paste role access key…","ألصق مفتاح الدخول…")}/>
          <Button type="button" aria-pressed={showKey} aria-label={showKey ? "Hide key" : "Show key"} onClick={() => setShowKey(s => !s)}>
            {showKey ? <EyeOff size={16}/> : <Eye size={16}/>}
          </Button>
        </div>
        <div className="actions">
          <Button type="submit" className="button">{t("Sign in","دخول")}</Button>
          {!w.demo && <Button type="button" onClick={() => changeKey("")}>{t("Sign out","خروج")}</Button>}
        </div>
      </form>
      <details><summary>{t("Diagnostics","التشخيص")}</summary>
      <h3>{t("Application version","إصدار التطبيق")}</h3>
      <p dir="ltr">Web · <code>{process.env.NEXT_PUBLIC_RELEASE_SHA || "local"}</code>　 API · <code>{health?.release || "—"}</code></p>
      <h3>{t("Service configuration","إعدادات الخدمة")}</h3>
      <p>{health ? `${health.database} · ${health.extraction ? t("AI Vision configured","الذكاء الاصطناعي مهيأ") : t("Manual intake","إدخال يدوي")} · ${health.messaging}` : t("Status unknown","الحالة غير معروفة")}</p>
    </details>
      {w.demo && w.role==="admin" && sessionStorage.operator && <Button type="button" className="danger" onClick={onResetRequest}>{t("Reset demo","إعادة ضبط التجربة")}</Button>}
    </section>

    {canKitchen && (
      <section className="kitchen-editor" hidden={panel!=="kitchens"}>
        <h2><ChefHat size={18} style={{verticalAlign:"-3px", marginInlineEnd:6}}/>{t("Saved kitchens","المطابخ المحفوظة")}</h2>{w.demo && <small>{t("Fictional hotel kitchens for practice only.","مطابخ فنادق افتراضية للتدريب فقط.")}</small>}
        <p>{t("Defaults auto-fill location and transport limit at intake.","تُعبّأ المواقع والميزانية تلقائياً عند الإدخال.")}</p>
        <form onSubmit={addKitchen} className="subform" onInvalid={e=>showIssue(e.target.validationMessage)} onInput={()=>showIssue("")}>
          {fieldIssue && <p role="alert">{fieldIssue}</p>}
          <h3>{t("Add saved kitchen","إضافة مطبخ")}</h3>
          <div className="fields">
            <label>{t("Kitchen name","اسم المطبخ")}<input required pattern=".*\S.*" maxLength={120} value={kForm.name} onChange={e => setKForm({...kForm, name: e.target.value})} placeholder="Main Banquet Kitchen"/></label>
            <label>{t("Address / Wing","العنوان")}<input value={kForm.address} onChange={e => setKForm({...kForm, address: e.target.value})} placeholder="Level 2, East Wing"/></label>
            <label>{t("Default window (min)","المهلة الافتراضية")}<input type="number" required min={5} max={1440} value={kForm.minutes} onChange={e => setKForm({...kForm, minutes: e.target.value})}/></label>
            <label>{t(`Default budget (${w.settings?.currency || "AED"})`,"الميزانية الافتراضية")}<input type="number" required min={0} step="0.01" value={kForm.budget} onChange={e => setKForm({...kForm, budget: e.target.value})}/></label>
            <label>{t("Latitude","خط العرض")}<input type="number" required step="any" value={kForm.lat} onChange={e => setKForm({...kForm, lat: e.target.value})}/></label>
            <label>{t("Longitude","خط الطول")}<input type="number" required step="any" value={kForm.lng} onChange={e => setKForm({...kForm, lng: e.target.value})}/></label>
          </div>
          <div className="actions">
            <label className="tick"><input type="checkbox" checked={kForm.halal_default} onChange={e => setKForm({...kForm, halal_default: e.target.checked})}/>{t("Halal by default","حلال افتراضياً")}</label>
            <label className="tick"><input type="checkbox" checked={kForm.resale_default} onChange={e => setKForm({...kForm, resale_default: e.target.checked})}/>{t("Allow resale by default","السماح بالبيع افتراضياً")}</label>
          </div>
          <Button type="submit" className="button">{t("Save kitchen","حفظ المطبخ")}</Button>
        </form>
        {(w.kitchens || []).map(k => (
          <article key={k.id}>
            <div><b>{k.name}</b><small>{k.address || `${k.lat}, ${k.lng}`} · {k.minutes} {t("min","دقيقة")} · {money(k.budget, w.settings?.currency)}{k.halal_default ? t(" · Halal"," · حلال") : ""}{k.resale_default ? t(" · Resale"," · إعادة بيع") : ""}</small></div>
            <Button type="button" aria-label={"Delete " + k.name} onClick={() => act("kitchen", {id: k.id, delete: true})}><Trash2 size={15}/></Button>
          </article>
        ))}
      </section>
    )}

    {isAdmin && (
      <section hidden={panel!=="region"}>
        <h2><Globe size={18} style={{verticalAlign:"-3px", marginInlineEnd:6}}/>{t("Region, currency & timezone","المنطقة والعملة والتوقيت")}</h2>
        <form onSubmit={saveSettings}>
          <div className="fields">
            <label>{t("City / Hub label","المدينة / المركز")}<input required value={sForm.city} onChange={e => setSForm({...sForm, city: e.target.value})}/></label>
            <label>{t("Currency code","رمز العملة")}<select value={sForm.currency} onChange={e => setSForm({...sForm, currency: e.target.value})}>{["USD","EUR","GBP","AED","SAR","SGD","AUD","CAD","INR"].map(c => <option key={c} value={c}>{c}</option>)}</select></label>
            <label>{t("Timezone","المنطقة الزمنية")}<select value={sForm.timezone} onChange={e => setSForm({...sForm, timezone: e.target.value})}>{["UTC","Asia/Dubai","Europe/London","America/New_York","America/Los_Angeles","Europe/Berlin","Asia/Singapore","Asia/Riyadh"].map(z => <option key={z} value={z}>{z}</option>)}</select></label>
          </div>
          <label className="tick"><input type="checkbox" checked={sForm.auto_approve_eligible !== false} onChange={e => setSForm({...sForm, auto_approve_eligible: e.target.checked})}/>{t("Allow Food Safety Agent auto-release for eligible batches (≤100 kg)","السماح بالإفراج التلقائي عبر وكيل السلامة للدفعات المؤهلة (≤١٠٠ كغ)")}</label>
          <Button type="submit" className="button">{t("Save region settings","حفظ الإعدادات")}</Button>
        </form>
      </section>
    )}

    {isAdmin && (
      <section hidden={panel!=="team"}>
        <h2><KeyRound size={18} style={{verticalAlign:"-3px", marginInlineEnd:6}}/>{t("Team & role access keys","مفاتيح صلاحيات الفريق")}</h2>
        <p>{t("Create role-scoped access keys for team members.","أنشئ مفاتيح مخصصة لكل دور.")}</p>
        {newKeyResult && (
          <div className="key-reveal" role="status">
            <b>{t("New access key for","مفتاح جديد لـ")} {newKeyResult.member.name} ({newKeyResult.member.role})</b>
            <small>{t("Copy now — shown once.","انسخه الآن — يظهر مرة واحدة فقط.")}</small>
            <div className="bar">
              <code>{newKeyResult.api_key}</code>
              <Button type="button" className="button" onClick={() => { navigator.clipboard?.writeText(newKeyResult.api_key); setCopied(true); }}>
                <Copy size={14}/>{copied ? t("Copied","تم النسخ") : t("Copy key","نسخ")}
              </Button>
            </div>
          </div>
        )}
        <form onSubmit={createMember} className="subform">
          <div className="fields">
            <label>{t("Member name","الاسم")}<input required value={memberName} onChange={e => setMemberName(e.target.value)} placeholder="Chef Tariq"/></label>
            <label>{t("Role","الدور")}<select value={memberRole} onChange={e => setMemberRole(e.target.value)}>
              {["chef","supervisor","operations","recipient","courier","analyst","admin"].map(r => <option key={r} value={r}>{t(ROLE_META[r].en, ROLE_META[r].ar)}</option>)}
            </select></label>
            {memberRole==="courier" && <small>{t("Assign individual bookings from dispatch after creating this driver key.","عيّن الحجوزات للسائق بعد إنشاء مفتاحه.")}</small>}
            {memberRole==="recipient" && (
              <label>{t("Assigned partner","الشريك المخصص")}<select required value={memberPartner} onChange={e => setMemberPartner(e.target.value)}>
                <option value="">{t("Choose partner…","اختر شريكاً…")}</option>
                {w.partners.map(p => <option key={p.id} value={p.id}>{localName(p.name,t)}</option>)}
              </select></label>
            )}
          </div>
          <Button type="submit" className="button">{t("Generate role key","إنشاء مفتاح دور")}</Button>
        </form>
        {(w.members || []).length > 0 && (
          <div className="subform">
            <h3>{t("Issued keys","المفاتيح الصادرة")}</h3>
            {w.members.map(m => (
              <article key={m.id}>
                <div><b>{m.name}</b><small>{m.role}{m.partner ? " · "+(m.role==="courier"?t("Driver","سائق"):w.partners.find(p=>p.id===m.partner)?.name||"—") : ""} · <code>{m.prefix}</code></small></div>
                {m.active ? <Button type="button" onClick={() => act("member", {revoke: m.id})}>{t("Revoke","إلغاء")}</Button> : <span className="badge cancelled">{t("Revoked","ملغى")}</span>}
              </article>
            ))}
          </div>
        )}
      </section>
    )}
  </>;
}

export default function Workspace() {
  const path = usePathname(), router = useRouter();
  const [, section, id] = path.split("/");
  const [w, setW] = useState(null), [error, setError] = useState(""), [busy, setBusy] = useState(false);
  const [open, setOpen] = useState(false), [ar, setAr] = useState(false), [dark, setDark] = useState(false), [health, setHealth] = useState(null);
  const [demoRole, setDemoRole] = useState("demo"), [demoPartner, setDemoPartner] = useState("shelter-a");
  const [confirmReset, setConfirmReset] = useState(false);
  const [dupPrompt, setDupPrompt] = useState(null);
  const lock = useRef(false), retry = useRef({});
  const t = (en, arabic) => ar ? arabic : en;

  const generation=useRef(0);
  async function load() {
    const ticket=++generation.current;
    try {
      const params=new URLSearchParams(location.search);
      if(!section && (params.get("tour")==="1" || (!sessionStorage.dashboard && !sessionStorage.operator &&
        !sessionStorage.practice && !params.has("dashboard") && !params.has("blank")))){
        location.replace("/live"+location.search);return
      }
      sessionStorage.dashboard="1";
      let next=await api("workspace");
      if(ticket!==generation.current)return;
      const step=sessionStorage.exerciseStart;
      if(section==="rescues" && !id && sessionStorage.practice && next.demo && next.role==="demo" && step){
        const batch=next.exercise || await post("actions",{action:"walkthrough",interactive:true,step,version:0,request:sessionStorage.practice});
        delete sessionStorage.exerciseStart;
        router.replace("/rescues/"+batch.id);return
      }
      if((!section || (!id && ["reports","rescues"].includes(section))) && next.demo && next.role==="demo" && !next.batches.length && !next.version &&
        !sessionStorage.practice && !sessionStorage.practiceChoice && !params.has("blank")){
        sessionStorage.practiceChoice="automatic";
        const sample=crypto.randomUUID();
        const headers={"X-Demo":sample,"Content-Type":"application/json"};
        await api("actions",{method:"POST",headers,body:JSON.stringify({action:"walkthrough",step:"practice",version:0,request:crypto.randomUUID()})});
        next=await api("workspace",{headers});
        sessionStorage.practice=sample;
        const site=next.batches.flatMap(b=>b.legs).find(l=>l.status==="offered")?.partner;
        if(site){sessionStorage.demoPartner=site;setDemoPartner(site)}
      }
      if(ticket===generation.current){setW(next);setError("")}
    } catch (e) { setError(e.message); }
    api("health").then(setHealth).catch(() => setHealth(null));
  }

  useEffect(() => {
    const lang=new URLSearchParams(location.search).get("lang")||sessionStorage.exerciseLang;
    if(lang==="en"||lang==="ar")localStorage.lang=lang;
    delete sessionStorage.exerciseLang;
    setAr(localStorage.lang === "ar");
    setDark(localStorage.theme === "dark");
    setDemoRole(sessionStorage.getItem("demoRole") || "demo");
    setDemoPartner(sessionStorage.getItem("demoPartner") || "shelter-a");
  }, []);
  useEffect(() => { setOpen(false); load(); window.scrollTo(0,0); }, [path]);
  useEffect(() => {
    if (section === "intake" || section === "settings") return;
    const timer = setInterval(async () => {
      if (lock.current || document.hidden) return;
      try {
        const ticket=generation.current;
        const next = await api("workspace");
        if (ticket===generation.current && !lock.current) setW(old => old && next.version >= old.version ? next : old);
      } catch { setError(t("Connection interrupted. Refresh to check current status.","انقطع الاتصال. قم بالتحديث.")); }
    }, 30000);
    return () => clearInterval(timer);
  }, [section, ar]);
  useEffect(() => {
    document.documentElement.lang = ar ? "ar" : "en";
    document.documentElement.dir = ar ? "rtl" : "ltr";
    document.documentElement.classList.toggle("dark", dark);
  }, [ar, dark]);

  async function act(action, fields = {}, _retried = false) {
    if (lock.current) return;
    lock.current = true; setBusy(true); setError("");
    const currentVersion = fields._version ?? w.version;
    const { _version, ...cleanFields } = fields;
    const data = {version: currentVersion, batch: id, action, ...cleanFields};
    const fingerprint = JSON.stringify(data);
    retry.current[fingerprint] ||= crypto.randomUUID();
    try {
      const result = await post("actions", {...data, request: retry.current[fingerprint]});
      await load();
      if (["submit","correct"].includes(action)) router.push("/rescues/" + result.id);
      return result;
    } catch (e) {
      if (e.message.startsWith("Updates available") && ["split_review","capacity","accept","assign_driver","request_checks","answer_checks","review","replan","hold_balance"].includes(action)) {
        await load();
        setError(t("The rescue changed. Check the latest details before confirming.","تم تعديل الطلب. راجع التفاصيل قبل التأكيد."));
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

  function switchDemoRole(nextRole, nextPartner) {
    setW(null);
    setDemoRole(nextRole);
    sessionStorage.setItem("demoRole", nextRole);
    if (nextPartner !== undefined) {
      setDemoPartner(nextPartner);
      sessionStorage.setItem("demoPartner", nextPartner);
    }
    load();
    if (section === "intake") {
      if (!["demo","admin","chef"].includes(nextRole)) router.push("/");
    } else if (section && section !== "rescues" && section !== "settings") {
      const allowed = NAV_ITEMS.find(n => n.url === section)?.roles.includes(nextRole);
      if (!allowed) router.push("/");
    }
  }

  const can = a => ["demo","admin"].includes(w?.role) || w?.permissions?.includes(a);
  const ctx = {w, t, ar, can, busy, ai: health?.extraction, section, id, act, router, setError, load};
  const visibleNav = NAV_ITEMS.filter(item => w && item.roles.includes(w.role));
  const navMatch = NAV_ITEMS.find(n => n.url === (section || ""));
  const blocked=w && navMatch && (section==="intake"?!can("submit"):!navMatch.roles.includes(w.role));
  const currentBatch = id && w?.batches?.find(b=>b.id===id);
  const title = blocked ? t("Access restricted","الوصول مقيد") : !section ? t("Rescue overview","نظرة عامة على الإنقاذ") : section === "handoff" ? t("Handoff","التسليم") : id || (navMatch ? t(navMatch.en, navMatch.ar) : t("New rescue","طلب جديد"));
  const tz = w?.settings?.timezone || "Asia/Dubai";
  const cityLabel = w?.settings?.city || "Global Hub";

  function changeKey(key) {
    Object.keys(sessionStorage).filter(k => k.startsWith("draft")).forEach(k => sessionStorage.removeItem(k));
    if (key) sessionStorage.setItem("operator", key);
    else sessionStorage.removeItem("operator");
    location.assign("/");
  }

  const questions = can("answer_checks") ? w?.batches.filter(b=>b.status==="correction" && b.kitchen_request).length : 0;
  const reviewCount = w?.batches.filter(approval).length || 0;
  const dispatchCount = w?.batches.filter(b=>w.role==="courier"?b.legs.some(l=>["booked","picked"].includes(l.status)):dispatch(b)).length || 0;

  return <div className="workspace">
    <a className="skip-link" href="#workspace-content">{t("Skip to content","تخطي إلى المحتوى")}</a>
    <aside className={open ? "open" : ""}>
      <div className="brand"><Leaf/>CircaPlate<Button type="button" className="mobile" aria-label={t("Close","إغلاق")} onClick={() => setOpen(false)}><X/></Button></div>
      <nav aria-label={t("Primary","التنقل الرئيسي")}>
        {visibleNav.map(item => {
          const Icon = item.icon;
          const badge = item.url === "approvals" ? reviewCount : item.url === "dispatch" ? dispatchCount : 0;
          return <Link key={item.url} onPointerEnter={()=>{if(item.url==="network")import("leaflet")}} href={"/" + item.url} className={item.url === (section || "") ? "current" : ""}>
            <Icon size={18}/>{t(item.en, item.ar)}
            {badge > 0 && <span className="nav-count">{badge}</span>}
          </Link>;
        })}
      </nav>
      <footer>
        <MapPin size={16}/> {w && cityLabel+" · "+(w.settings?.currency || "AED")}
        <small>{w?.actor || w?.role}</small>
      </footer>
    </aside>
    <main>
      <header>
        <Button type="button" className="mobile" aria-label={t("Menu","القائمة")} onClick={() => setOpen(!open)}><Menu/></Button>
        <span className="mode">{w?.demo ? t("Demo","تجريبي") : w ? t("Live Ops","عمليات حية") : "…"}</span>
        {w?.demo && (
          <div className="role-switcher">
            <label htmlFor="demo-role-select" className="visually-hidden">{t("Active role","الدور النشط")}</label>
            <select id="demo-role-select" value={demoRole} onChange={e => switchDemoRole(e.target.value)}>
              {Object.entries(ROLE_META).map(([k, v]) => <option key={k} value={k}>{t(v.en, v.ar)}</option>)}
            </select>
            {["recipient","courier"].includes(demoRole) && (w.demo_partners?.length > 0) && (
              <select id="demo-site" aria-label={t("Partner","الشريك")} value={demoPartner} onChange={e => switchDemoRole(demoRole, e.target.value)}>
                {w.demo_partners.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
            )}
          </div>
        )}
        <span className="spacer"/>
        {w?.demo && !section && <Link className="operator-access" href="/settings?tab=access">{t("Sign in","دخول")}</Link>}
        {!!questions && <Link className="mode" role="status" href="/#questions">{t("Requests","طلبات")} · {questions}</Link>}
        <Button type="button" onClick={load} title={t("Refresh","تحديث")} aria-label={t("Refresh","تحديث")}><RefreshCw size={17}/></Button>
        <Button type="button" onClick={() => { setDark(!dark); localStorage.theme = dark ? "light" : "dark"; }} title={t("Theme","المظهر")} aria-label={t("Toggle theme","تغيير المظهر")}>{dark ? <Sun size={18}/> : <Moon size={18}/>}</Button>
        <Button type="button" onClick={() => { setAr(!ar); localStorage.lang = ar ? "en" : "ar"; }}><Globe size={16}/>{ar ? "EN" : "عربي"}</Button>
      </header>
      <div className="content" id="workspace-content" tabIndex={-1}>
        {id && section==="rescues" && <Link href="/rescues">{t("← Rescues","الطلبات →")}</Link>}
        <div className="bar heading">
          <div>
            {currentBatch ? <div className="food-title"><FoodThumbnail batch={currentBatch}/><div>
              <h1>{currentBatch.lots[0]?.name || title}{currentBatch.lots.length>1 ? " +"+(currentBatch.lots.length-1):""}</h1>
              <small>{currentBatch.site} · {title}</small></div></div> : <h1>{title}</h1>}
            {w && !currentBatch && <small>{w && time(w.now, tz, t)} · {w?.settings?.timezone || "UTC"}</small>}
          </div>
          {w && can("submit") && !id && ["","rescues"].includes(section||"") && <Link className={w.demo && !section?"secondary-entry":"button"} href="/intake"><Plus size={17}/>{t("New rescue","طلب جديد")}</Link>}
        </div>
        {error && <div className="alert" role="alert">{error} <Button type="button" onClick={load}>{t("Refresh","تحديث")}</Button>{!w && <Button type="button" onClick={() => changeKey("")}>Demo</Button>}</div>}
        {blocked ? <section role="alert"><h2>{t("Unavailable for this role","غير متاح لهذا الدور")}</h2><Link href="/">{t("Return to overview","العودة للرئيسية")}</Link></section> : w ? <fieldset disabled={busy}>
          {w.demo && (!section || section==="reports") && <DemoTools ctx={ctx}/>}
          {w.demo && w.role==="demo" && currentBatch?.status==="awaiting_recipient" &&
            sessionStorage.practice && sessionStorage.practice===sessionStorage.customRescue &&
            currentBatch.legs.length>0 && currentBatch.legs.every(l=>l.status==="offered") && !currentBatch.lots.some(l=>l.left>0) &&
            <section className="ops"><h2>{t("Review the proposed routes","راجع المسارات المقترحة")}</h2>
            {currentBatch.legs.map(l=><p key={l.id}>{l.name} · {kg(Object.values(l.split).reduce((n,g)=>n+g,0))} {t("kg","كغ")}</p>)}
            <p>{t("Practice only. Simulate partner acceptance, booking, pickup and delivery for these offers. No messages are sent.","للتدريب فقط. محاكاة القبول والحجز والجمع والتسليم بلا رسائل.")}</p>
            <Button onClick={()=>act("walkthrough",{step:"deliver_reviewed"})}>{t("Simulate delivery","محاكاة التسليم")}</Button></section>}
          {section === "settings" ? <SettingsView key={w.role} ctx={ctx} health={health} changeKey={changeKey} onResetRequest={() => setConfirmReset(true)}/>
            : section === "network" ? <Network ctx={ctx}/>
            : section === "intake" ? <Intake ctx={ctx}/>
            : id && w.exercise?.id===id ? <Exercise ctx={ctx}/> : id ? <Case key={[id,w.role,currentBatch?.status,currentBatch?.lots?.length,currentBatch?.answered_checks?.length].join()} ctx={ctx}/>
            : <Dashboard key={w.role+section} ctx={ctx}/>}
        </fieldset> : !error && <p>{t("Opening workspace…","جار التحميل…")}</p>}
      </div>
      {w && section!=="intake" && !(currentBatch?.status==="correction" && can("correct")) && <div className="dock">
        {visibleNav.filter(n=>({
          supervisor:["","approvals","rescues","reports"], operations:["","dispatch","network","rescues"],
          analyst:["","esg","reports","rescues"], recipient:["","rescues","messages"], admin:["","approvals","dispatch","settings"],
          chef:["","intake","rescues"]
        }[w.role] || ["","rescues","dispatch","reports"]).includes(n.url)).map(n=>
          <Link key={n.url} href={"/"+n.url} aria-current={n.url===(section||"")?"page":undefined}><n.icon size={19}/>{t(n.en,n.ar)}{n.url==="approvals" && reviewCount>0 ? " "+reviewCount : ""}</Link>)}
      </div>}
    </main>
    <ConfirmDialog
      open={confirmReset}
      onClose={() => setConfirmReset(false)}
      onConfirm={() => act("reset")}
      title={t("Reset demo workspace?","إعادة ضبط المساحة التجريبية؟")}
      message={t("This clears all simulated rescues and restores the default partners and saved kitchens.","سيتم مسح جميع الطلبات التجريبية واستعادة الإعدادات الافتراضية.")}
      confirmLabel={t("Reset demo","إعادة ضبط")}
      cancelLabel={t("Cancel","إلغاء")}
      danger
    />
    <ConfirmDialog
      open={!!dupPrompt}
      onClose={() => setDupPrompt(null)}
      onConfirm={() => dupPrompt && act("submit", {...dupPrompt.fields, distinct: true})}
      title={t("Possible duplicate batch","احتمال تكرار الطلب")}
      message={(dupPrompt?.message || "") + " — " + t("Submit as a separate batch anyway?","هل تريد إرساله كطلب مستقل؟")}
      confirmLabel={t("Submit separate batch","إرسال كطلب مستقل")}
      cancelLabel={t("Cancel","إلغاء")}
    />
  </div>;
}
