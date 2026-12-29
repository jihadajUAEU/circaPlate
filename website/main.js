import {
  createIcons, ArrowRight, ArrowUpRight, Play, X, Menu,
  Heart, Leaf, ChefHat, Camera, ShieldCheck, Sparkles, Check,
  Building2, GraduationCap, Route, FileCheck,
} from "lucide";
const $ = (s) => document.querySelector(s);
const ar = new URLSearchParams(location.search).has("ar");
const t = (en, arabic) => (ar ? arabic : en);
document.documentElement.dir = t("ltr", "rtl");
document.documentElement.lang = t("en", "ar");
const icon = (n) => '<i data-lucide="' + n + '"></i>';
const logo =
  '<a class="logo" href="#home" dir="ltr" aria-label="SaveEveryBite — home"><svg class="mark" viewBox="0 0 48 48" aria-hidden="true" focusable="false"><path d="M40.6 30.5A17.5 17.5 0 1 1 35.4 11.8" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round"/><path d="M12.5 13.5A17.5 17.5 0 0 1 33.8 8.6" fill="none" stroke="#E9A426" stroke-width="4" stroke-linecap="round"/><path d="M35.9 3.4 38.6 12.1 29.9 10.6Z" fill="#E9A426"/><path d="M33.5 15.5c-8.2.4-14.6 5-16.3 13.2-.3 1.5.8 2.7 2.3 2.6 8.2-.5 13.7-6 14-15.8Z" fill="currentColor"/><path d="M18.6 31.4c3.2-5.6 7.6-9.9 13.4-13.4-4.2 5-8.6 9.4-13.4 13.4Z" fill="#E9A426"/></svg><span>SaveEvery<span class="bite">Bite</span></span></a>';
const appUrl = "https://app.saveeverybite.com/";
const pilotBtn = (label) =>
  '<button class="pill pilot">' + label + icon("arrow-right") + "</button>";

const trust = [
  ["route", t("3 routes, landfill last", "٣ مسارات، والمكبّ آخراً"), t("Charity · Caterer · Compost", "الجمعيات · التموين · التسميد")],
  ["shield-check", t("Tracked handovers", "تسليمات متتبَّعة"), t("Photo-verified & timestamped", "موثّقة بالصور والوقت")],
  ["camera", t("Photo-verified pickup", "استلام موثّق بالصور"), t("Every step confirmed", "كل خطوة مؤكدة")],
  ["file-check", t("ESG-ready reports", "تقارير جاهزة للاستدامة"), t("Impact you can share", "أثر يمكنك مشاركته")],
];
const steps = [
  ["/chef.webp", "01", "camera", t("List surplus", "أدرج الفائض"),
   t("Snap a photo, add quantity and pickup time. In-app, or via WhatsApp (simulated in demo).", "التقط صورة وأضف الكمية ووقت الاستلام. في التطبيق، أو عبر واتساب (محاكاة في العرض).")],
  ["/market.webp", "02", "sparkles", t("AI checks and matches", "الذكاء الاصطناعي يتحقق ويطابق"),
   t("We check food-safety evidence, distance and need — then match the best destination. Items with missing evidence are held.", "نتحقق من أدلة سلامة الغذاء والمسافة والحاجة، ثم نطابق أفضل وجهة. تُعلَّق الأصناف ناقصة المعلومات.")],
  ["/donate.webp", "03", "check", t("Verified handover", "تسليم موثّق"),
   t("Photo + QR confirm pickup and drop-off. Receipts and impact reports generate for ESG.", "تؤكد الصورة ورمز QR الاستلام والتسليم، وتُنشأ الإيصالات وتقارير الأثر.")],
];
const dests = [
  ["/donate.webp", t("01 — FIRST PRIORITY", "٠١ — الأولوية الأولى"), t("Charity", "الجمعيات"),
   t("Fresh meals go to local charities and community kitchens, matched by need and proximity.", "تذهب الوجبات الطازجة إلى الجمعيات والمطابخ المجتمعية حسب الحاجة والقرب."),
   t("Same-day · Fresh & safe", "في اليوم نفسه · طازج وآمن")],
  ["/chef.webp", t("02 — SECOND", "٠٢ — ثانياً"), t("Caterer", "شركات التموين"),
   t("Eligible recovered ingredients are re-used by caterers for new dishes — value retained, not wasted.", "تُعاد الاستفادة من المكونات المؤهلة لدى شركات التموين في أطباق جديدة."),
   t("Value retained · Circular menu", "قيمة محفوظة · قائمة دائرية")],
  ["/soil.webp", t("03 — LAST RESORT", "٠٣ — الملاذ الأخير"), t("Compost", "التسميد"),
   t("Anything unsafe for people is composted locally and returned to soil as nutrients — towards zero landfill.", "ما لا يصلح للناس يُسمَّد محلياً ويعود إلى التربة — نحو صفر مكبّات."),
   t("Local composting · Landfill last", "تسميد محلي · المكبّ آخراً")],
];
const partners = [
  ["/uae.webp", "building-2", t("Hotels", "الفنادق"), t("Buffet and banquet surplus, collected with minimal disruption.", "فائض البوفيه والولائم، يُجمع بأقل إزعاج.")],
  ["/chef.webp", "chef-hat", t("Caterers", "شركات التموين"), t("Turn event surplus into next-day menus and new value.", "حوّل فائض الفعاليات إلى قوائم اليوم التالي وقيمة جديدة.")],
  ["/dubai-540.webp", "graduation-cap", t("Campuses", "الجامعات"), t("Canteens and events tracked for student impact goals.", "مقاصف وفعاليات متتبَّعة لأهداف أثر الطلاب.")],
  ["/donate.webp", "heart", t("Charities", "الجمعيات"), t("Receive matched, safe and verified food when you need it.", "استلموا طعاماً مطابقاً وآمناً وموثّقاً عند الحاجة.")],
];
const fields = [
  ["sites", t("Locations", "المواقع"), 1, 1, 1000],
  ["kg", t("Daily surplus per site (kg)", "الفائض اليومي لكل موقع (كغ)"), 20, 0, 100000],
  ["days", t("Days per month", "أيام العمل شهرياً"), 30, 1, 31],
  ["cost", t("Disposal cost (AED/kg)", "تكلفة التخلص (درهم/كغ)"), 0, 0, 10000],
];

