import {DemoFood, FoodThumbnail} from "./FoodThumbnail";
import {Button} from "./ui/button";
import Link from "next/link";
import {Download, ChevronRight} from "lucide-react";
import {api, Badge, kg, time} from "./workspaceApi";

const reasons = {
  spill: ["Spillage in transit","انسكاب أثناء النقل"],
  refusal: ["Partially declined","رفض جزئي"],
  scale: ["Scale difference","اختلاف الميزان"],
  damage: ["Damaged packaging","تلف العبوة"],
  other: ["Other shortage","نقص آخر"],
  retained: ["Retained by kitchen","احتفظ به المطبخ"],
  disposed: ["Disposed","تم التخلص منه"],
  other_balance: ["Other unplaced balance","رصيد آخر غير مخصص"],
  shortage: ["Unclassified shortage","نقص غير مصنف"],
  excluded: ["Excluded at review","مستبعد أثناء المراجعة"],
  unplaced: ["Unclassified balance","رصيد غير مصنف"],
};

export const reasonOptions = (t, balance = false) =>
  (balance ? ["retained","disposed","other_balance"] : ["spill","refusal","scale","damage","other"])
    .map(code => [code, t(...reasons[code])]);

export function WeightBar({values, colors}) {
  return <div className="weight-bar" aria-hidden="true">
    {values.map((grams, i) => grams > 0 && <i key={i} style={{flex: grams,background:colors?.[i]}}/>)}
  </div>;
}

export function Receipt({b, t, setError}) {
  const {total, received} = b.consolidated||b.metrics;
  const parts = Object.entries(b.without_receipt || {});
  async function download() {
    try {
      const a = document.createElement("a");
      a.href = URL.createObjectURL(await api("report/" + b.id));
      a.download = b.id + ".pdf";
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    } catch (e) { setError(e.message); }
  }
  return <div className="receipt">
    {b.consolidated && <><b>{t("Live Rescue · original and linked receipts","الإنقاذ المباشر · الإيصالات المرتبطة")}</b>
      <span>{b.consolidated.meals} {t("meal equivalents","وجبة مكافئة")} · {b.consolidated.receipts.length} {b.consolidated.receipts.length===1?t("receipt","إيصال"):t("receipts","إيصالات")}</span>
      <span>{[[t("Donated","تبرعات"),"donated"],[t("Sold","مبيعات"),"sold"],[t("Animal feed","علف حيواني"),"feed"],[t("Compost","تسميد"),"recycled"]].map(([name,key])=>name+" "+(b.consolidated[key]||0)/1000+t(" kg"," كغ")).join(" · ")}</span>
      {b.consolidated.links.slice(1).map(id=><Link key={id} href={"/rescues/"+id}>{t("Linked lot review","مراجعة دفعة مرتبطة")} · {id}</Link>)}</>}
    <i className="ring" style={{"--portion":(100*received/total)+"%"}}/><strong className="quantity">{kg(received)} {t("of","من")} {kg(total)} {t("kg","كغ")}</strong>
    <small>{t("Received","المستلم")} · {(100 * received / total).toFixed(1)}% {t("confirmed diversion","نسبة التحويل المؤكدة")}</small>
    <WeightBar values={[received, total - received]}/>
    {received < total && <>
      <b>{kg(total - received)} {t("kg without receipt","كغ بلا إيصال")}</b>
      {parts.map(([key, grams]) => <div key={key} className="bar outcome-line">
        <span>{reasons[key] ? t(...reasons[key]) : key}</span><b>{kg(grams)} {t("kg","كغ")}</b>
      </div>)}
    </>}
    <Button className="button" type="button" onClick={download}><Download size={16}/>{t("Download receipt report","تحميل تقرير الاستلام")}</Button>
  </div>;
}

export function Collections({rows, t, tz, reports, setError}) {
  return <div className={reports ? "report-grid" : "compact-ledger"}>
    {rows.map(b => <div key={b.id} className="collection-card">
      <Link href={"/rescues/" + b.id}>
        <div className="bar"><small dir="ltr">{b.id}</small><Badge t={t} s={b.status}/></div>
        {reports && b.illustration!=null ? <>
          <div className="demo-dish"><DemoFood index={b.illustration} label={b.lots[0].name}/>
            <div><small>{b.metrics.feed?t("Animal feed","علف حيواني"):b.metrics.recycled?t("Compost","تسميد"):b.metrics.sold?t("Sale","بيع"):t("Donation","تبرع")}</small>
            <h3>{b.lots[0].name} <ChevronRight size={16}/></h3></div>
          </div>
          <p>{b.site}</p><b>{t("To","إلى")} {b.legs[0].name}</b>
          <small>{t("Simulation · illustrative image","محاكاة · صورة توضيحية")}</small>
        </> : <>
          <h3 className="food-title"><FoodThumbnail batch={b}/>{b.site} <ChevronRight size={16}/></h3>
          <p>{b.lots.map(l => l.name).join(t(", ","، "))}</p>
        </>}
        {reports ? <small>{t("Last receipt","آخر استلام")} · {time(Math.max(...b.legs.map(l => l.delivered || 0)), tz, t)}</small> :
          <><small>{t("Deadline","الموعد")} · {time(b.deadline, tz, t)}</small>
            <div className="bar outcome-line">
              <span>{t("Offered","المعروض")} <b>{kg(b.metrics.total)} {t("kg","كغ")}</b></span>
              <span>{t("Received","المستلم")} <b>{kg(b.metrics.received)} {t("kg","كغ")}</b></span>
            </div></>}
      </Link>
      {reports && <Receipt b={b} t={t} setError={setError}/>}
    </div>)}
  </div>;
}
