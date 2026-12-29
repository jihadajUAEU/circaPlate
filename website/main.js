import {
  createIcons,
  ArrowRight,
  ArrowUpRight,
  Play,
  X,
  Menu,
  RotateCcw,
} from "lucide";
const $ = (s) => document.querySelector(s);
const ar = new URLSearchParams(location.search).has("ar");
const t = (en, arabic) => (ar ? arabic : en);
document.documentElement.dir = t("ltr", "rtl");
document.documentElement.lang = t("en", "ar");
const icon = (n) => '<i data-lucide="' + n + '"></i>';
const button =
  '<button class="pill pilot">' +
  t("Request a pilot", "اطلب تجربة") +
  icon("arrow-right") +
  "</button>";
const logo =
  '<a class="logo" href="#home" dir="ltr" aria-label="SaveEveryBite — home"><svg class="mark" viewBox="0 0 48 48" aria-hidden="true" focusable="false"><path d="M40.6 30.5A17.5 17.5 0 1 1 35.4 11.8" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round"/><path d="M12.5 13.5A17.5 17.5 0 0 1 33.8 8.6" fill="none" stroke="#E9A426" stroke-width="4" stroke-linecap="round"/><path d="M35.9 3.4 38.6 12.1 29.9 10.6Z" fill="#E9A426"/><path d="M33.5 15.5c-8.2.4-14.6 5-16.3 13.2-.3 1.5.8 2.7 2.3 2.6 8.2-.5 13.7-6 14-15.8Z" fill="currentColor"/><path d="M18.6 31.4c3.2-5.6 7.6-9.9 13.4-13.4-4.2 5-8.6 9.4-13.4 13.4Z" fill="#E9A426"/></svg><span>SaveEvery<span class="bite">Bite</span></span></a>';
const appUrl =
  "https://app.saveeverybite.com/";
const signIn = `<a href="${appUrl}">${t("Open prototype","فتح النموذج")}${icon("arrow-up-right")}</a>`;
const menu =
  ["solutions", "journey", "impact", "about"]
    .map(
      (id, i) =>
        '<a href="#' +
        id +
        '">' +
        t(
          ["Solutions", "How it works", "Impact", "About"][i],
          ["الحلول", "كيف نعمل", "الأثر", "من نحن"][i],
        ) +
        "</a>",
    )
    .join("") + signIn;
const lang =
  '<a class="lang" href="' +
  t("?ar", "./") +
  '">' +
  t("العربية", "English") +
  "</a>";
