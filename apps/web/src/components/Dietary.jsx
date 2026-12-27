const policies = {
  standard:["Standard","عادي"],
  compatible:["Halal-compatible","متوافق مع الحلال"],
  verified:["Verified halal required","يشترط تأكيد الحلال"],
};

export function policyName(node,t) {
  return t(...policies[node.diet_policy || (node.halal?"verified":"standard")]);
}

export function PolicyField({node,t}) {
  return <label>{t("Dietary policy","سياسة الغذاء")}
    <select name="diet_policy" defaultValue={node.diet_policy || (node.halal?"verified":"standard")}>
      {Object.entries(policies).map(([key,pair])=><option key={key} value={key}>{t(...pair)}</option>)}
    </select>
    <small>{t("Compatible accepts plain produce after handling checks. Verified requires kitchen confirmation for every dish.",
      "يقبل المتوافق المنتجات الطبيعية بعد فحص التداول. يتطلب التحقق تأكيد المطبخ لكل صنف.")}</small>
  </label>;
}

export function DietNote({result,lot,t,change}) {
  if (!result || result.kind==="other") return null;
  const cut=result.kind==="cut";
  const text=result.compatible
    ? t("Plain produce · Vegetarian and halal-compatible","منتج طبيعي · نباتي ومتوافق مع الحلال")
    : result.kind==="animal" ? t("Check animal ingredients and sourcing","تحقق من المكونات الحيوانية ومصدرها")
    : result.kind==="restricted" ? t("Review restricted ingredients","تحقق من المكونات المحظورة")
    : cut && !lot.preparation ? t("Cut produce · Check preparation","منتج مقطّع · تحقق من التحضير")
    : change ? t("Which dietary claims can you verify from the recipe and handling?","ما المتطلبات الغذائية التي يمكنك تأكيدها من الوصفة والتداول؟") : t("Recipe and handling require review","تجب مراجعة الوصفة والتداول");
  return <div className="diet-note">
    <strong>{t("Food Safety Agent","وكيل سلامة الغذاء")}</strong> · {text}
    {result.compatible && <small>{t("Ingredient assessment only. No halal certificate inferred.","تقييم المكونات فقط ولا يُعد شهادة حلال.")}</small>}
    {change && cut && <label>{t("Was it served plain with handling checked?","هل قُدّم دون إضافات مع التحقق من التداول؟")}
      <select value={lot.preparation||""} onChange={e=>change({preparation:e.target.value,halal:false,vegetarian:false})}>
        <option value="">{t("Confirm preparation","تأكيد التحضير")}</option>
        <option value="plain">{t("Yes, plain and handling verified","نعم، دون إضافات وتم التحقق من التداول")}</option>
        <option value="added">{t("Ingredients added","أضيفت مكونات")}</option>
        <option value="unsure">{t("Unsure","غير متأكد")}</option>
      </select>
    </label>}
  </div>;
}