$("main").insertAdjacentHTML("beforeend", `
<section class="trust" aria-label="${t("Why SaveEveryBite", "لماذا SaveEveryBite")}">
${trust.map(([ic, h, p]) => `<div>${icon(ic)}<div><strong>${h}</strong><span>${p}</span></div></div>`).join("")}
</section>

<section id="how">
<div class="sec-head"><div><small class="eyebrow">${t("HOW IT WORKS", "كيف نعمل")}</small>
<h2>${t("From surplus to sorted<br>in <em>three</em> steps.", "من الفائض إلى الفرز<br>في <em>ثلاث</em> خطوات.")}</h2></div>
<p>${t("No extra work for kitchens. Our AI does the matching, routing and proof — you just hand over.", "لا عمل إضافي على المطابخ. ذكاؤنا الاصطناعي يتولى المطابقة والتوجيه والإثبات — وأنتم تسلّمون فقط.")}
<br><a class="text-link" href="${appUrl}play">${t("See the full flow", "شاهد المسار الكامل")} ${icon("arrow-right")}</a></p></div>
<div class="step-grid">${steps.map(([img, n, ic, h, p], i) => `
<article class="step-card"><div class="card-img"><img src="${img}" loading="lazy" alt=""><span class="card-num">${n}</span></div>
<div class="card-body"><small>${t("STEP", "الخطوة")} ${n}</small><span class="card-icon">${icon(ic)}</span>
<h3>${h}</h3><p>${p}</p>
<a class="text-link" href="${appUrl}play">${t(["What you can list", "How matching works", "See a sample report"][i], ["ما يمكنك إدراجه", "كيف تعمل المطابقة", "شاهد تقريراً نموذجياً"][i])} ${icon("arrow-right")}</a></div></article>`).join("")}
</div></section>

<section id="destinations">
<div class="sec-head light"><div><small class="eyebrow">${t("THREE DESTINATIONS", "ثلاث وجهات")}</small>
<h2>${t("One surplus, three routes<br>towards <em>zero landfill.</em>", "فائض واحد، ثلاثة مسارات<br>نحو <em>صفر مكبّات.</em>")}</h2></div>
<p>${t("Every portion is routed by priority — people first, value second, compost only as a last resort.", "تُوجَّه كل حصة حسب الأولوية — الناس أولاً، ثم القيمة، والتسميد ملاذ أخير فقط.")}</p></div>
<div class="dest-grid">${dests.map(([img, tag, h, p, foot]) => `
<article class="dest-card"><div class="card-img"><img src="${img}" loading="lazy" alt=""><span class="dest-tag">${tag}</span></div>
<div class="card-body"><h3>${h}</h3><p>${p}</p><small class="dest-foot">● ${foot}</small></div></article>`).join('<span class="dest-arrow" aria-hidden="true">⇢</span>')}
</div></section>

<section id="demo">
<div class="demo-copy"><small class="eyebrow">${t("LIVE DEMO", "عرض مباشر")}</small>
<h2>${t("See it happen —<br>right in <em>WhatsApp.</em>", "شاهده يحدث —<br>مباشرة في <em>واتساب.</em>")}</h2>
<p>${t("No new app needed for your team. List, match and confirm from the chat they already use. WhatsApp flow shown is simulated in the demo.", "لا حاجة لتطبيق جديد لفريقكم. أدرجوا وطابقوا وأكّدوا من المحادثة التي تستخدمونها. مسار واتساب المعروض محاكاة في العرض.")}</p>
<a class="pill dark" href="${appUrl}play">${t("Try the live demo", "جرّب العرض المباشر")} ${icon("arrow-right")}</a>
<ul class="ticks"><li>${icon("check")}${t("List by photo", "الإدراج بالصورة")}</li>
<li>${icon("check")}${t("Get matched in minutes", "مطابقة خلال دقائق")}</li>
<li>${icon("check")}${t("Confirm with one tap", "تأكيد بنقرة واحدة")}</li></ul></div>

<div class="phone" role="img" aria-label="${t("Simulated WhatsApp demo conversation", "محادثة واتساب تجريبية")}">
<div class="phone-head"><span class="avatar">S</span><div><strong>SaveEveryBite AI</strong><small>${t("Simulated demo", "عرض تجريبي")}</small></div></div>
<div class="bubble in">${t("Good evening! You have 12 mixed portions from dinner service. Shall I find a match?", "مساء الخير! لديكم ١٢ حصة مشكّلة من العشاء. هل أبحث عن مطابقة؟")}</div>
<div class="bubble out">${t("Yes please — ready for pickup at 19:30, Kitchen B", "نعم من فضلك — جاهز للاستلام ١٩:٣٠، المطبخ ب")}</div>
<div class="bubble in"><strong>${t("Matched ✓ Charity / community kitchen (1.2 km)", "تمت المطابقة ✓ جمعية / مطبخ مجتمعي (١٫٢ كم)")}</strong><br>${t("Distance, capacity and timing checked.", "تم التحقق من المسافة والسعة والتوقيت.")}<span class="bubble-btn">${t("Accept match", "قبول المطابقة")}</span></div>
<div class="bubble in">${t("Photo received — handover verified. 12 portions rescued. Thank you!", "تم استلام الصورة — التسليم موثّق. أُنقذت ١٢ حصة. شكراً!")}</div>
</div>

<div class="dash" id="impact">
<div class="dash-head"><strong>${t("Today’s Impact", "أثر اليوم")}</strong>
<span class="sim-badge">${t("Simulated demo data", "بيانات تجريبية")}</span>
<a href="${appUrl}?dashboard=1&lang=${t("en", "ar")}">${t("View full dashboard", "عرض اللوحة كاملة")} ${icon("arrow-right")}</a></div>
<div class="dash-stats">
<div><small>${t("Meals rescued", "وجبات أُنقذت")}</small><strong>248</strong></div>
<div><small>${t("CO₂e avoided", "انبعاثات تم تجنّبها")}</small><strong>612 kg</strong></div>
<div><small>${t("Handovers verified", "تسليمات موثّقة")}</small><strong>—</strong></div>
<div><small>${t("Waste diverted", "نفايات حُوّلت")}</small><strong>184 kg</strong></div></div>
<svg class="dash-chart" viewBox="0 0 320 90" role="img" aria-label="${t("Simulated weekly impact chart", "رسم أثر أسبوعي تجريبي")}"><polyline points="0,70 45,62 90,66 135,48 180,52 225,34 270,38 320,18" fill="none" stroke="#0C3B2E" stroke-width="3"/><polyline points="0,78 45,74 90,70 135,64 180,58 225,50 270,46 320,36" fill="none" stroke="#E9A426" stroke-width="3"/></svg>
<div class="dash-foot"><span>${t("Every handover generates an ESG-ready report.", "كل تسليم يُنشئ تقريراً جاهزاً للاستدامة.")}</span>
<a class="pill small" href="${appUrl}?dashboard=1&lang=${t("en", "ar")}">${t("Export PDF", "تصدير PDF")}</a></div>
</div></section>

<section id="validation">
<small class="eyebrow">${t("INSIDE THE PROTOTYPE", "داخل النموذج")}</small>
<h2>${t("What the demo proves", "ما تثبته المحاكاة")}</h2>
<div class="proof-grid">
<article><strong>50 / 50 ${t("kg", "كغ")}</strong><p>${t("Five simulated receipts confirm 30 kg donated, 8 kg sold, 8 kg received by a reviewed farm and 4 kg composted.", "تؤكد خمسة إيصالات تجريبية التبرع بـ٣٠ كغ وبيع ٨ كغ واستلام مزرعة مراجعة ٨ كغ وتسميد ٤ كغ.")}</p></article>
<article><strong>${t("75 meal equivalents", "٧٥ وجبة مكافئة")}</strong><p>${t("Only the donated 30 kg counts, at 400 g per meal equivalent. Seven AI agents coordinate matching, safety holds and recovery.", "تُحتسب التبرعات فقط، ٣٠ كغ بواقع ٤٠٠ غرام لكل وجبة. ينسّق سبعة وكلاء ذكاء اصطناعي المطابقة والسلامة والاسترداد.")}</p></article>
<article><strong>${t("Next up · Field pilot", "الخطوة التالية · تجربة ميدانية")}</strong><p>${t("We’re inviting kitchens and receiving partners to measure handoff time, missed pickups and confirmed weight in a pilot programme.", "ندعو المطابخ والشركاء المستلمين لقياس زمن التسليم والوزن المؤكد في برنامج تجريبي.")}</p></article>
</div>
<div class="calc"><h3>${t("Impact calculator", "حاسبة الأثر")}</h3>
<div class="inputs">${fields.map(([id, title, value, min, max]) => `<label>${title}<input type="number" id="${id}" min="${min}" max="${max}" value="${value}" step="${["cost", "kg"].includes(id) ? "0.01" : "1"}" required></label>`).join("")}</div>
<output></output><small>${t("Monthly estimates assume all surplus is donated at 400 g per meal equivalent. Potential disposal savings exclude transport and handling.", "تقديرات شهرية بافتراض التبرع بكامل الفائض واحتساب ٤٠٠ غرام لكل وجبة مكافئة. لا تشمل الوفورات المحتملة تكاليف النقل والمناولة.")}</small></div>
</section>

<section id="partners">
<div class="sec-head"><div><small class="eyebrow">${t("FOR PARTNERS", "للشركاء")}</small>
<h2>${t("Built for every kitchen that serves.", "مصمم لكل مطبخ يقدّم الطعام.")}</h2>
<p>${t("Whether you run a hotel, cater events, feed a campus or serve your community — there’s a place for you.", "سواء كنتم تديرون فندقاً أو تموّنون فعاليات أو تطعمون جامعة أو تخدمون مجتمعكم — لكم مكان هنا.")}</p></div>
<button class="text-link pilot">${t("Become a partner", "كن شريكاً")} ${icon("arrow-right")}</button></div>
<div class="partner-grid">${partners.map(([img, ic, h, p]) => `
<article class="partner-card"><img src="${img}" loading="lazy" alt=""><div class="card-body">
<h3>${icon(ic)} ${h}</h3><p>${p}</p>
<button class="text-link pilot">${t("For", "لـ")} ${h} ${icon("arrow-right")}</button></div></article>`).join("")}
</div>
<p class="farm-links">${t("Run a farm or compost plant?", "تديرون مزرعة أو مصنع سماد؟")}
<a href="${appUrl}play?mode=farm">${t("Try the 8 kg farm review", "جرّبوا مراجعة المزرعة ٨ كغ")} ↗</a> ·
<a href="${appUrl}settings?tab=farms&register=1&lang=${t("en", "ar")}">${t("Register a farm", "تسجيل مزرعة")} ↗</a> ·
<a href="${appUrl}settings?tab=compost&register=1&lang=${t("en", "ar")}">${t("Register a compost plant", "تسجيل مصنع سماد")} ↗</a></p>
</section>

<section id="about">
<div><small class="eyebrow">${t("ABOUT", "من نحن")}</small>
<h2>${t("Born in the UAE.<br><em>Built for the world.</em>", "انطلقنا من الإمارات.<br><em>لخدمة العالم.</em>")}</h2>
<p>${t("SaveEveryBite helps hotels, caterers and retailers coordinate collections and track what partners receive. Your team decides what to release.", "تساعد SaveEveryBite الفنادق وشركات التموين والمتاجر على تنسيق عمليات الجمع وتتبّع ما يستلمه الشركاء. فريقكم يقرر ما يمكن تسليمه.")}</p>
<p><strong>${t("Built in the UAE · For hotels, caterers and communities", "صُنع في الإمارات · للفنادق وشركات التموين والمجتمعات")}</strong></p></div>
</section>

<section class="cta">
<div><h2>${t("Join us — make <em>every bite count.</em>", "انضموا إلينا — لنجعل <em>كل قضمة تُحتسب.</em>")}</h2>
<p>${t("Enquire about our pilot programme. We’ll discuss setup, training and your first impact reports.", "استفسروا عن برنامجنا التجريبي. سنناقش الإعداد والتدريب وأول تقارير الأثر.")}</p>
${pilotBtn(t("Become a pilot partner", "كن شريكاً تجريبياً"))}
<small>${t("Pilot programme enquiry · No integration needed to start · ESG report included", "استفسار برنامج تجريبي · لا تكامل مطلوب للبدء · تقرير استدامة مشمول")}</small></div>
<img src="/market.webp" loading="lazy" alt="">
</section>

<footer>
<div class="foot-brand">${logo}<p>${t("AI food rescue, wherever food is.", "إنقاذ الطعام بالذكاء الاصطناعي، أينما كان الطعام.")}</p>
<p><a href="https://www.youtube.com/@saveeverybite" target="_blank" rel="noopener">YouTube ↗</a></p></div>
<nav class="foot-nav" aria-label="Footer">
<div><strong>${t("Platform", "المنصة")}</strong><a href="#how">${t("How it works", "كيف نعمل")}</a><a href="#impact">${t("Impact", "الأثر")}</a><a href="#demo">${t("Live demo", "العرض المباشر")}</a></div>
<div><strong>${t("Partners", "الشركاء")}</strong><a href="#partners">${t("Hotels", "الفنادق")}</a><a href="#partners">${t("Caterers", "شركات التموين")}</a><a href="#partners">${t("Campuses", "الجامعات")}</a><a href="#partners">${t("Charities", "الجمعيات")}</a></div>
<div><strong>${t("Company", "الشركة")}</strong><a href="#about">${t("About", "من نحن")}</a><button class="pilot foot-link">${t("Contact", "تواصل")}</button></div>
</nav>
<div class="foot-contact">
<a href="mailto:hello@saveeverybite.com">hello@saveeverybite.com</a>
<a href="https://saveeverybite.com">saveeverybite.com</a>
<a class="lang" href="${t("?ar", "./")}">${t("العربية", "English")}</a></div>
<small class="foot-legal">© 2026 SaveEveryBite · ${t("Every bite counts.", "كل قضمة تُحتسب.")} · ${t("Interactive prototype · Simulated deliveries", "نموذج تفاعلي · محاكاة للتوصيل")}</small>
</footer>

<dialog aria-labelledby="title"><button id="close" aria-label="${t("Close", "إغلاق")}">${icon("x")}</button><h3 id="title">${t("Let’s work together", "لنعمل معاً")}</h3>
<form><label>${t("I’m interested in", "أرغب في")}<select name="interest"><option>${t("A 30-day pilot", "تجربة لمدة ٣٠ يوماً")}</option><option>${t("Becoming a partner", "الانضمام كشريك")}</option><option value="animal-feed">${t("Animal feed eligibility review", "مراجعة أهلية الأعلاف")}</option></select></label>
<fieldset id="farm-fields" disabled hidden>
<label>${t("Farm area and emirate", "منطقة المزرعة والإمارة")}<input name="area" maxlength="100" required></label>
<label>${t("Animal species", "نوع الحيوان")}<input name="species" maxlength="80" required></label>
<label>${t("Capacity per delivery (kg)", "السعة لكل شحنة (كغ)")}<input name="capacity" type="number" min="1" max="100000" required></label>
<small>${t("Request for review only. No offer or feed approval is issued here.", "طلب للمراجعة فقط. لا يصدر أي عرض أو اعتماد علف هنا.")}</small>
</fieldset>
${["name", "company", "email"].map((n, i) => `<label>${t(["Name", "Organisation", "Work email"][i], ["الاسم", "المؤسسة", "البريد الإلكتروني للعمل"][i])}<input name="${n}" required maxlength="150" type="${i === 2 ? "email" : "text"}"></label>`).join("")}
<input hidden name="website">
<small>${t("We’ll use your details to discuss your request. Enquiries are deleted after 90 days.", "سنستخدم بياناتك لمناقشة طلبك ونحذفها بعد ٩٠ يوماً.")}</small>
<button class="pill">${t("Send request", "إرسال الطلب")}${icon("arrow-right")}</button></form><p role="status"></p></dialog>`);