const paths = t(
  ["Community kitchen", "Commercial buyer", "Reviewed farm · animal feed", "Composting site"],
  ["مطبخ مجتمعي", "مشترٍ تجاري", "مزرعة مراجعة · أعلاف", "مركز تسميد"],
);
const cities = t(["Dubai", "Abu Dhabi"], ["دبي", "أبوظبي"]);
const cards = [
  [
    "donate",
    t("Donate to communities", "تبرّع للمجتمع"),
    t(
      "Connect with charities and community kitchens that can accept your surplus.",
      "تواصل مع الجمعيات والمطابخ المجتمعية القادرة على استلام فائض الطعام.",
    ),
  ],
  [
    "chef",
    t("Recover value", "استردّ القيمة"),
    t(
      "Find approved business buyers for stock eligible for resale.",
      "اعثر على مشترين معتمدين للمخزون المؤهل لإعادة البيع.",
    ),
  ],
  [
    "market",
    t("Review for animal feed", "مراجعة للأعلاف"),
    t("Match segregated produce to a reviewed farm only after separate lot approval.", "طابق الخضار المنفصلة مع مزرعة مؤهلة بعد موافقة مستقلة على الدفعة."),
  ],
  [
    "soil",
    t("Compost responsibly", "حوّل المخلفات إلى سماد"),
    t(
      "Send suitable food scraps to a local composting partner.",
      "أرسل بقايا الطعام المناسبة إلى شريك محلي للتسميد.",
    ),
  ],
];
const fields = [
  ["sites", t("Locations", "المواقع"), 1, 1, 1000],
  [
    "kg",
    t("Daily surplus per site (kg)", "الفائض اليومي لكل موقع (كغ)"),
    20,
    0,
    100000,
  ],
  ["days", t("Days per month", "أيام العمل شهرياً"), 30, 1, 31],
  ["cost", t("Disposal cost (AED/kg)", "تكلفة التخلص (درهم/كغ)"), 0, 0, 10000],
];
$("main").insertAdjacentHTML("beforeend", `<section id="video">
<h2>${t("Every bite counts","كل قضمة تُحتسب")}</h2>
<p>${t("Watch how SaveEveryBite rescues surplus food — wherever it is.","شاهد كيف تنقذ SaveEveryBite فائض الطعام — أينما كان.")}</p>
<div class="video-frame"><button class="video-facade" type="button" aria-label="${t("Play video: SaveEveryBite — Every Bite Counts","تشغيل الفيديو: SaveEveryBite — كل قضمة تُحتسب")}"><img src="https://i.ytimg.com/vi/ztD7mIDz-4g/hqdefault.jpg" alt="" loading="lazy" width="480" height="360"><span class="video-play" aria-hidden="true">${icon("play")}</span></button></div>
<p class="video-link"><a href="https://youtu.be/ztD7mIDz-4g" target="_blank" rel="noopener">${t("Watch on YouTube","شاهد على YouTube")} ${icon("arrow-up-right")}</a></p>
</section>
<section id="agents">
<small>${t("Inside the prototype","داخل النموذج التفاعلي")}</small>
<h2>${t("Seven agents, one food rescue.","سبعة وكلاء لإنقاذ الطعام.")}</h2>
<div class="agent-list">${[
 ["Lead Agent","الوكيل الرئيسي","Coordinates the team and asks for approval.","ينسق الفريق ويطلب الموافقة."],
 ["Food Recognition Agent","وكيل التعرّف على الطعام","Organizes the chef’s sample photos and readings.","يرتب صور الطعام والقراءات التجريبية."],
 ["Food Safety Agent","وكيل سلامة الغذاء","Holds items with missing evidence.","يعلّق الأصناف التي تنقصها معلومات."],
 ["Matching Agent","وكيل المطابقة","Finds available space at local charities.","يبحث عن سعة متاحة لدى الجمعيات."],
 ["Negotiation Agent","وكيل التفاوض","Interprets your reply in Arabic or English.","يفسر ردك بالعربية أو الإنجليزية."],
 ["Delivery Agent","وكيل التوصيل","Checks sample quotes against your budget.","يقارن عروض النقل التجريبية بالميزانية."],
 ["Recovery Agent","وكيل الاسترداد","Separates animal feed and compost reviews.","يفصل بين مراجعة الأعلاف والتسميد."]
].map(([en,ar,desc,arabic])=>`<div><strong>${t(en,ar)}</strong><p>${t(desc,arabic)}</p></div>`).join("")}</div></section>
<section id="solutions"><h2>${t("Four destinations for surplus.", "أربع وجهات للفائض.")}</h2>
<div class="cards">${cards.map(([img, title, desc], i) => `<a href="#journey" data-path="${i}"><img src="/${img}.webp" loading="lazy" alt=""><h3>${title}${icon("arrow-right")}</h3><p>${desc}</p></a>`).join("")}</div></section>
<section id="journey"><div class="split"><div class="panel">
<h2>${t("See where your surplus goes.", "تتبّع رحلة الفائض.")}</h2>
<p>${t("Follow a sample collection from a UAE hotel.", "تابع مثالاً لجمع الفائض من فندق في الإمارات.")}</p>
<div class="cities">${cities.map((c, i) => `<button aria-pressed="${!i}">${c}</button>`).join("")}</div>
<label>${t("Destination", "الوجهة")}<select id="destination">${paths.map((s) => "<option>" + s + "</option>").join("")}</select></label>
<button id="play"><span class="circle">${icon("play")}</span><span></span></button>
</div><div class="scene"><div id="model"></div><button id="reset" class="circle" aria-label="${t("Reset view", "إعادة ضبط العرض")}">${icon("rotate-ccw")}</button><div id="stage" role="status"></div></div></div>
<div id="impact"><h3>${t("Impact calculator", "حاسبة الأثر")}</h3>
<div class="inputs">${fields.map(([id, title, value, min, max]) => `<label>${title}<input type="number" id="${id}" min="${min}" max="${max}" value="${value}" step="${["cost", "kg"].includes(id) ? "0.01" : "1"}" required></label>`).join("")}</div>
<output></output><small>${t("Monthly estimates assume all surplus is donated at 400 g per meal equivalent. Potential disposal savings exclude transport and handling.", "تقديرات شهرية بافتراض التبرع بكامل الفائض واحتساب ٤٠٠ غرام لكل وجبة مكافئة. لا تشمل الوفورات المحتملة تكاليف النقل والمناولة.")}</small></div></section>
<section id="validation">
  <h2>${t("What the demo proves","ما تثبته المحاكاة")}</h2>
  <div class="proof-grid">
    <article><strong>50 / 50 ${t("kg","كغ")}</strong><p>${t("Five simulated receipts confirm 30 kg donated, 8 kg sold, 8 kg received by a reviewed farm and 4 kg composted.","تؤكد خمسة إيصالات تجريبية التبرع بـ٣٠ كغ وبيع ٨ كغ واستلام مزرعة مراجعة ٨ كغ وتسميد ٤ كغ.")}</p></article>
    <article><strong>${t("75 meal equivalents","٧٥ وجبة مكافئة")}</strong><p>${t("Only the donated 30 kg counts, at 400 g per meal equivalent.","تُحتسب التبرعات فقط، ٣٠ كغ بواقع ٤٠٠ غرام لكل وجبة مكافئة.")}</p></article>
    <article><strong>${t("Next up · Field pilot","الخطوة التالية · تجربة ميدانية")}</strong><p>${t("We’re inviting UAE kitchens and receiving partners to measure handoff time, missed pickups and confirmed weight in a 30-day pilot.","ندعو المطابخ والشركاء في الإمارات لقياس زمن التسليم وعمليات الجمع الفائتة والوزن المؤكد في تجربة لمدة ٣٠ يوماً.")}</p>${button}</article>
  </div>
</section>
<section id="farms"><div><h2>${t("Run a farm?","هل تدير مزرعة؟")}</h2><p>${t("Apply for an animal feed eligibility review. Each farm and each lot need separate approval. Applying does not start deliveries.","قدّم طلب مراجعة الأهلية للأعلاف. تحتاج المزرعة وكل دفعة إلى موافقة منفصلة. لا يبدأ التسليم بمجرد التقديم.")}</p><a href="${appUrl}play?mode=farm">${t("Try the 8 kg farm review","جرّب مراجعة ٨ كغ للمزرعة بالإنجليزية")} ↗</a></div><div><p>${t("Shared prototype · Fictional data only","نموذج مشترك · بيانات تجريبية فقط")}</p><a href="${appUrl}settings?tab=farms&register=1&lang=${t('en','ar')}">${t("Register a farm","تسجيل مزرعة")} ↗</a> <a href="${appUrl}settings?tab=compost&register=1&lang=${t('en','ar')}">${t("Register a compost plant","تسجيل مصنع سماد")} ↗</a><button class="pill pilot" data-farm>${t("Contact our team","تواصل مع فريقنا")}</button></div></section>
<section id="about"><div><h2>${t("Born in the UAE.<br><em>Built for the world.</em>", "انطلقنا من الإمارات.<br><em>لخدمة العالم.</em>")}</h2><p>${t("SaveEveryBite helps hotels, caterers and retailers coordinate collections and track what partners receive. Your team decides what to release.", "منصة SaveEveryBite تساعد الفنادق وشركات التموين والمتاجر على تنسيق عمليات الجمع وتتبّع ما يستلمه الشركاء. فريقكم يقرر ما يمكن تسليمه.")}</p><p><strong>${t("Built in the UAE · For hotels, caterers and communities","صُنع في الإمارات · للفنادق وشركات التموين والمجتمعات")}</strong></p></div>${button}</section>
<footer>${logo}<span class="foot-note" dir="ltr">saveeverybite.com · Every bite counts. · <a href="mailto:hello@saveeverybite.com">hello@saveeverybite.com</a></span><nav>${menu}</nav>${lang}</footer>
<dialog aria-labelledby="title"><button id="close" aria-label="${t("Close", "إغلاق")}">${icon("x")}</button><h3 id="title">${t("Let’s work together", "لنعمل معاً")}</h3>
<form><label>${t("I’m interested in", "أرغب في")}<select name="interest"><option>${t("A 30-day pilot", "تجربة لمدة ٣٠ يوماً")}</option><option>${t("Becoming a partner", "الانضمام كشريك")}</option><option value="animal-feed">${t("Animal feed eligibility review","مراجعة أهلية الأعلاف")}</option></select></label>
<fieldset id="farm-fields" disabled hidden>
<label>${t("Farm area and emirate","منطقة المزرعة والإمارة")}<input name="area" maxlength="100" required></label>
<label>${t("Animal species","نوع الحيوان")}<input name="species" maxlength="80" required></label>
<label>${t("Capacity per delivery (kg)","السعة لكل شحنة (كغ)")}<input name="capacity" type="number" min="1" max="100000" required></label>
<small>${t("Request for review only. No offer or feed approval is issued here.","طلب للمراجعة فقط. لا يصدر أي عرض أو اعتماد علف هنا.")}</small>
</fieldset>
${["name", "company", "email"].map((n, i) => `<label>${t(["Name", "Organisation", "Work email"][i], ["الاسم", "المؤسسة", "البريد الإلكتروني للعمل"][i])}<input name="${n}" required maxlength="150" type="${i === 2 ? "email" : "text"}"></label>`).join("")}
<input hidden name="website">
<small>${t("We’ll use your details to discuss your request. Enquiries are deleted after 90 days.", "سنستخدم بياناتك لمناقشة طلبك ونحذفها بعد ٩٠ يوماً.")}</small>
<button class="pill">${t("Send request", "إرسال الطلب")}${icon("arrow-right")}</button></form><p role="status"></p></dialog>`);
createIcons({
  icons: { ArrowRight, ArrowUpRight, Play, X, Menu, RotateCcw },
});
$(".video-facade").onclick = () => {
  const frame = document.createElement("iframe");
  frame.src =
    "https://www.youtube-nocookie.com/embed/ztD7mIDz-4g?autoplay=1&rel=0";
  frame.title = t(
    "SaveEveryBite — Every Bite Counts | AI Food Rescue, Wherever Food Is",
    "SaveEveryBite — كل قضمة تُحتسب",
  );
  frame.allow =
    "accelerometer; autoplay; encrypted-media; picture-in-picture";
  frame.allowFullscreen = true;
  $(".video-frame").replaceChildren(frame);
  frame.focus();
};
function toggle() {
  $("#toggle").setAttribute(
    "aria-expanded",
    $("header nav").classList.toggle("open"),
  );
}
$("#toggle").onclick = toggle;
$("header nav").onclick = () => {
  if ($(".open")) toggle();
};
const dialog = $("dialog"),
  form = $("form");
