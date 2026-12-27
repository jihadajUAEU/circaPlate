const labels = {
  dietary_assessment:["Dietary assessment","تقييم المكونات"],
  request_rematch:["Kitchen confirmation requested","طُلب تأكيد المطبخ"],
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
  unplaced:["Awaiting placement","بانتظار التوزيع"],partial:["Partly allocated","تخصيص جزئي"],
  awaiting_recipient:["Awaiting reply","بانتظار الرد"],booking_required:["Record booking","احجز النقل"],
  booked:["Booked","تم الحجز"],in_transit:["In transit","في الطريق"],discrepancy:["Weight mismatch","فرق في الوزن"],
  completed:["Completed","مكتمل"],rejected:["Rejected","مرفوض"],recalled:["Recalled","تم الاسترجاع"],
  cancelled:["Cancelled","ملغى"],accepted:["Accepted","مقبول"],offered:["Offered","عرض مرسل"],
  picked:["Collected","تم الاستلام"],received:["Received","تم التسليم"],available:["Available","متاح"],
  full:["Full","ممتلئ"],closed:["Closed","مغلق"],unconfirmed:["Unconfirmed","غير مؤكد"],suspended:["Suspended","متوقف"],
  kitchen:["Kitchen updated","تحديث المطبخ"],settings:["Settings updated","تحديث الإعدادات"],
  safety_agent_hold:["Safety Agent hold","توقف وكيل السلامة"],
  assign_driver:["Driver assigned","تم تعيين السائق"],advisory:["Safety advice","استشارة سلامة"],
  split_review:["Split release approved","اعتماد الإفراج الجزئي"],agent_review:["AI safety review","مراجعة وكيل السلامة"],
  capacity:["Capacity updated","تحديث السعة"],partner:["Partner updated","تحديث الشريك"],
  facility:["Facility updated","تحديث المنشأة"],farm_review:["Facility reviewed","مراجعة المنشأة"],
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
    if (sessionStorage.practice) headers["X-Demo-Role"] = "demo";
    else if (demoRole && demoRole !== "demo") headers["X-Demo-Role"] = demoRole;
    if(demoRole==="chef"&&sessionStorage.demoKitchen)headers["X-Demo-Kitchen"]=sessionStorage.demoKitchen;
    if(demoRole==="courier"&&sessionStorage.demoDriver)headers["X-Demo-Partner"]=sessionStorage.demoDriver;
    if (demoPartner && demoRole === "recipient") headers["X-Demo-Partner"] = demoPartner;
  }
  const r = await fetch("/api/" + path, {
    cache: "no-store",
    credentials: "same-origin",
    signal: AbortSignal.timeout(45000),
    ...options,
    headers: {...headers, ...options.headers},
  });
  if (!r.ok) {
    const err = await r.json().catch(() => null);
    if (r.status === 401 && err?.code === "PIN_REQUIRED" && typeof window !== "undefined") {
      window.dispatchEvent(new CustomEvent("circaplate:pin-required"));
    }
    throw new Error(typeof err?.detail === "string" ? err.detail : "Request failed (" + r.status + ")");
  }
  return r.headers.get("Content-Type")?.includes("json") ? r.json() : r.blob();
}
export const post = (path, body) => api(path, {method:"POST", body:JSON.stringify(body), headers:{"Content-Type":"application/json"}});