createIcons({ icons: { ArrowRight, ArrowUpRight, Play, X, Menu, Heart, Leaf, ChefHat, Camera, ShieldCheck, Sparkles, Check, Building2, GraduationCap, Route, FileCheck } });

const heroLoop = $(".hero-loop");
if (heroLoop && (matchMedia("(prefers-reduced-motion: reduce)").matches || navigator.connection?.saveData)) {
  heroLoop.removeAttribute("autoplay");
  heroLoop.pause();
} else if (heroLoop) {
  heroLoop.play().catch(() => {});
}
$(".video-facade").setAttribute("aria-label",
  t("Play video: SaveEveryBite — Every Bite Counts", "تشغيل الفيديو: SaveEveryBite — كل قضمة تُحتسب"));
$(".video-facade").onclick = () => {
  const frame = document.createElement("iframe");
  frame.src = "https://www.youtube-nocookie.com/embed/ztD7mIDz-4g?autoplay=1&rel=0";
  frame.title = t("SaveEveryBite — Every Bite Counts | AI Food Rescue, Wherever Food Is", "SaveEveryBite — كل قضمة تُحتسب");
  frame.allow = "accelerometer; autoplay; encrypted-media; picture-in-picture";
  frame.allowFullscreen = true;
  $(".video-frame").replaceChildren(frame);
  frame.focus();
};
function toggle() {
  $("#toggle").setAttribute("aria-expanded", $("header nav").classList.toggle("open"));
}
$("#toggle").onclick = toggle;
$("header nav").onclick = () => { if ($(".open")) toggle(); };

