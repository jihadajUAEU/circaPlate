const locations=[
  ["shelter-a","Shelter A","ملجأ أ",40],
  ["shelter-b","Shelter B","ملجأ ب",114],
  ["shelter-c","Shelter C","ملجأ ج",188],
  ["b2b-canteen-1","Canteen","المقصف",262],
  ["compost-1","Processor","المعالج",336],
];
export function RouteBoard({batch,index,t,response,total=42,explanation}){
  const farm=["demo-farm","Farm","المزرعة"];
  const nodes=total===42?locations:total===8?[[...farm,120],[...locations[4].slice(0,3),260]]:
    [...locations.slice(0,4),farm,locations[4]].map(([id,en,ar],i)=>[id,en,ar,34+i*62]);
  const explanations=[
    ["Follow a 42 kg kitchen surplus through safety checks, assignment and handoff.","تتبّع ٤٢ كغ من المطبخ إلى المستلم."],
    ["Two items enter review. The safety rules check each item independently.","يفحص النظام كل صنف على حدة."],
    ["Dairy lacks a verified reading. It needs kitchen confirmation and cannot be released.","الألبان تحتاج إلى قياس مؤكد قبل الإفراج."],
    ["The Matching Agent reserved 22 kg at A and 16 kg at B, covering all eligible rice with charities.","حجز المخطط ٢٢ كغ في أ و١٦ كغ في ب لتوزيع الأرز على الجمعيات."],
    ["A lost capacity. C takes 14 kg. The remaining 8 kg goes to a buyer because resale is permitted. B keeps its 16 kg.","امتلأ أ. يستلم ج ١٤ كغ ويشتري المقصف ٨ كغ لسماح إعادة البيع. تبقى حصة ب ١٦ كغ."],
    ["Partners confirmed their allocations. No receipt has been counted yet.","أكد المستلمون الحصص ولم يسجل الاستلام بعد."],
    ["Each accepted allocation now has a transport booking and separate handoff codes.","لكل حصة حجز نقل ورموز تسليم مستقلة."],
    ["Pickup is recorded. Impact waits for the receiving partners to confirm weight.","تم الجمع وبانتظار تأكيد الوزن من المستلمين."],
    ["30 kg donated and 8 kg sold. The 4 kg dairy hold remains outside the confirmed total.","تم التبرع بـ٣٠ كغ وبيع ٨ كغ وتبقى ٤ كغ ألبان معلقة."],
    ["The kitchen reports expired dairy. A simulated reviewer restricts it to Tier 3. An offer is still worth zero confirmed kg.","أبلغ المطبخ عن انتهاء الصلاحية. خصص المراجع الألبان للمعالجة فقط ولا يحتسب العرض قبل الاستلام."],
    ["The processor confirmed 4 kg. All 42 kg now have receipts. Only donated rice counts toward meals.","أكد المعالج استلام ٤ كغ واكتملت إيصالات ٤٢ كغ. يُحتسب الأرز المتبرع به وحده ضمن الوجبات."]
  ];
  if(response==="take_all")explanations[4]=["A accepts 22 kg. B keeps 16 kg. Both shelters cover the rice, so no sale is needed.","قبل أ ٢٢ كغ وتبقى حصة ب ١٦ كغ ولا حاجة للبيع."];
  if(response==="take_ten")explanations[4]=["A can store only 10 kg. C takes the remaining 12 kg. B keeps its 16 kg.","يستوعب أ ١٠ كغ فقط. انتقلت ١٢ كغ إلى ج وبقيت حصة ب ١٦ كغ."];
  if(response && response!=="reroute")explanations[8]=["Shelters received all 38 kg of rice. The 4 kg of dairy still needs a decision.","استلمت الملاجئ ٣٨ كغ من الأرز وتبقى ٤ كغ من الألبان للمراجعة."];
  return <section className="route-board">
    <div className="bar"><b>{t("Dubai · Route simulation","دبي · محاكاة المسارات")}</b><small>{t("Shelters are charity kitchens","الملاجئ مطابخ خيرية")}</small></div>
    <svg viewBox="0 0 580 380" aria-hidden="true" direction="ltr">
      <defs><pattern id="city" width="78" height="62" patternTransform="rotate(-24)" patternUnits="userSpaceOnUse">
        <rect width="74" height="58" rx="6" fill="#e5ebdd" opacity=".09"/>
        <path d="M34 0V58M0 32H74" stroke="#27342b" strokeWidth="3"/>
      </pattern></defs>
      <rect width="580" height="380" fill="url(#city)"/>
      <path d="M-20 92Q116 18 246 151T612 231" fill="none" stroke="#455d46" strokeWidth="28"/>
      <path d="M260 -20L236 114L300 235L236 400M-20 301L253 273L609 50" stroke="#819485" strokeWidth="6" opacity=".5" fill="none"/>
      {nodes.map(([id,en,ar,y])=>{
        const matches=batch?.legs.filter(l=>l.partner===id && l.status!=="cancelled")||[];
        const l=matches[0];
        const full=response==="reroute" && id==="shelter-a";
        const color=l?.status==="received"?(id==="demo-farm"?"#c4b6dd":id==="compost-1"?"#deac83":id==="b2b-canteen-1"?"#e6d197":"#b8d99d"):full?"#ffbca8":l?"#d0dfba":"#b7c5bc";
        return <g key={id}>
          <path className={l?"moving-route":""} d={"M130 190 C255 190 245 "+y+" 373 "+y} fill="none" stroke={color} strokeWidth={l?5:2} opacity={l?1:full?.55:.22}/>
          <circle cx="373" cy={y} r="11" fill={color} stroke="#233127" strokeWidth="4"/>
          <rect x="390" y={y-31} width="178" height="62" rx="12" fill="#222e27" stroke={color}/>
          <text x="479" textAnchor="middle" y={y-4} fill="white" fontSize="19" fontWeight="600">{t(en,ar)}</text>
          <text x="479" textAnchor="middle" y={y+19} fill={color} fontSize="18">{full?t("Full","ممتلئ"):l?matches.flatMap(leg=>Object.values(leg.split)).reduce((a,g)=>a+g,0)/1000+t(" kg"," كغ"):"—"}</text>
        </g>
      })}
      <rect x="12" y="143" width="155" height="94" rx="15" fill="#51694b" stroke="#c6d5bf"/>
      <text x="90" y="180" textAnchor="middle" fill="white" fontWeight="600" fontSize="21">{t("Kitchen","المطبخ")}</text>
      <text x="90" y="210" textAnchor="middle" fill="white" fontSize="20">{total+t(" kg"," كغ")}</text>
    </svg>
    <p>{total===8?explanation||t("A farm and a lot need separate reviews.","للمزرعة والدفعة مراجعتان منفصلتان."):
      total===50 && index<3?t("Three separate lots. Only rice enters the shelter plan. Produce and dairy need independent reviews.","ثلاث دفعات. الأرز للملاجئ والخضار والألبان لمراجعتين منفصلتين."):
      total===50 && index>=8?(index===8?t("38 kg received. The farm decision concerns only the 8 kg of produce.","تم استلام ٣٨ كغ. قرار المزرعة يشمل ٨ كغ خضار فقط."):explanation):t(...explanations[index])}</p>
  </section>
}
