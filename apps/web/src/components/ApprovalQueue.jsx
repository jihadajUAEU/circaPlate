import Link from "next/link";
import {ArrowRight} from "lucide-react";
import {FoodThumbnail} from "./FoodThumbnail";
import {Badge,kg,time} from "./workspaceApi";

export function ApprovalQueue({rows,t,tz}) {
  if(!rows.length) return <p className="empty">{t("No matching approvals","لا توجد طلبات مراجعة مطابقة")}</p>;
  return <table className="approval-table">
    <thead><tr>
      <th>{t("Food & kitchen","الصنف والمطبخ")}</th>
      <th>{t("Due","الموعد")}</th>
      <th>{t("Safety checks","فحوص السلامة")}</th>
      <th>{t("Status","الحالة")}</th>
      <th>{t("Action","الإجراء")}</th>
    </tr></thead>
    <tbody>{rows.map(b=>{
      const href="/rescues/"+b.id;
      const blocked=b.lots.filter((_,i)=>b.eligible?.[i]===false);
      const action=b.status==="review"?t("Review lots","مراجعة الأصناف"):
        b.status==="discrepancy"?t("Reconcile","تسوية"):t("View rescue","عرض الطلب");
      return <tr key={b.id}>
        <td><Link className="food-title" href={href}><FoodThumbnail batch={b}/>
          <span>{[...blocked,...b.lots.filter(l=>!blocked.includes(l))].map(l=>l.name).join(t(", ","، "))}<small>{b.site} · {b.id}</small></span>
        </Link></td>
        <td>{time(b.deadline,tz,t)}<small>{kg(b.metrics.total)} {t("kg","كغ")}</small></td>
        <td>{blocked.length ? <span className="pill warn">{blocked.length} {t("blocked","محظور")}</span> :
          b.eligible?.length===b.lots.length ? t("Eligible","مؤهل") : "—"}
          <small>{blocked.map(l=>l.name).join(t(", ","، "))}</small></td>
        <td><Badge s={b.status} t={t}/></td>
        <td><Link href={href} className="queue-action">{action}<ArrowRight size={16}/></Link></td>
      </tr>;
    })}</tbody>
  </table>;
}
