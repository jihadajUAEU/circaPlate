import {
  createIcons, ArrowRight, ArrowUpRight, Play, X, Menu,
  Heart, Leaf, ChefHat, Camera, ShieldCheck, Sparkles, Check,
  Building2, GraduationCap, Route, FileCheck, Users, MessageCircle,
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
  ["route", t("Five steps · Seven agents", "خمس خطوات · سبعة وكلاء"), t("Identify → Check safety → Match → Adapt → Confirm", "تعرّف ← تحقق من السلامة ← طابق ← كيّف ← أكّد")],
  ["shield-check", t("Per-item safety decisions", "قرارات سلامة لكل صنف"), t("Never approve a mixed load as one", "لا اعتماد لحمولة مختلطة كوحدة واحدة")],
  ["message-circle", t("Arabic replies understood", "ردود عربية مفهومة"), t("Negotiation reads capacity, timing and fridge space", "التفاوض يقرأ السعة والتوقيت ومساحة الثلاجة")],
  ["file-check", t("QR-confirmed receipts", "إيصالات مؤكدة برمز QR"), t("Nothing counts until the destination scans", "لا يُحتسب شيء قبل مسح الوجهة للرمز")],
];
const steps = [
  ["/chef.webp", "01", "camera", t("Identify", "التعرّف"),
   t("Reading five photos, Food Recognition identifies the surplus — and the chef confirms what the camera cannot. One hotel, 42 kg.", "بقراءة خمس صور، يتعرّف وكيل التعرّف على الطعام على الفائض — ويؤكد الطاهي ما لا تستطيع الكاميرا تأكيده. فندق واحد، ٤٢ كغ.")],
  ["/market.webp", "02", "shield-check", t("Check safety", "التحقق من السلامة"),
   t("Three separate decisions — never approve a mixed load as one. Rice with complete evidence is ready for your approval; a dairy dessert missing its cooling record is not approved and stays out; cream sauce is held for a separate processor decision. Food Safety checks evidence — photos, chef confirmation, holding record. It does not guess.", "ثلاثة قرارات منفصلة — لا اعتماد لحمولة مختلطة كوحدة واحدة. الأرز مكتمل الأدلة جاهز لاعتمادكم؛ وحلوى الألبان ناقصة سجل التبريد غير معتمدة وتبقى خارجاً؛ وصلصة الكريمة محتجزة لقرار معالج منفصل. سلامة الغذاء تتحقق من الأدلة — الصور وتأكيد الطاهي وسجل الحفظ. ولا تخمّن.")],
  ["/uae.webp", "03", "sparkles", t("Match", "المطابقة"),
   t("Finding homes for 38 kg by capacity, fridge space, need and timing. Negotiation confirms capacity before anything is reserved: Charity C 8 kg, staff canteen 8 kg reserved, Charity A deciding on 22 kg.", "البحث عن وجهات لـ٣٨ كغ حسب السعة ومساحة الثلاجة والحاجة والتوقيت. يؤكد التفاوض السعة قبل أي حجز: الجمعية ج ٨ كغ، مقصف الموظفين ٨ كغ محجوزة، والجمعية أ تقرر بشأن ٢٢ كغ.")],
  ["/dubai-540.webp", "04", "route", t("Adapt", "التكييف"),
   t("Charity A replies in Arabic: fridge full. The reply is interpreted and the plan must still add up — within an AED 40 budget, a replacement route after the driver cancels, and a halal check. Charity B takes the 22 kg. The dairy stays out: budget and driver never change the safety decision. Every message is in the decision history.", "ترد الجمعية أ بالعربية: الثلاجة ممتلئة. يُفسَّر الرد ويجب أن تبقى الخطة متوازنة — ضمن ميزانية ٤٠ درهماً، ومسار بديل بعد إلغاء السائق، وتحقق من الحلال. تأخذ الجمعية ب الـ٢٢ كغ. وتبقى الألبان خارجاً: الميزانية والسائق لا يغيّران قرار السلامة أبداً. وكل رسالة في سجل القرارات.")],
  ["/donate.webp", "05", "check", t("Confirm", "التأكيد"),
   t("A QR code on every bag. The destination scans the receipt — nothing counts until it is confirmed. Every kilogram accounted for in the Impact Ledger.", "رمز QR على كل كيس. تمسح الوجهة الإيصال — ولا يُحتسب شيء قبل التأكيد. كل كيلوغرام مُحاسَب في سجل الأثر.")],
];
const agents = [
  [t("Lead", "الوكيل الرئيسي"), t("Coordinates the rescue", "ينسّق عملية الإنقاذ")],
  [t("Food Recognition", "التعرّف على الطعام"), t("Reads the kitchen photos", "يقرأ صور المطبخ")],
  [t("Food Safety", "سلامة الغذاء"), t("Checks the evidence, item by item", "يتحقق من الأدلة، صنفاً بصنف")],
  [t("Matching", "المطابقة"), t("Finds destinations", "يجد الوجهات")],
  [t("Negotiation", "التفاوض"), t("Confirms capacity — and reads Arabic charity replies on capacity, timing and fridge space", "يؤكد السعة — ويقرأ ردود الجمعيات بالعربية عن السعة والتوقيت ومساحة الثلاجة")],
  [t("Delivery", "التوصيل"), t("Plans the route", "يخطط المسار")],
  [t("Ledger", "سجل الأثر"), t("Records the confirmed outcome", "يسجّل النتيجة المؤكدة")],
];
const dests = [
  ["/donate.webp", t("01 — FIRST PRIORITY", "٠١ — الأولوية الأولى"), t("Charity", "الجمعيات"),
   t("Donated food goes to charities matched by capacity, fridge space, need and timing — confirmed with them before anything is reserved.", "يذهب الطعام المتبرع به إلى جمعيات تُطابَق حسب السعة ومساحة الثلاجة والحاجة والتوقيت — ويُؤكَّد معها قبل أي حجز."),
   t("Donated kg counts towards meal equivalents", "الكيلوغرامات المتبرع بها تُحتسب وجبات مكافئة")],
  ["/chef.webp", t("02 — SECOND", "٠٢ — ثانياً"), t("Staff canteen", "مقصف الموظفين"),
   t("In the simulated rescue, the staff canteen reserves 8 kg and confirms receipt by QR scan.", "في محاكاة الإنقاذ، يحجز مقصف الموظفين ٨ كغ ويؤكد الاستلام بمسح رمز QR."),
   t("Received and recorded · Adds no meal equivalents", "مُستلَم ومسجَّل · لا يضيف وجبات مكافئة")],
  ["/soil.webp", t("03 — LAST RESORT", "٠٣ — الملاذ الأخير"), t("Compost / processor", "التسميد / المعالج"),
   t("What is not approved for people goes to compost or a processor decision — towards zero landfill, landfill last.", "ما لا يُعتمد للناس يذهب إلى التسميد أو قرار معالج — نحو صفر مكبّات، والمكبّ آخراً."),
   t("Processed and recorded · Adds no meal equivalents", "مُعالَج ومسجَّل · لا يضيف وجبات مكافئة")],
];
const partners = [
  ["/uae.webp", "building-2", t("Hotels — first", "الفنادق — أولاً"), t("The rescue starts in a hotel kitchen: surplus identified from photos, safety checked item by item, every receipt confirmed.", "يبدأ الإنقاذ في مطبخ فندق: فائض يُعرَّف من الصور، وسلامة تُفحص صنفاً بصنف، وكل إيصال مؤكد.")],
  ["/donate.webp", "heart", t("Charities", "الجمعيات"), t("Receiving partners confirm capacity, timing and fridge space — in English or Arabic.", "يؤكد الشركاء المستلمون السعة والتوقيت ومساحة الثلاجة — بالإنجليزية أو العربية.")],
  ["/chef.webp", "chef-hat", t("Caterers — pilot audience", "شركات التموين — جمهور تجريبي"), t("A pilot audience we are exploring with, alongside hotels and charities.", "جمهور تجريبي نستكشف العمل معه، إلى جانب الفنادق والجمعيات.")],
  ["/dubai-540.webp", "graduation-cap", t("Campuses — pilot audience", "الجامعات — جمهور تجريبي"), t("A pilot audience for canteen and event surplus, explored through the pilot programme.", "جمهور تجريبي لفائض المقاصف والفعاليات، يُستكشف عبر البرنامج التجريبي.")],
];
const fields = [
  ["sites", t("Locations", "المواقع"), 1, 1, 1000],
  ["kg", t("Daily surplus per site (kg)", "الفائض اليومي لكل موقع (كغ)"), 20, 0, 100000],
  ["days", t("Days per month", "أيام العمل شهرياً"), 30, 1, 31],
  ["cost", t("Disposal cost (AED/kg)", "تكلفة التخلص (درهم/كغ)"), 0, 0, 10000],
];

