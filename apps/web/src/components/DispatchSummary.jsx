import {Sheet} from "./ui/sheet";
import {useState} from "react";
import {Button} from "./ui/button";
import Link from "next/link";
import {kg, money, status} from "./workspaceApi";
import {WeightBar, reasonOptions} from "./Outcomes";

export const openLegs = b => b.legs.filter(l => !["received","cancelled"].includes(l.status));

export function DispatchSummary({b, ctx, prompt}) {
  const {w, can, t, act} = ctx;
  const [showOptions,setShowOptions] = useState(false);
  const cur = w.settings.currency;
  const amount = leg => Object.values(leg.split).reduce((n, v) => n + v, 0);
  const unit = t("kg","كغ");
  const excluded = b.lots.reduce((n, l) => n + (l.decision === "reject" ? l.grams : 0), 0);
  const assigned = b.legs.filter(l => l.status !== "cancelled");
  const cancelled = b.legs.filter(l => l.status === "cancelled").at(-1);
  const canClose = ["partial","unplaced"].includes(b.status) && !openLegs(b).length;
  const ready = canClose && can("close_balance");
  const canPlan = can("replan") && b.status !== "paused" && w.now < b.deadline;
  return <div className="dispatch-summary">
    <div className="attention">
      <strong className="quantity">{kg(b.remaining)} {unit} {t("unassigned","غير مخصص")}</strong>
      {cancelled && <div>{t("Last cancelled route","آخر مسار ملغى")} · {cancelled.name} · {kg(amount(cancelled))} {unit}</div>}
      <div>{t("Transport budget left","ميزانية النقل المتبقية")} · <b>{money(b.budget - b.metrics.cost, cur)}</b></div>
      {canPlan && <Sheet title={t("Route options","خيارات المسار")} closeLabel={t("Close","إغلاق")}
        open={showOptions} onOpenChange={setShowOptions}
        trigger={<Button type="button">{t("Review options","مراجعة الخيارات")}</Button>}>
        <p>{kg(b.remaining)} {unit} {t("unassigned","غير مخصص")}</p>
        <h3>{t("Transport budget","ميزانية النقل")}</h3>
        <progress value={b.metrics.cost} max={b.budget || 1}/>
        <div className="bar"><span>{money(b.metrics.cost,cur)} / {money(b.budget,cur)}</span>
          <b>{t("Remaining","المتبقي")} · {money(b.budget-b.metrics.cost,cur)}</b></div>
        <h3>{t("Receiving capacity","سعة الاستقبال")}</h3>
        {w.partners.filter(n=>n.tier===1).map(n=><div className="bar outcome-line" key={n.id}>
          {n.name}<b>{n.state==="available" ? kg(n.free)+" "+unit : status(n.state,t)}</b>
        </div>)}
        <p>{t("Check capacity and delivery times before changing the budget. Replanning keeps existing commitments.","تحقق من السعة والمواعيد قبل تعديل الميزانية. تبقى الحجوزات الحالية عند إعادة التخطيط.")}</p>
        {b.reasons.map(([name, reason]) => <div className="bar outcome-line" key={name}><span>{name}</span>{status(reason,t)}</div>)}
        <div className="actions plan-actions">
          <Button className="button" type="button" onClick={() => {setShowOptions(false); prompt({
            title: t("Replan with updated budget","إعادة التخطيط بميزانية محدثة"),
            label: t(`Transport limit (${cur})`,`حد النقل (${cur})`), type:"number", step:"0.01",
            min:String(b.metrics.cost / 100), defaultValue:String(b.budget / 100),
            submitLabel:t("Replan routes","إعادة تخطيط المسارات"),
            onSubmit:v => act("replan", {budget: Math.round(Number(v)*100)}),
          });}}>{t("Replan","إعادة التخطيط")}</Button>
          <Link href="/network">{t("Manage recipients","إدارة المستلمين")}</Link>
        </div>
      </Sheet>}
      {ready ? <Button type="button" onClick={() => prompt({
        title: t("Document unplaced balance","توثيق الرصيد المتبقي"),
        description: t(`${kg(b.remaining)} kg will remain outside confirmed receipts. This closes the rescue.`,
          `سيبقى ${kg(b.remaining)} كغ خارج الاستلام المؤكد وسيغلق الطلب.`),
        reasons: reasonOptions(t,true), reasonLabel:t("Outcome","المصير"),
        label:t("Disposal or retention record","سجل التخلص أو الاحتفاظ"),
        onSubmit:(note, reason) => act("close_balance", {note, reason}),
      })}>{t("Document unplaced balance","توثيق الرصيد المتبقي")}</Button> :
      <small>{canClose ? t("A supervisor can document the remaining balance.","يمكن للمشرف توثيق الرصيد المتبقي.") :
        t("Finish open routes before recording retention or disposal.","أكمل المسارات المفتوحة قبل تسجيل الاحتفاظ أو التخلص.")}</small>}
    </div>
    <div className="allocation">
      <h3>{t("Allocation","التخصيص")} · {kg(b.metrics.total)} {unit}</h3>
      <WeightBar values={[...assigned.map(amount), b.remaining, excluded]}
        colors={[...assigned.map(l=>l.status==="offered"?"#437da8":"var(--accent)"),"#dc9b43","#a6b4b0"]}/>
      {assigned.map(l => <div className="bar outcome-line" key={l.id}>
        <span>{l.name} · {status(l.status,t)}</span>
        <b>{l.delivered && l.received !== amount(l) ? kg(l.received) + " / " : ""}{kg(amount(l))} {unit}</b>
      </div>)}
      <div className="bar outcome-line"><span>{t("Still to place","بانتظار التخصيص")}</span><b>{kg(b.remaining)} {unit}</b></div>
      {excluded > 0 && <div className="bar outcome-line"><span>{t("Excluded at review","مستبعد أثناء المراجعة")}</span><b>{kg(excluded)} {unit}</b></div>}
    </div>
  </div>;
}
