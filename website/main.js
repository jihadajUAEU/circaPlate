import {
  createIcons, ArrowRight, ArrowUpRight, Play, X, Menu,
  Heart, Leaf, ChefHat, Camera, ShieldCheck, Sparkles, Check,
  Building2, GraduationCap, Route, FileCheck, Users, MessageCircle, Sprout, Recycle,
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
  ["shield-check", t("Per-item safety decisions", "قرارات سلامة لكل صنف"), t("Missing evidence stays on hold", "الأدلة الناقصة تبقى قيد الاحتجاز")],
  ["message-circle", t("English and Arabic replies", "ردود بالإنجليزية والعربية"), t("Unclear replies are questioned, not guessed", "الردود غير الواضحة تُسأل ولا تُخمَّن")],
  ["file-check", t("50 kg accounted for", "٥٠ كغ مُحاسَبة"), t("30 donated · 8 resale · 8 farm feed · 4 compost", "٣٠ تبرعاً · ٨ إعادة بيع · ٨ علف مزرعة · ٤ تسميد")],
];
const steps = [
  ["/chef.webp", "01", "camera", t("Identify", "التعرّف"),
   t("Dubai Creekside Hotel, dinner service over, 45 minutes left. One chef, five sample photos, 50 kg: 38 kg vegetable rice, 8 kg vegetable trimmings and 4 kg dairy sauce on hold. Chef Ahmed confirms the rice — 38 kg, 65°C, covered for 1 hour — before 11:30. The dairy holding time is unknown, with no shared reading.", "فندق دبي كريكسايد، انتهت خدمة العشاء، تبقّت ٤٥ دقيقة. طاهٍ واحد، خمس صور تجريبية، ٥٠ كغ: ٣٨ كغ أرز خضار، ٨ كغ قصاصات خضار، ٤ كغ صلصة ألبان قيد الاحتجاز. يؤكد الشيف أحمد الأرز — ٣٨ كغ، ٦٥ درجة، مغطى لساعة — قبل ١١:٣٠. زمن حفظ الألبان غير معروف، دون قراءة مشتركة.")],
  ["/market.webp", "02", "shield-check", t("Check safety", "التحقق من السلامة"),
   t("Three separate decisions. The rice is eligible for your approval; the trimmings go to a separate farm review; the dairy sauce stays on hold because its time record is missing. Approve just the 38 kg of rice — the sauce stays out of donation and feed.", "ثلاثة قرارات منفصلة. الأرز مؤهل لاعتمادكم؛ والقصاصات لمراجعة مزرعة منفصلة؛ وصلصة الألبان تبقى قيد الاحتجاز لغياب سجل زمنها. اعتمدوا ٣٨ كغ أرز فقط — الصلصة تبقى خارج التبرع والعلف.")],
  ["/uae.webp", "03", "sparkles", t("Match", "المطابقة"),
   t("Can you place all 50 kg? The plan finds 30 kg for donation and 8 kg for resale. The staff canteen has already ordered 8 kg, Charity C has 8 kg reserved, and Charity A is awaiting a decision on 22 kg.", "هل يمكن توزيع الـ٥٠ كغ كلها؟ الخطة تجد ٣٠ كغ للتبرع و٨ كغ لإعادة البيع. مقصف الموظفين طلب ٨ كغ مسبقاً، والجمعية ج حجزت ٨ كغ، والجمعية أ تنتظر قراراً بشأن ٢٢ كغ.")],
  ["/dubai-540.webp", "04", "route", t("Adapt", "التكييف"),
   t("Charity A replies in English or Arabic — the sample reply says the fridge is full. Try full, take 7 kg, or unclear. With an AED 40 budget and the driver cancelled, the supervisor reviews the changed plan: move the 22 kg to Charity B or C, protect accepted reservations, and check vehicle price, minutes and budget. A dairy override is refused — the sauce stays out.", "ترد الجمعية أ بالإنجليزية أو العربية — الرد التجريبي يقول إن الثلاجة ممتلئة. جرّبوا ممتلئة، أو أخذ ٧ كغ، أو غير واضح. بميزانية ٤٠ درهماً وإلغاء السائق، يراجع المشرف الخطة المتغيّرة: نقل ٢٢ كغ إلى الجمعية ب أو ج، وحماية الحجوزات المقبولة، وفحص سعر المركبة والدقائق والميزانية. تجاوز الألبان مرفوض — الصلصة تبقى خارجاً.")],
  ["/donate.webp", "05", "check", t("Confirm", "التأكيد"),
   t("Charities confirm 30 kg. The reviewed farm feed (8 kg) and processor compost (4 kg) pass separate reviews. Then the final staff-canteen QR scan is simulated — 42 of 50 kg were confirmed before that final scan.", "تؤكد الجمعيات ٣٠ كغ. علف المزرعة المراجَعة (٨ كغ) وتسميد المعالج (٤ كغ) يجتازان مراجعتين منفصلتين. ثم تُحاكى مسحة QR النهائية لمقصف الموظفين — ٤٢ من ٥٠ كغ كانت مؤكدة قبل تلك المسحة النهائية.")],
];
const agents = [
  [t("Lead Agent", "الوكيل الرئيسي"), t("Coordinates the rescue and pauses for your approval", "ينسّق الإنقاذ ويتوقف لاعتمادكم")],
  [t("Food Recognition", "التعرّف على الطعام"), t("Links the sample photos to the kitchen record", "يربط الصور التجريبية بسجل المطبخ")],
  [t("Food Safety", "سلامة الغذاء"), t("Checks each item and keeps missing evidence on hold", "يفحص كل صنف ويُبقي الأدلة الناقصة قيد الاحتجاز")],
  [t("Matching", "المطابقة"), t("Finds available space and protects accepted offers", "يجد المساحة المتاحة ويحمي العروض المقبولة")],
  [t("Negotiation", "التفاوض"), t("Interprets English and Arabic replies, and asks when a reply is unclear", "يفسّر الردود بالإنجليزية والعربية، ويسأل عندما يكون الرد غير واضح")],
  [t("Delivery", "التوصيل"), t("Checks transport quotes against budget and deadline", "يفحص عروض النقل مقابل الميزانية والموعد النهائي")],
  [t("Recovery Agent", "وكيل الاسترداد"), t("Keeps animal feed and compost separate", "يُبقي علف الحيوان والتسميد منفصلين")],
];
const dests = [
  ["/donate.webp", t("01 — DONATION", "٠١ — تبرع"), t("Charity donation", "تبرع للجمعيات"),
   t("30 kg of approved rice is donated to charities. Only donated food counts towards meal equivalents.", "يُتبرع بـ٣٠ كغ أرز معتمد للجمعيات. الطعام المتبرع به فقط يُحتسب وجبات مكافئة."),
   t("30 kg donated · 75 meal equivalents", "٣٠ كغ تبرعاً · ٧٥ وجبة مكافئة")],
  ["/chef.webp", t("02 — RESALE", "٠٢ — إعادة بيع"), t("Staff canteen resale", "إعادة بيع لمقصف الموظفين"),
   t("The staff canteen already ordered 8 kg. Its receipt is the final simulated QR scan.", "طلب مقصف الموظفين ٨ كغ مسبقاً. إيصالها هو مسحة QR التجريبية النهائية."),
   t("8 kg resale · Adds no meal equivalents", "٨ كغ إعادة بيع · لا تضيف وجبات مكافئة")],
  ["/market.webp", t("03 — ANIMAL FEED", "٠٣ — علف حيوان"), t("Reviewed farm feed", "علف مزرعة مراجَعة"),
   t("8 kg of vegetable trimmings go to a reviewed farm as animal feed, after a separate review.", "تذهب ٨ كغ قصاصات خضار إلى مزرعة مراجَعة علفاً للحيوان، بعد مراجعة منفصلة."),
   t("8 kg farm feed · Adds no meal equivalents", "٨ كغ علف مزرعة · لا تضيف وجبات مكافئة")],
  ["/soil.webp", t("04 — COMPOST", "٠٤ — تسميد"), t("Processor compost", "تسميد المعالج"),
   t("The 4 kg dairy sauce on hold goes to a processor for compost, after a separate review — never donation or feed.", "تذهب صلصة الألبان المحتجزة ٤ كغ إلى معالج للتسميد، بعد مراجعة منفصلة — أبداً للتبرع أو العلف."),
   t("4 kg compost · Adds no meal equivalents", "٤ كغ تسميد · لا تضيف وجبات مكافئة")],
];
const partners = [
  ["/uae.webp", "building-2", t("Hotels — first", "الفنادق — أولاً"), t("The rescue starts at Dubai Creekside Hotel: sample photos, safety checked item by item, simulated receipts for all 50 kg.", "يبدأ الإنقاذ في فندق دبي كريكسايد: صور تجريبية، وسلامة تُفحص صنفاً بصنف، وإيصالات تجريبية للـ٥٠ كغ كلها.")],
  ["/donate.webp", "heart", t("Charities", "الجمعيات"), t("Receiving partners reply in English or Arabic — and unclear replies are questioned, not guessed.", "يرد الشركاء المستلمون بالإنجليزية أو العربية — والردود غير الواضحة تُسأل ولا تُخمَّن.")],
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

<section id="watch">
<div class="watch-copy"><small class="eyebrow">${t("WATCH THE RESCUE", "شاهدوا الإنقاذ")}</small>
<h2>${t("50 kg. 45 minutes.<br><em>Two minutes to watch.</em>", "٥٠ كغ. ٤٥ دقيقة.<br><em>دقيقتان للمشاهدة.</em>")}</h2>
<p>${t("See the full rescue: five photos, safety checked item by item, a charity reply in Arabic, a cancelled driver — and every kilogram placed. Simulated deliveries, real workflow.", "شاهدوا الإنقاذ كاملاً: خمس صور، وسلامة تُفحص صنفاً بصنف، ورد جمعية بالعربية، وسائق ألغى — وكل كيلوغرام في مكانه. تسليمات محاكاة، وسير عمل حقيقي.")}</p>
<a class="pill dark" href="${appUrl}play">${t("Play the 50 kg rescue", "العبوا إنقاذ الـ٥٠ كغ")} ${icon("arrow-right")}</a>
<small class="watch-note">${t("Sample photos · Simulated approvals and deliveries", "صور تجريبية · اعتمادات وتسليمات محاكاة")}</small></div>
<button class="watch-facade" type="button" aria-label="${t("Play the 2-minute SaveEveryBite demo video", "تشغيل فيديو عرض SaveEveryBite لمدة دقيقتين")}">
<img src="https://i.ytimg.com/vi/UP4WoaonA3I/maxresdefault.jpg" onerror="this.onerror=null;this.src='https://i.ytimg.com/vi/UP4WoaonA3I/hqdefault.jpg'" loading="lazy" alt="" width="1280" height="720">
<span class="watch-play">${icon("play")}</span>
<span class="watch-badge">${t("▶ 2 min demo", "▶ عرض دقيقتين")}</span>
</button>
</section>

<section id="how">
<div class="sec-head"><div><small class="eyebrow">${t("HOW IT WORKS", "كيف نعمل")}</small>
<h2>${t("Dubai Creekside Hotel. 50 kg.<br><em>Five decisions.</em>", "فندق دبي كريكسايد. ٥٠ كغ.<br><em>خمسة قرارات.</em>")}</h2></div>
<p>${t("Dinner service is over and 50 kg is left, with 45 minutes to place it. One chef, five sample photos, seven agents. You approve the safety call, and review the plan when a charity reply or the budget changes it. Simulated approvals and deliveries.", "انتهت خدمة العشاء وتبقّى ٥٠ كغ، مع ٤٥ دقيقة لتوزيعها. طاهٍ واحد، خمس صور تجريبية، سبعة وكلاء. تعتمدون قرار السلامة، وتراجعون الخطة عندما يغيّرها رد جمعية أو الميزانية. اعتمادات وتسليمات تجريبية.")}
<br><a class="text-link" href="${appUrl}play">${t("Play the 50 kg rescue", "العبوا إنقاذ الـ٥٠ كغ")} ${icon("arrow-right")}</a></p></div>
<div class="step-grid">${steps.map(([img, n, ic, h, p]) => `
<article class="step-card"><div class="card-img"><img src="${img}" loading="lazy" alt=""><span class="card-num">${n}</span></div>
<div class="card-body"><small>${t("STEP", "الخطوة")} ${n}</small><span class="card-icon">${icon(ic)}</span>
<h3>${h}</h3><p>${p}</p>
<a class="text-link" href="${appUrl}play">${t("Try this in the rescue", "جرّبوها في الإنقاذ")} ${icon("arrow-right")}</a></div></article>`).join("")}
</div></section>

<section id="agents">
<small class="eyebrow">${t("MEET THE SEVEN AGENTS", "تعرّفوا على الوكلاء السبعة")}</small>
<h2>${t("Each agent owns <em>one decision.</em>", "كل وكيل مسؤول عن <em>قرار واحد.</em>")}</h2>
<p class="agents-note">${t("Seven AI agents, each with one job. You approve the safety call and review the plan when a charity reply or the budget changes it.", "سبعة وكلاء ذكاء اصطناعي، لكلٍّ مهمة واحدة. تعتمدون قرار السلامة وتراجعون الخطة عندما يغيّرها رد جمعية أو الميزانية.")}</p>
<div class="agent-list">${agents.map(([h, p]) => `<div><strong>${h}</strong><p>${p}</p></div>`).join("")}</div>
<p class="section-next"><a class="text-link light-link" href="${appUrl}play?mode=guided">${t("Meet them in the guided scenarios", "تعرّفوا عليهم في السيناريوهات الموجَّهة")} ${icon("arrow-right")}</a></p>
</section>

<section id="destinations">
<div class="sec-head light"><div><small class="eyebrow">${t("FOUR ROUTES", "أربعة مسارات")}</small>
<h2>${t("One surplus, four routes.<br><em>Every kilogram placed.</em>", "فائض واحد، أربعة مسارات.<br><em>كل كيلوغرام في مكانه.</em>")}</h2></div>
<p>${t("People first, compost last. In the simulated rescue all 50 kg is accounted for: 30 kg donated, 8 kg staff-canteen resale, 8 kg reviewed farm feed and 4 kg processor compost.", "الناس أولاً، والتسميد آخراً. في محاكاة الإنقاذ الـ٥٠ كغ كلها مُحاسَبة: ٣٠ كغ تبرعاً، ٨ كغ إعادة بيع لمقصف الموظفين، ٨ كغ علف مزرعة مراجَعة، ٤ كغ تسميد معالج.")}</p></div>
<div class="dest-grid">${dests.map(([img, tag, h, p, foot]) => `
<article class="dest-card"><div class="card-img"><img src="${img}" loading="lazy" alt=""><span class="dest-tag">${tag}</span></div>
<div class="card-body"><h3>${h}</h3><p>${p}</p><small class="dest-foot">● ${foot}</small></div></article>`).join('<span class="dest-arrow" aria-hidden="true">⇢</span>')}
</div>
<p class="section-next"><a class="text-link light-link" href="${appUrl}play">${t("See where the 50 kg went — play the rescue", "شاهدوا أين ذهبت الـ٥٠ كغ — العبوا الإنقاذ")} ${icon("arrow-right")}</a></p>
</section>

<section id="demo">
<div class="demo-copy"><small class="eyebrow">${t("SEE THE RESCUE", "شاهدوا الإنقاذ")}</small>
<h2>${t("Dubai Creekside Hotel:<br><em>50 kg, 45 minutes.</em>", "فندق دبي كريكسايد:<br><em>٥٠ كغ، ٤٥ دقيقة.</em>")}</h2>
<p>${t("Dinner service is over. Can you place all 50 kg? Chef Ahmed confirms the rice before 11:30, you approve just the 38 kg, then a charity reply and an AED 40 budget change the plan. Sample photos, simulated approvals and deliveries — illustrative, no real deliveries.", "انتهت خدمة العشاء. هل يمكن توزيع الـ٥٠ كغ كلها؟ يؤكد الشيف أحمد الأرز قبل ١١:٣٠، تعتمدون ٣٨ كغ فقط، ثم يغيّر رد جمعية وميزانية ٤٠ درهماً الخطة. صور تجريبية واعتمادات وتسليمات محاكاة — توضيحية، دون تسليمات حقيقية.")}</p>
<a class="pill dark" href="${appUrl}play">${t("Play the 50 kg rescue", "العبوا إنقاذ الـ٥٠ كغ")} ${icon("arrow-right")}</a>
<ul class="ticks"><li>${icon("check")}${t("Five steps · Seven agents", "خمس خطوات · سبعة وكلاء")}</li>
<li>${icon("check")}${t("You approve safety and review plan changes", "تعتمدون السلامة وتراجعون تغيّرات الخطة")}</li>
<li>${icon("check")}${t("Guided scenarios are separate practice", "السيناريوهات الموجَّهة تدريب منفصل")}</li></ul>
<p><a class="text-link" href="${appUrl}play?mode=guided">${t("Practice in the guided scenarios", "تدرّبوا في السيناريوهات الموجَّهة")} ${icon("arrow-right")}</a></p></div>

<div class="phone" role="img" aria-label="${t("Simulated rescue log: charity reply interpreted, plan adapted within budget", "سجل إنقاذ تجريبي: تفسير رد جمعية وتكييف الخطة ضمن الميزانية")}">
<div class="phone-head"><span class="avatar">S</span><div><strong>${t("Rescue log", "سجل الإنقاذ")}</strong><small>${t("Simulated rescue · Sample photos", "محاكاة إنقاذ · صور تجريبية")}</small></div></div>
<div class="bubble in">${t("Charity A awaiting a decision on 22 kg…", "الجمعية أ تنتظر قراراً بشأن ٢٢ كغ…")}</div>
<div class="bubble out" lang="ar" dir="rtl">آسفون، الثلاجة ممتلئة الليلة.</div>
<div class="bubble in"><strong>${t("Negotiation interprets: fridge full tonight.", "التفاوض يفسّر: الثلاجة ممتلئة الليلة.")}</strong><br>${t("Supervisor reviews the changed plan.", "يراجع المشرف الخطة المتغيّرة.")}</div>
<div class="bubble in">${t("Move 22 kg to Charity B or C · AED 40 budget · driver cancelled · reservations protected. Dairy sauce stays out — override refused.", "نقل ٢٢ كغ إلى الجمعية ب أو ج · ميزانية ٤٠ درهماً · السائق ألغى · الحجوزات محمية. صلصة الألبان تبقى خارجاً — التجاوز مرفوض.")}</div>
</div>

<div class="dash" id="impact">
<div class="dash-head"><strong>${t("Simulated receipts", "إيصالات تجريبية")}</strong>
<span class="sim-badge">${t("Illustrative · No real deliveries", "توضيحي · دون تسليمات حقيقية")}</span>
<a href="${appUrl}play">${t("See these receipts in the rescue", "شاهدوا هذه الإيصالات في الإنقاذ")} ${icon("arrow-right")}</a></div>
<div class="dash-stats">
<div><small>${t("Kilograms accounted for", "كيلوغرامات مُحاسَبة")}</small><strong>50 / 50 kg</strong></div>
<div><small>${t("Donated to charities", "متبرع بها للجمعيات")}</small><strong>30 kg</strong></div>
<div><small>${t("Meal equivalents", "وجبات مكافئة")}</small><strong>75</strong></div>
<div><small>${t("Resale + farm + compost", "إعادة بيع + مزرعة + تسميد")}</small><strong>8 + 8 + 4 kg</strong></div></div>
<div class="alloc" role="img" aria-label="${t("Allocation: 30 kg donated, 8 kg staff canteen resale, 8 kg reviewed farm feed, 4 kg processor compost", "التوزيع: ٣٠ كغ تبرعاً، ٨ كغ إعادة بيع لمقصف الموظفين، ٨ كغ علف مزرعة مراجَعة، ٤ كغ تسميد معالج")}">
<span class="alloc-donated" style="flex:30">30</span><span class="alloc-canteen" style="flex:8">8</span><span class="alloc-farm" style="flex:8">8</span><span class="alloc-compost" style="flex:4">4</span></div>
<div class="alloc-legend"><span>● ${t("Donated", "تبرع")}</span><span>● ${t("Staff canteen resale", "إعادة بيع مقصف الموظفين")}</span><span>● ${t("Reviewed farm feed", "علف مزرعة مراجَعة")}</span><span>● ${t("Processor compost", "تسميد المعالج")}</span></div>
<div class="dash-foot"><span>${t("Only donated food counts as meal equivalents — 30 kg at 400 g each. Resale, farm feed and compost are recorded, and add no meals. 42 of 50 kg were confirmed before the final staff-canteen QR scan.", "الطعام المتبرع به فقط يُحتسب وجبات مكافئة — ٣٠ كغ بواقع ٤٠٠ غرام لكل وجبة. إعادة البيع وعلف المزرعة والتسميد مسجّلة ولا تضيف وجبات. ٤٢ من ٥٠ كغ كانت مؤكدة قبل مسحة QR النهائية لمقصف الموظفين.")}</span></div>
</div></section>

<section id="validation">
<small class="eyebrow">${t("INSIDE THE PROTOTYPE", "داخل النموذج")}</small>
<h2>${t("What the simulated rescue proves", "ما تثبته محاكاة الإنقاذ")}</h2>
<div class="proof-grid">
<article><strong>50 / 50 ${t("kg accounted for", "كغ مُحاسَبة")}</strong><p>${t("Simulated receipts account for all 50 kg: 30 kg donated, 8 kg staff-canteen resale, 8 kg reviewed farm feed and 4 kg processor compost.", "الإيصالات التجريبية تُحاسب الـ٥٠ كغ كلها: ٣٠ كغ تبرعاً، ٨ كغ إعادة بيع لمقصف الموظفين، ٨ كغ علف مزرعة مراجَعة، ٤ كغ تسميد معالج.")}</p></article>
<article><strong>${t("75 meal equivalents", "٧٥ وجبة مكافئة")}</strong><p>${t("Only the donated 30 kg counts, at 400 g per meal equivalent. Resale, farm feed and compost add no meals.", "تُحتسب التبرعات فقط، ٣٠ كغ بواقع ٤٠٠ غرام لكل وجبة مكافئة. إعادة البيع وعلف المزرعة والتسميد لا تضيف وجبات.")}</p></article>
<article><strong>${t("Next up · Field pilot", "الخطوة التالية · تجربة ميدانية")}</strong><p>${t("We’re inviting hotels and receiving partners to measure handoff time, missed pickups and confirmed weight in a pilot programme.", "ندعو الفنادق والشركاء المستلمين لقياس زمن التسليم والاستلامات الفائتة والوزن المؤكد في برنامج تجريبي.")}</p></article>
</div>
<div class="calc"><h3>${t("Impact calculator — estimate only", "حاسبة الأثر — تقدير فقط")}</h3>
<div class="inputs">${fields.map(([id, title, value, min, max]) => `<label>${title}<input type="number" id="${id}" min="${min}" max="${max}" value="${value}" step="${["cost", "kg"].includes(id) ? "0.01" : "1"}" required></label>`).join("")}</div>
<output></output><small>${t("Estimate only. Meal equivalents count only food that is donated, at 400 g per meal equivalent — resale, farm feed and compost add no meals. Potential disposal savings exclude transport and handling.", "تقدير فقط. الوجبات المكافئة تُحتسب للطعام المتبرع به فقط، بواقع ٤٠٠ غرام لكل وجبة — إعادة البيع وعلف المزرعة والتسميد لا تضيف وجبات. الوفورات المحتملة لا تشمل النقل والمناولة.")}</small></div>
<p class="section-next"><a class="text-link" href="${appUrl}play">${t("See the 50 kg counted — play the rescue", "شاهدوا احتساب الـ٥٠ كغ — العبوا الإنقاذ")} ${icon("arrow-right")}</a></p>
</section>

<section id="partners">
<div class="sec-head"><div><small class="eyebrow">${t("FOR PARTNERS", "للشركاء")}</small>
<h2>${t("Built first for hotels that serve.", "مصمم أولاً للفنادق التي تقدّم الطعام.")}</h2>
<p>${t("Hotels and charities are where the simulated rescue works today. Caterers and campuses are pilot audiences we explore through the pilot programme. Guided scenarios — Unexpected Rejection, Hotel Closing Time, Circular Recovery and English/Arabic replies — are separate practice.", "الفنادق والجمعيات هي حيث يعمل الإنقاذ التجريبي اليوم. شركات التموين والجامعات جمهور تجريبي نستكشفه عبر البرنامج التجريبي. السيناريوهات الموجَّهة — الرفض غير المتوقع، وقت إغلاق الفندق، الاسترداد الدائري، والردود بالإنجليزية والعربية — تدريب منفصل.")}</p></div>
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
<p>${t("SaveEveryBite coordinates one surplus rescue at a time: seven agents identify, check safety item by item, match, adapt and confirm — charity donation, staff-canteen resale, reviewed farm feed and processor compost. You approve the safety call and review plan changes.", "تنسّق SaveEveryBite إنقاذ فائض واحد في كل مرة: سبعة وكلاء يعرّفون ويتحققون من السلامة صنفاً بصنف ويطابقون ويكيّفون ويؤكدون — تبرع للجمعيات، إعادة بيع لمقصف الموظفين، علف مزرعة مراجَعة، وتسميد معالج. تعتمدون قرار السلامة وتراجعون تغيّرات الخطة.")}</p>
<p><strong>${t("Built in the UAE · For hotels, charities and communities", "صُنع في الإمارات · للفنادق والجمعيات والمجتمعات")}</strong></p>
<p><a class="text-link light-link" href="${appUrl}play">${t("Start with the 50 kg rescue", "ابدأوا بإنقاذ الـ٥٠ كغ")} ${icon("arrow-right")}</a></p></div>
</section>

<section class="cta">
<div><h2>${t("Join us — make <em>every bite count.</em>", "انضموا إلينا — لنجعل <em>كل قضمة تُحتسب.</em>")}</h2>
<p>${t("Enquire about our pilot programme. We’ll discuss setup, training and reporting with you.", "استفسروا عن برنامجنا التجريبي. سنناقش معكم الإعداد والتدريب والتقارير.")}</p>
${pilotBtn(t("Become a pilot partner", "كن شريكاً تجريبياً"))}
<small>${t("Pilot programme enquiry · Setup and reporting discussed with you", "استفسار برنامج تجريبي · نناقش معكم الإعداد والتقارير")}</small>
<p><a class="text-link" href="${appUrl}play">${t("Not ready? Play the 50 kg rescue first", "غير جاهزين؟ العبوا إنقاذ الـ٥٠ كغ أولاً")} ${icon("arrow-right")}</a></p></div>
<img src="/market.webp" loading="lazy" alt="">
</section>

<footer>
<div class="foot-brand">${logo}<p>${t("Surplus food, rescued properly — wherever food is.", "طعام فائض يُنقَذ كما يجب — أينما كان الطعام.")}</p>
<p><a href="https://www.youtube.com/@saveeverybite" target="_blank" rel="noopener">YouTube ↗</a></p></div>
<nav class="foot-nav" aria-label="Footer">
<div><strong>${t("Start here", "ابدأوا هنا")}</strong><a href="${appUrl}play">${t("Play the 50 kg rescue", "العبوا إنقاذ الـ٥٠ كغ")}</a><a href="${appUrl}play?mode=guided">${t("Guided scenarios", "السيناريوهات الموجَّهة")}</a><a href="${appUrl}">${t("Prototype dashboard", "لوحة النموذج")}</a><a href="https://youtu.be/ztD7mIDz-4g" target="_blank" rel="noopener">${t("Watch the 80-second film", "شاهدوا فيلم ٨٠ ثانية")}</a></div>
<div><strong>${t("Partners", "الشركاء")}</strong><a href="#partners">${t("Hotels", "الفنادق")}</a><a href="#partners">${t("Charities", "الجمعيات")}</a><a href="#partners">${t("Caterers — pilot audience", "شركات التموين — جمهور تجريبي")}</a><a href="#partners">${t("Campuses — pilot audience", "الجامعات — جمهور تجريبي")}</a></div>
<div><strong>${t("Company", "الشركة")}</strong><a href="#about">${t("About", "من نحن")}</a><a href="#how">${t("How it works", "كيف نعمل")}</a><button class="pilot foot-link">${t("Pilot enquiry", "استفسار تجريبي")}</button></div>
</nav>
<div class="foot-contact">
<a href="mailto:hello@saveeverybite.com">hello@saveeverybite.com</a>
<a href="https://saveeverybite.com">saveeverybite.com</a>
<a class="lang" href="${t("?ar", "./")}">${t("العربية", "English")}</a></div>
<small class="foot-legal">© 2026 SaveEveryBite · ${t("Every bite counts.", "كل قضمة تُحتسب.")} · ${t("Sample photos · Simulated approvals and deliveries · Illustrative", "صور تجريبية · اعتمادات وتسليمات محاكاة · توضيحي")}</small>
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

createIcons({ icons: { ArrowRight, ArrowUpRight, Play, X, Menu, Heart, Leaf, ChefHat, Camera, ShieldCheck, Sparkles, Check, Building2, GraduationCap, Route, FileCheck, Users, MessageCircle, Sprout, Recycle } });

const heroLoop = $(".hero-loop");
if (heroLoop && (matchMedia("(prefers-reduced-motion: reduce)").matches || navigator.connection?.saveData)) {
  heroLoop.removeAttribute("autoplay");
  heroLoop.pause();
} else if (heroLoop) {
  heroLoop.play().catch(() => {});
}
// Watch film: YouTube replaces the hero background; close returns to the loop.
document.querySelectorAll(".watch-film").forEach((btn) => {
  btn.onclick = () => {
    const home = $("#home"), frameWrap = $(".video-frame");
    if (!home || !frameWrap || home.classList.contains("film-playing")) return;
    const frame = document.createElement("iframe");
    frame.src = "https://www.youtube-nocookie.com/embed/ztD7mIDz-4g?autoplay=1&rel=0";
    frame.title = t("SaveEveryBite — Every Bite Counts", "SaveEveryBite — كل قضمة تُحتسب");
    frame.allow = "accelerometer; autoplay; encrypted-media; picture-in-picture";
    frame.allowFullscreen = true;
    const close = document.createElement("button");
    close.type = "button";
    close.className = "film-close";
    close.textContent = t("✕ Back to the rescue", "✕ عودة إلى الإنقاذ");
    close.setAttribute("aria-label", t("Close film and return to hero", "إغلاق الفيلم والعودة"));
    const stop = () => {
      frame.remove(); close.remove();
      home.classList.remove("film-playing");
      frameWrap.setAttribute("aria-hidden", "true");
      if (heroLoop && !matchMedia("(prefers-reduced-motion: reduce)").matches && !navigator.connection?.saveData)
        heroLoop.play().catch(() => {});
      btn.focus();
    };
    close.onclick = stop;
    frameWrap.removeAttribute("aria-hidden");
    frameWrap.append(frame);
    home.append(close);
    home.classList.add("film-playing");
    heroLoop?.pause();
    close.focus();
  };
});
// Watch the rescue: click-to-play YouTube facade (no iframe until clicked).
const watchFacade = $(".watch-facade");
if (watchFacade) {
  watchFacade.onclick = () => {
    const frame = document.createElement("iframe");
    frame.src = "https://www.youtube-nocookie.com/embed/UP4WoaonA3I?autoplay=1&rel=0";
    frame.title = t("SaveEveryBite demo — 50 kg rescue in 2 minutes", "عرض SaveEveryBite — إنقاذ ٥٠ كغ في دقيقتين");
    frame.allow = "accelerometer; autoplay; encrypted-media; picture-in-picture";
    frame.allowFullscreen = true;
    frame.className = "watch-frame";
    watchFacade.replaceWith(frame);
    frame.focus();
  };
}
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