$("main").insertAdjacentHTML("beforeend", `
<section class="trust" aria-label="${t("How the rescue works", "كيف يعمل الإنقاذ")}">
${trust.map(([ic, h, p]) => `<div>${icon(ic)}<div><strong>${h}</strong><span>${p}</span></div></div>`).join("")}
</section>

<section id="how">
<div class="sec-head"><div><small class="eyebrow">${t("HOW IT WORKS", "كيف نعمل")}</small>
<h2>${t("One hotel. 42 kg.<br><em>Five decisions.</em>", "فندق واحد. ٤٢ كغ.<br><em>خمسة قرارات.</em>")}</h2></div>
<p>${t("Follow one surplus rescue from photos to confirmed handover. You approve the safety call and the final delivery. No sign-up · About 3 minutes.", "تابعوا إنقاذ فائض واحد من الصور إلى التسليم المؤكد. أنتم تعتمدون قرار السلامة والتسليم النهائي. دون تسجيل · نحو ٣ دقائق.")}
<br><a class="text-link" href="${appUrl}play">${t("Try the 3-minute simulated rescue", "جرّبوا محاكاة الإنقاذ في ٣ دقائق")} ${icon("arrow-right")}</a></p></div>
<div class="step-grid">${steps.map(([img, n, ic, h, p]) => `
<article class="step-card"><div class="card-img"><img src="${img}" loading="lazy" alt=""><span class="card-num">${n}</span></div>
<div class="card-body"><small>${t("STEP", "الخطوة")} ${n}</small><span class="card-icon">${icon(ic)}</span>
<h3>${h}</h3><p>${p}</p>
<a class="text-link" href="${appUrl}play">${t("Try this in the 3-minute rescue", "جرّبوها في إنقاذ ٣ دقائق")} ${icon("arrow-right")}</a></div></article>`).join("")}
</div></section>

<section id="agents">
<small class="eyebrow">${t("MEET THE SEVEN AGENTS", "تعرّفوا على الوكلاء السبعة")}</small>
<h2>${t("Each agent owns <em>one decision.</em>", "كل وكيل مسؤول عن <em>قرار واحد.</em>")}</h2>
<p class="agents-note">${t("Seven AI agents, each with one job. A supervisor approves the safety call and the final delivery — and every message stays in the decision history.", "سبعة وكلاء ذكاء اصطناعي، لكلٍّ مهمة واحدة. يعتمد مشرف قرار السلامة والتسليم النهائي — وتبقى كل رسالة في سجل القرارات.")}</p>
<div class="agent-list">${agents.map(([h, p]) => `<div><strong>${h}</strong><p>${p}</p></div>`).join("")}</div>
<p class="section-next"><a class="text-link light-link" href="${appUrl}play?mode=guided">${t("Meet them in the guided scenarios", "تعرّفوا عليهم في السيناريوهات الموجَّهة")} ${icon("arrow-right")}</a></p>
</section>

<section id="destinations">
<div class="sec-head light"><div><small class="eyebrow">${t("THREE DESTINATIONS", "ثلاث وجهات")}</small>
<h2>${t("One surplus, three destinations<br>towards <em>zero landfill.</em>", "فائض واحد، ثلاث وجهات<br>نحو <em>صفر مكبّات.</em>")}</h2></div>
<p>${t("People first, compost last. In the simulated rescue: 30 kg donated, 8 kg to the staff canteen, 4 kg composted — 42 of 42 kg confirmed.", "الناس أولاً، والتسميد آخراً. في محاكاة الإنقاذ: ٣٠ كغ تبرعاً، ٨ كغ لمقصف الموظفين، ٤ كغ تسميداً — ٤٢ من ٤٢ كغ مؤكدة.")}</p></div>
<div class="dest-grid">${dests.map(([img, tag, h, p, foot]) => `
<article class="dest-card"><div class="card-img"><img src="${img}" loading="lazy" alt=""><span class="dest-tag">${tag}</span></div>
<div class="card-body"><h3>${h}</h3><p>${p}</p><small class="dest-foot">● ${foot}</small></div></article>`).join('<span class="dest-arrow" aria-hidden="true">⇢</span>')}
</div>
<p class="section-next"><a class="text-link light-link" href="${appUrl}play">${t("See where the 42 kg went — try the 3-minute rescue", "شاهدوا أين ذهبت الـ٤٢ كغ — جرّبوا إنقاذ ٣ دقائق")} ${icon("arrow-right")}</a></p>
</section>

<section id="demo">
<div class="demo-copy"><small class="eyebrow">${t("SEE THE RESCUE", "شاهدوا الإنقاذ")}</small>
<h2>${t("Hotel Closing Time —<br>a <em>safety drill.</em>", "وقت إغلاق الفندق —<br><em>تمرين سلامة.</em>")}</h2>
<p>${t("The guided simulated rescue: one hotel, 42 kg, five decisions. Charity replies in English and Arabic are interpreted for capacity, timing and fridge space — and when a fridge is full, the plan adapts without ever changing the safety decision.", "محاكاة الإنقاذ الموجَّهة: فندق واحد، ٤٢ كغ، خمسة قرارات. تُفسَّر ردود الجمعيات بالإنجليزية والعربية من حيث السعة والتوقيت ومساحة الثلاجة — وعندما تمتلئ ثلاجة، تتكيّف الخطة دون أن يتغيّر قرار السلامة أبداً.")}</p>
<a class="pill dark" href="${appUrl}play">${t("Try the 3-minute rescue", "جرّبوا الإنقاذ في ٣ دقائق")} ${icon("arrow-right")}</a>
<ul class="ticks"><li>${icon("check")}${t("Five steps · Seven agents", "خمس خطوات · سبعة وكلاء")}</li>
<li>${icon("check")}${t("You approve safety + final delivery", "أنتم تعتمدون السلامة والتسليم النهائي")}</li>
<li>${icon("check")}${t("No sign-up", "دون تسجيل")}</li></ul>
<p><a class="text-link" href="${appUrl}play?mode=guided">${t("Or try the guided scenarios", "أو جرّبوا السيناريوهات الموجَّهة")} ${icon("arrow-right")}</a></p></div>

<div class="phone" role="img" aria-label="${t("Simulated rescue log: Arabic charity reply interpreted, plan adapted", "سجل إنقاذ تجريبي: تفسير رد جمعية بالعربية وتكييف الخطة")}">
<div class="phone-head"><span class="avatar">S</span><div><strong>${t("Rescue log", "سجل الإنقاذ")}</strong><small>${t("Simulated rescue", "محاكاة إنقاذ")}</small></div></div>
<div class="bubble in">${t("Charity A deciding on 22 kg…", "الجمعية أ تقرر بشأن ٢٢ كغ…")}</div>
<div class="bubble out" lang="ar" dir="rtl">آسفون، الثلاجة ممتلئة الليلة.</div>
<div class="bubble in"><strong>${t("Negotiation interprets: fridge full tonight.", "التفاوض يفسّر: الثلاجة ممتلئة الليلة.")}</strong><br>${t("Adapting — the plan must still add up.", "جارٍ التكييف — يجب أن تبقى الخطة متوازنة.")}</div>
<div class="bubble in">${t("Charity B takes 22 kg · AED 40 budget · replacement route · halal checked. Dairy stays out — safety decision unchanged.", "الجمعية ب تأخذ ٢٢ كغ · ميزانية ٤٠ درهماً · مسار بديل · تحقق من الحلال. الألبان تبقى خارجاً — قرار السلامة ثابت.")}</div>
</div>

<div class="dash" id="impact">
<div class="dash-head"><strong>${t("Impact Ledger", "سجل الأثر")}</strong>
<span class="sim-badge">${t("Simulated rescue", "محاكاة إنقاذ")}</span>
<a href="${appUrl}play">${t("See this ledger in the 3-minute rescue", "شاهدوا هذا السجل في إنقاذ ٣ دقائق")} ${icon("arrow-right")}</a></div>
<div class="dash-stats">
<div><small>${t("Kilograms confirmed", "كيلوغرامات مؤكدة")}</small><strong>42 / 42 kg</strong></div>
<div><small>${t("Donated to charities", "متبرع بها للجمعيات")}</small><strong>30 kg</strong></div>
<div><small>${t("Meal equivalents", "وجبات مكافئة")}</small><strong>75</strong></div>
<div><small>${t("Canteen + compost", "المقصف + التسميد")}</small><strong>8 + 4 kg</strong></div></div>
<div class="alloc" role="img" aria-label="${t("Allocation: 30 kg donated, 8 kg staff canteen, 4 kg compost", "التوزيع: ٣٠ كغ تبرعاً، ٨ كغ مقصف الموظفين، ٤ كغ تسميداً")}">
<span class="alloc-donated" style="flex:30">30</span><span class="alloc-canteen" style="flex:8">8</span><span class="alloc-compost" style="flex:4">4</span></div>
<div class="alloc-legend"><span>● ${t("Donated", "تبرع")}</span><span>● ${t("Staff canteen", "مقصف الموظفين")}</span><span>● ${t("Compost", "تسميد")}</span></div>
<div class="dash-foot"><span>${t("Only donated food counts as meal equivalents — 30 kg at 400 g each. Canteen and compost are recorded, and add no meals. Nothing counts until the destination scans the QR receipt.", "الطعام المتبرع به فقط يُحتسب وجبات مكافئة — ٣٠ كغ بواقع ٤٠٠ غرام لكل وجبة. المقصف والتسميد مسجّلان ولا يضيفان وجبات. ولا يُحتسب شيء قبل مسح الوجهة لإيصال QR.")}</span></div>
</div></section>

<section id="validation">
<small class="eyebrow">${t("INSIDE THE PROTOTYPE", "داخل النموذج")}</small>
<h2>${t("What the simulated rescue proves", "ما تثبته محاكاة الإنقاذ")}</h2>
<div class="proof-grid">
<article><strong>42 / 42 ${t("kg confirmed", "كغ مؤكدة")}</strong><p>${t("Simulated QR receipts confirm the allocation: 30 kg donated, 8 kg received by the staff canteen and 4 kg composted.", "تؤكد إيصالات QR التجريبية التوزيع: ٣٠ كغ تبرعاً، ٨ كغ استلمها مقصف الموظفين، ٤ كغ سُمّدت.")}</p></article>
<article><strong>${t("75 meal equivalents", "٧٥ وجبة مكافئة")}</strong><p>${t("Only the donated 30 kg counts, at 400 g per meal equivalent. The staff canteen and compost add no meals.", "تُحتسب التبرعات فقط، ٣٠ كغ بواقع ٤٠٠ غرام لكل وجبة مكافئة. مقصف الموظفين والتسميد لا يضيفان وجبات.")}</p></article>
<article><strong>${t("Next up · Field pilot", "الخطوة التالية · تجربة ميدانية")}</strong><p>${t("We’re inviting hotels and receiving partners to measure handoff time, missed pickups and confirmed weight in a pilot programme.", "ندعو الفنادق والشركاء المستلمين لقياس زمن التسليم والاستلامات الفائتة والوزن المؤكد في برنامج تجريبي.")}</p></article>
</div>
<div class="calc"><h3>${t("Impact calculator — estimate only", "حاسبة الأثر — تقدير فقط")}</h3>
<div class="inputs">${fields.map(([id, title, value, min, max]) => `<label>${title}<input type="number" id="${id}" min="${min}" max="${max}" value="${value}" step="${["cost", "kg"].includes(id) ? "0.01" : "1"}" required></label>`).join("")}</div>
<output></output><small>${t("Estimate only. Meal equivalents count only food that is donated, at 400 g per meal equivalent — surplus that goes to a staff canteen or compost adds no meals. Potential disposal savings exclude transport and handling.", "تقدير فقط. الوجبات المكافئة تُحتسب للطعام المتبرع به فقط، بواقع ٤٠٠ غرام لكل وجبة — الفائض الذاهب لمقصف الموظفين أو التسميد لا يضيف وجبات. الوفورات المحتملة لا تشمل النقل والمناولة.")}</small></div>
<p class="section-next"><a class="text-link" href="${appUrl}play">${t("See real numbers counted — try the 3-minute rescue", "شاهدوا أرقاماً تُحتسب فعلياً — جرّبوا إنقاذ ٣ دقائق")} ${icon("arrow-right")}</a></p>
</section>

<section id="partners">
<div class="sec-head"><div><small class="eyebrow">${t("FOR PARTNERS", "للشركاء")}</small>
<h2>${t("Built first for hotels that serve.", "مصمم أولاً للفنادق التي تقدّم الطعام.")}</h2>
<p>${t("Hotels and charities are where the rescue works today in simulation. Caterers and campuses are pilot audiences we explore through the pilot programme.", "الفنادق والجمعيات هي حيث يعمل الإنقاذ اليوم في المحاكاة. شركات التموين والجامعات جمهور تجريبي نستكشفه عبر البرنامج التجريبي.")}</p></div>
<button class="text-link pilot">${t("Pilot programme enquiry", "استفسار البرنامج التجريبي")} ${icon("arrow-right")}</button></div>
<div class="partner-grid">${partners.map(([img, ic, h, p]) => `
<article class="partner-card"><img src="${img}" loading="lazy" alt=""><div class="card-body">
<h3>${icon(ic)} ${h}</h3><p>${p}</p>
<button class="text-link pilot" data-context="${h}">${t("Ask about a pilot", "اسألوا عن تجربة")} ${icon("arrow-right")}</button></div></article>`).join("")}
</div>
</section>

<section id="about">
<div><small class="eyebrow">${t("ABOUT", "من نحن")}</small>
<h2>${t("Born in the UAE.<br><em>Built for the world.</em>", "انطلقنا من الإمارات.<br><em>لخدمة العالم.</em>")}</h2>
<p>${t("SaveEveryBite coordinates one surplus rescue at a time: seven agents identify, check safety item by item, match, adapt and confirm — to charities, a staff canteen or compost. A supervisor approves the safety call and the final delivery.", "تنسّق SaveEveryBite إنقاذ فائض واحد في كل مرة: سبعة وكلاء يعرّفون ويتحققون من السلامة صنفاً بصنف ويطابقون ويكيّفون ويؤكدون — إلى الجمعيات أو مقصف الموظفين أو التسميد. ويعتمد مشرف قرار السلامة والتسليم النهائي.")}</p>
<p><strong>${t("Built in the UAE · For hotels, charities and communities", "صُنع في الإمارات · للفنادق والجمعيات والمجتمعات")}</strong></p>
<p><a class="text-link light-link" href="${appUrl}play">${t("Start with the 3-minute rescue", "ابدأوا بإنقاذ ٣ دقائق")} ${icon("arrow-right")}</a></p></div>
</section>

<section class="cta">
<div><h2>${t("Join us — make <em>every bite count.</em>", "انضموا إلينا — لنجعل <em>كل قضمة تُحتسب.</em>")}</h2>
<p>${t("Enquire about our pilot programme. We’ll discuss setup, training and reporting with you.", "استفسروا عن برنامجنا التجريبي. سنناقش معكم الإعداد والتدريب والتقارير.")}</p>
${pilotBtn(t("Become a pilot partner", "كن شريكاً تجريبياً"))}
<small>${t("Pilot programme enquiry · Setup and reporting discussed with you", "استفسار برنامج تجريبي · نناقش معكم الإعداد والتقارير")}</small>
<p><a class="text-link" href="${appUrl}play">${t("Not ready? Try the 3-minute rescue first", "غير جاهزين؟ جرّبوا إنقاذ ٣ دقائق أولاً")} ${icon("arrow-right")}</a></p></div>
<img src="/market.webp" loading="lazy" alt="">
</section>

<footer>
<div class="foot-brand">${logo}<p>${t("Surplus food, rescued properly — wherever food is.", "طعام فائض يُنقَذ كما يجب — أينما كان الطعام.")}</p>
<p><a href="https://www.youtube.com/@saveeverybite" target="_blank" rel="noopener">YouTube ↗</a></p></div>
<nav class="foot-nav" aria-label="Footer">
<div><strong>${t("Start here", "ابدأوا هنا")}</strong><a href="${appUrl}play">${t("Try the 3-minute rescue", "جرّبوا إنقاذ ٣ دقائق")}</a><a href="${appUrl}play?mode=guided">${t("Guided scenarios", "السيناريوهات الموجَّهة")}</a><a href="${appUrl}">${t("Prototype dashboard", "لوحة النموذج")}</a><a href="https://youtu.be/ztD7mIDz-4g" target="_blank" rel="noopener">${t("Watch the 80-second film", "شاهدوا فيلم ٨٠ ثانية")}</a></div>
<div><strong>${t("Partners", "الشركاء")}</strong><a href="#partners">${t("Hotels", "الفنادق")}</a><a href="#partners">${t("Charities", "الجمعيات")}</a><a href="#partners">${t("Caterers — pilot audience", "شركات التموين — جمهور تجريبي")}</a><a href="#partners">${t("Campuses — pilot audience", "الجامعات — جمهور تجريبي")}</a></div>
<div><strong>${t("Company", "الشركة")}</strong><a href="#about">${t("About", "من نحن")}</a><a href="#how">${t("How it works", "كيف نعمل")}</a><button class="pilot foot-link">${t("Pilot enquiry", "استفسار تجريبي")}</button></div>
</nav>
<div class="foot-contact">
<a href="mailto:hello@saveeverybite.com">hello@saveeverybite.com</a>
<a href="https://saveeverybite.com">saveeverybite.com</a>
<a class="lang" href="${t("?ar", "./")}">${t("العربية", "English")}</a></div>
<small class="foot-legal">© 2026 SaveEveryBite · ${t("Every bite counts.", "كل قضمة تُحتسب.")} · ${t("Simulated rescue · No sign-up · About 3 minutes", "محاكاة إنقاذ · دون تسجيل · نحو ٣ دقائق")}</small>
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

createIcons({ icons: { ArrowRight, ArrowUpRight, Play, X, Menu, Heart, Leaf, ChefHat, Camera, ShieldCheck, Sparkles, Check, Building2, GraduationCap, Route, FileCheck, Users, MessageCircle } });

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
  frame.title = t("SaveEveryBite — Every Bite Counts", "SaveEveryBite — كل قضمة تُحتسب");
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
  $("#title").textContent = b.dataset.context
    ? t("Pilot enquiry — ", "استفسار تجريبي — ") + b.dataset.context
    : t("Let’s work together", "لنعمل معاً");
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
      t(["kg per month", "meal equivalents if donated", "AED potential savings"][i],
        ["كغ شهرياً", "وجبة مكافئة إن تُبرّع بها", "درهم وفورات محتملة"][i]) + "</div>").join("");
}
$(".inputs").oninput = calculate;
calculate();