const dialog = $("dialog"), form = $("form");
function showFarmFields() {
  const fieldset = $("#farm-fields");
  fieldset.hidden = fieldset.disabled = form.elements.interest.value !== "animal-feed";
}
form.elements.interest.onchange = showFarmFields;
document.querySelectorAll(".pilot").forEach((b) => (b.onclick = () => {
  form.hidden = false;
  if (b.hasAttribute("data-farm")) form.elements.interest.value = "animal-feed";
  else if (form.elements.interest.value === "animal-feed") form.elements.interest.selectedIndex = 0;
  showFarmFields();
  $("dialog p").textContent = "";
  dialog.showModal();
}));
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
      message.textContent = t("Please wait 30 seconds before trying again.", "يرجى الانتظار ٣٠ ثانية قبل المحاولة.");
      return;
    }
    if (res.status !== 201) throw Error();
    form.reset(); form.hidden = true;
    message.textContent = t("Thank you. We’ve received your request.", "شكراً. تلقينا طلبك.");
  } catch {
    message.textContent = t("Request could not be sent. Check your details and try again.", "تعذّر الإرسال. تحقق من البيانات وحاول مجدداً.");
  } finally { e.submitter.disabled = false; }
};
function calculate() {
  const inputs = [...document.querySelectorAll(".inputs input")];
  if (inputs.some((i) => !i.validity.valid)) {
    $("output").textContent = t("Check the highlighted values.", "تحقّق من القيم المحددة.");
    return;
  }
  const [sites, kg, days, cost] = inputs.map((i) => i.valueAsNumber);
  const total = sites * kg * days;
  $("output").innerHTML = [total, Math.floor(total / 0.4 + 1e-7), total * cost]
    .map((n, i) => "<div><strong>" + n.toLocaleString("en", { maximumFractionDigits: 2 }) + "</strong>" +
      t(["kg per month", "meal equivalents", "AED potential savings"][i],
        ["كغ شهرياً", "وجبة مكافئة", "درهم وفورات محتملة"][i]) + "</div>").join("");
}
$(".inputs").oninput = calculate;
calculate();