function showFarmFields(){
  const fieldset=$("#farm-fields");
  fieldset.hidden=fieldset.disabled=form.elements.interest.value!=="animal-feed";
}
form.elements.interest.onchange=showFarmFields;
document.querySelectorAll(".pilot").forEach(
  (b) =>
    (b.onclick = () => {
      form.hidden = false;
      if(b.hasAttribute("data-farm"))form.elements.interest.value="animal-feed";
      else if(form.elements.interest.value==="animal-feed")form.elements.interest.selectedIndex=0;
      showFarmFields();
      $("dialog p").textContent = "";
      dialog.showModal();
    }),
);
$("#close").onclick = () => dialog.close();
form.onsubmit = async (e) => {
  e.preventDefault();
  const message = $("dialog p");
  e.submitter.disabled = true;
  message.textContent = t("Sending…", "جارٍ الإرسال…");
  try {
    const res = await fetch("/api/pilot", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(Object.fromEntries(new FormData(form))),
    });
    if (res.status === 429) {
      message.textContent = t(
        "Please wait 30 seconds before trying again.",
        "يرجى الانتظار ٣٠ ثانية قبل المحاولة.",
      );
      return;
    }
    if (res.status !== 201) throw Error();
    form.reset();
    form.hidden = true;
    message.textContent = t(
      "Thank you. We’ve received your request.",
      "شكراً. تلقينا طلبك.",
    );
  } catch {
    message.textContent = t(
      "Request could not be sent. Check your details and try again.",
      "تعذّر الإرسال. تحقق من البيانات وحاول مجدداً.",
    );
  } finally {
    e.submitter.disabled = false;
  }
};
function calculate() {
  const inputs = [...document.querySelectorAll(".inputs input")];
  if (inputs.some((i) => !i.validity.valid)) {
    $("output").textContent = t(
      "Check the highlighted values.",
      "تحقّق من القيم المحددة.",
    );
    return;
  }
  const [sites, kg, days, cost] = inputs.map((i) => i.valueAsNumber);
  const total = sites * kg * days;
  $("output").innerHTML = [total, Math.floor(total / 0.4 + 1e-7), total * cost]
    .map(
      (n, i) =>
        "<div><strong>" +
        n.toLocaleString("en", { maximumFractionDigits: 2 }) +
        "</strong>" +
        t(
          ["kg per month", "meal equivalents", "AED potential savings"][i],
          ["كغ شهرياً", "وجبة مكافئة", "درهم وفورات محتملة"][i],
        ) +
        "</div>",
    )
    .join("");
}
$(".inputs").oninput = calculate;
calculate();
import { journey } from "./journey.js";
journey($, t, cities, paths);
