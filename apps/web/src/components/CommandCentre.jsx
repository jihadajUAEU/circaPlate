import {explanation} from "./Matching";
import Link from "next/link";
import {localName} from "./localName";
import {time,terminal,status} from "./workspaceApi";

function localDetail(detail, t) {
  if (!detail) return "";
  const exact = {
    advisory: ["Safety advice", "استشارة سلامة"],
    "Awaiting supervisor decision.": ["Awaiting supervisor decision.", "بانتظار قرار المشرف."],
    "Separate destination review required.": ["Separate destination review required.", "مطلوب مراجعة وجهة منفصلة."],
    "0 kg unplaced": ["0 kg unplaced", "0 كغ غير موزع"],
  };
  if (exact[detail]) return t(...exact[detail]);
  return detail.replaceAll("_", " ");
}

export function CommandCentre({ctx}){
  const {w,t,switchRole}=ctx;
  const rows=w.batches,active=rows.filter(b=>!terminal.includes(b.status));
  const zone=w.settings.timezone||"Asia/Dubai";
  const day=x=>new Date(1000*x).toLocaleDateString("en-CA",{timeZone:zone});
  const stats=[
    [t("Active rescues","العمليات النشطة"),active.length],
    [t("Safety review","مراجعة السلامة"),active.filter(b=>b.status==="review").length],
    [t("In transit","قيد النقل"),active.filter(b=>b.legs.some(l=>l.status==="picked")).length],
    [t("Completed today","المكتمل اليوم"),rows.filter(b=>b.status==="completed"&&day(Math.max(0,...b.legs.map(l=>l.delivered||0)))===day(w.now)).length]
  ];
  const agents={safety:t("Food Safety Agent","وكيل السلامة"),allocation:t("Matching Agent","وكيل المطابقة"),replan:t("Routing Agent","وكيل التوجيه"),negotiation:t("Negotiation Agent","وكيل التفاوض"),haccp:t("Safety Advisor","مستشار السلامة")};
  const events=rows.flatMap(b=>(b.activity||[]).filter(e=>agents[e.node]).map(e=>({...e,b}))).sort((a,b)=>b.at-a.at).slice(0,4);
  return <>
    <div className="page-head">
      <h1>{t("Rescue Command Centre","مركز إدارة الإنقاذ")}</h1>
      <div className="actions">
        <button type="button" onClick={()=>switchRole("chef")}>{t("Switch to Kitchen","انتقل للمطبخ")} {t("→","←")}</button>
        <Link href="/play">{t("Play AI Rescue","جرّب لعبة الإنقاذ")}</Link>
      </div>
    </div>
    <div className="stats role-stats">{stats.map(([name,value])=><div key={name}><span>{name}</span><strong>{value}</strong></div>)}</div>
    <div className="command-panels">
      <section>
        <h2>{t("AI agent activity","نشاط الوكلاء")}</h2>
        {!events.length&&<p>{t("Agent decisions will appear after a kitchen submits surplus.","تظهر قرارات الوكلاء بعد تسجيل فائض المطبخ.")}</p>}
        {events.map(({b,node,at,detail},i)=><Link className="role-event" key={i} href={"/rescues/"+b.id}>
          <strong>{agents[node]}</strong> · {localName(b.site,t)}
          <small dir="auto">{time(at,zone,t)} · {localDetail(detail,t)}</small>
        </Link>)}
      </section>
      <section>
        <h2>{t("Recent actions","أحدث الإجراءات")}</h2>
        {!(w.role_history||[]).length&&<p>{t("No role actions recorded yet.","لم تُسجل إجراءات بعد.")}</p>}
        {[...(w.role_history||[])].reverse().slice(0,4).map(e=><div className="role-event" key={e.version}>
          <strong>{ctx.roleName(e.role)}</strong> · {status(e.action,t)}
          <small>{time(e.at,zone,t)} · {localName(e.target,t)}</small>
        </div>)}
      </section>
    </div>
    <h2>{t("Rescue queue","قائمة الإنقاذ")}</h2>
  </>;
}

export function Relay({b,ctx}){
  const {t,w,switchRole,roleName}=ctx;
  if(!w.shared||!b)return null;
  let handoffs=b.next_roles||[];
  if(w.role==="recipient"||w.role==="courier"){
    handoffs=b.status==="paused"?[["supervisor"]]:b.legs.flatMap(l=>
      l.status==="picked"&&w.role==="courier"?[["recipient",l.partner]]:
      l.status==="accepted"?[["operations"]]:[]);
  }
  if(b.status==="completed")handoffs=[["analyst"]];
  const next=handoffs.filter(([r])=>r!==w.role);
  if(!next.length)return null;
  return <div className="handover">
    <strong>{t("Next step","الخطوة التالية")} · {b.rematch?t("Kitchen confirmation","تأكيد المطبخ"):b.matching?.length===1?explanation(b.matching[0].reason,t):status(b.status,t)}</strong>
    <div className="actions">{next.map(([r,target],i)=>{
      const scope=target||(r==="chef"?b.kitchen_id:null);
      const label=[...w.demo_partners||[],...w.drivers||[],...w.site_choices||[]].find(n=>n.id===scope)?.name;
      return <button type="button" key={i} onClick={()=>switchRole(r,scope||undefined,r==="analyst"?"/esg":"/rescues/"+b.id)}>
        {t("Switch to ","انتقل إلى ")}{roleName(r)}{label?" · "+localName(label,t):""} {t("→","←")}
      </button>
    })}</div>
  </div>
}
