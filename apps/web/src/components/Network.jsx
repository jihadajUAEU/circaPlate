"use client";
import {Button} from "./ui/button";
import {useState, useEffect, useRef} from "react";
import {foodLabel} from "./foodLabels";
import {MapPin} from "lucide-react";
import {Badge, kg, money, status, post} from "./workspaceApi";

const pinColors=["#74786f","#405831","#48677a","#975322","#775387"];
function addRoadMap(L, map, show) {
  show("loading");
  const ready=()=>{clearTimeout(timeout);clearTimeout(limit);show("")};
  const timeout=setTimeout(fallback,6000);
  let limit;
  const tiles = L.tileLayer("/api/maps/tile/{z}/{x}/{y}", {maxZoom: 19});
  let pending, credit, stopped = false;
  function fallback() {
    if (stopped) return;
    stopped = true;
    clearTimeout(timeout);
    limit=setTimeout(()=>show("failed"),6000);
    pending?.abort();
    tiles.remove();
    if (credit) map.attributionControl.removeAttribution(credit);
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: '<a href="https://www.openstreetmap.org/copyright">© OpenStreetMap contributors</a>',
    }).once("load",ready).addTo(map);
  }
  async function refresh() {
    if (stopped) return;
    pending?.abort();
    const {signal} = pending = new AbortController();
    const b = map.getBounds();
    const query = new URLSearchParams({z: map.getZoom(), west: b.getWest(), east: b.getEast(),
      south: b.getSouth(), north: b.getNorth()});
    try {
      const response = await fetch("/api/maps/credits?" + query, {signal});
      const data = await response.json();
      if (signal.aborted) return;
      if (!data.credit) return fallback();
      const label = document.createElement("span");
      label.textContent = "Microsoft Azure Maps · " + data.credit;
      if (credit) map.attributionControl.removeAttribution(credit);
      credit = label.innerHTML;
      map.attributionControl.addAttribution(credit);
      if (!map.hasLayer(tiles)) tiles.addTo(map);
    } catch {
      if (!signal.aborted) fallback();
    }
  }
  tiles.once("load",()=>{if(!stopped)ready()}).once("tileerror", fallback);
  map.on("moveend", refresh);
  map.once("unload", () => { clearTimeout(limit); clearTimeout(timeout); stopped = true; pending?.abort(); });
  refresh();
}

function DriveEstimate({origin, destination, t}) {
  const [estimate, setEstimate] = useState(null);
  async function check() {
    setEstimate("loading");
    const point = ({lat, lng}) => ({lat, lng});
    try {
      setEstimate(await post("maps/drive", {origin: point(origin), destination: point(destination)}));
    } catch { setEstimate({seconds: null}); }
  }
  return <div>
    <Button type="button" disabled={estimate === "loading"} onClick={check}>
      {t("Drive from", "القيادة من")} {origin.name}
    </Button>
    <small aria-live="polite">{estimate === "loading" ? "…" : estimate && (estimate.seconds == null
      ? t("Live estimate unavailable", "التقدير المباشر غير متاح")
      : `Azure Maps · ${(estimate.meters / 1000).toFixed(1)} ${t("km", "كم")} · ${Math.ceil(estimate.seconds / 60)} ${t("min", "دقيقة")}`)}</small>
  </div>;
}

const COMMON_ALLERGENS = ["milk", "gluten", "nuts", "eggs", "soy", "fish", "shellfish", "sesame"];

export function MapLegend({t}){
  return <div className="legend">{[t("Unavailable","غير متاح"),t("Donation","تبرع"),t("Resale","بيع"),t("Compost","تسميد"),t("Feed review","مراجعة العلف")].map((name,i)=><span key={name}><i style={{background:pinColors[i]}}/>{name}</span>)}</div>;
}

export function Locations({nodes, center, picking, pin, onPick}) {
  const [state,show]=useState("loading");
  const root = useRef();
  const pinRef = useRef(null);
  const mapRef = useRef(null);
  const sites = JSON.stringify(nodes.map(({name, lat, lng, state, tier, kind}) => ({name, lat, lng, state, tier, kind})));

  useEffect(() => {
    let closed = false;
    import("leaflet").then(({default: L}) => {
      if (closed || !root.current) return;
      const map = L.map(root.current, {maxZoom: 19, scrollWheelZoom: false, zoomAnimation: false, fadeAnimation: false}).setView(center, 11);
      mapRef.current = map;
      const nodes = JSON.parse(sites);
      const markers=L.layerGroup().addTo(map);
      function renderSites(){
        markers.clearLayers();
        // Group in screen pixels so pins separate as the user zooms in.
        const groups=[];
        for(const site of nodes){
          const point=map.latLngToLayerPoint([site.lat,site.lng]);
          const nearby=groups.find(g=>g.point.distanceTo(point)<36);
          if(nearby)nearby.sites.push(site);
          else groups.push({point,sites:[site]});
        }
        for(const {sites} of groups){
          const n=sites[0],multiple=sites.length>1;
          const color=multiple?"#23382a":n.state!=="available"?pinColors[0]:pinColors[n.kind==="farm"?4:n.tier]||pinColors[0];
          const size=multiple?32:20;
          const icon=L.divIcon({className:"recipient-pin",iconSize:[size,size],
            html:'<span style="background:'+color+'">'+(multiple?sites.length:"")+'</span>'});
          const label=document.createElement("div");
          label.className="map-sites";
          const t=(en,ar)=>document.documentElement.lang==="ar"?ar:en;
          if(multiple && map.getZoom()<map.getMaxZoom()){
            const zoom=document.createElement("button");
            zoom.textContent=t("Zoom in","تكبير");
            zoom.onclick=()=>{map.closePopup();map.setView([n.lat,n.lng],Math.min(map.getMaxZoom(),map.getZoom()+2))};
            label.append(zoom);
          }
          for(const site of sites){
            const row=document.createElement("p");
            row.textContent=site.name+" · "+status(site.state,t);
            label.append(row);
          }
          const title=multiple?sites.length+t(" sites"," مواقع"):n.name;
          L.marker([n.lat,n.lng],{icon,title,alt:title}).bindPopup(label,{maxWidth:215}).addTo(markers);
        }
      }
      map.on("zoomend",renderSites);
      if (pin && Number.isFinite(pin[0]) && Number.isFinite(pin[1])) {
        pinRef.current = L.circleMarker(pin, {color: "#d97706", fillColor: "#f59e0b", fillOpacity: 0.9, radius: 10}).addTo(map);
      }
      if (nodes.length) {
        map.fitBounds(nodes.map(n => [n.lat, n.lng]), {animate: false, maxZoom: 13, padding: [30, 30]});
      }
      renderSites();
      addRoadMap(L, map, show);
      map.on("click", e => {
        if (!onPick) return;
        const {lat, lng} = e.latlng;
        onPick(Number(lat.toFixed(5)), Number(lng.toFixed(5)));
      });
    }).catch(() => {
      if (!closed) show("failed");
    });
    return () => { closed = true; mapRef.current?.remove(); mapRef.current = null; };
  }, [sites, center[0], center[1], !!onPick]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    import("leaflet").then(({default: L}) => {
      if (pinRef.current) { map.removeLayer(pinRef.current); pinRef.current = null; }
      if (picking && pin && Number.isFinite(pin[0]) && Number.isFinite(pin[1])) {
        pinRef.current = L.circleMarker(pin, {color: "#d97706", fillColor: "#f59e0b", fillOpacity: 0.9, radius: 10}).addTo(map);
      }
    }).catch(() => {});
  }, [picking, pin?.[0], pin?.[1]]);

  return <>{state && <small className="map-state" role="status">{document.documentElement.lang==="ar"?(state==="loading"?"جار تحميل الخريطة…":"الخريطة غير متاحة"):(state==="loading"?"Loading map…":"Map unavailable. Use the site list.")}</small>}<div className={"map" + (picking ? " picking" : "")} data-state={state} ref={root}/></>;
}

export function Network({ctx: {w, t, act, can}}) {
  const cur = w.settings?.currency || "AED";
  const center = [w.settings?.lat ?? 25.2425, w.settings?.lng ?? 55.3412];
  const kitchens = w.kitchens || [];
  const [kitchenId, setKitchenId] = useState("");
  const origin = kitchens.find(k => k.id === kitchenId) || kitchens[0];
  const [edit, set] = useState(null);
  const [excludes, setExcludes] = useState([]);
  const [issue,showIssue]=useState("");
  const [minimum,setMinimum] = useState("");
  const [map,setMap] = useState(()=>new URLSearchParams(location.search).get("view")==="map");
  const [filter,filterBy]=useState("all"),[query,search]=useState("");
  const matches = w.partners.filter(n=>(filter==="all" || filter===n.kind || (filter===String(n.tier) && n.kind!=="farm")) &&
    [n.name,n.address,n.species,n.origin].join(" ").toLowerCase().includes(query.trim().toLowerCase()) &&
    (!minimum || (n.state==="available" && n.free>=Number(minimum)*1000)));
  const farm=edit?.kind==="farm";
  const [coords, setCoords] = useState(center);
  const tiers = [t("Charity","جمعية"), t("Buyer","مشترٍ"), t("Processor","معالج")];

  function startEdit(node) {
    showIssue("");setMap(true);window.scrollTo(0,0);
    set(node);
    setExcludes(node.excludes || []);
    setCoords([node.lat ?? center[0], node.lng ?? center[1]]);
  }

  async function save(e) {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(e.target));
    const partner = {
      name: f.name, address:f.address, kind:edit.kind||"standard", species:f.species||"",
      tier: farm?3:edit.kind==="hotel"?2:+f.tier,
      state: f.state||"unconfirmed",
      origin: f.origin || "",
      phone: f.phone || "",
      lat: Number(coords[0]),
      lng: Number(coords[1]),
      free: Math.round(Number(f.free) * 1000),
      price: Math.round(Number(f.price) * 100),
      eta: Number(f.eta),
      halal: !!f.halal,
      vegetarian: !!f.vegetarian,
      excludes,
    };
    if (await act("partner", {partner, id: edit.id})) {
      set(null);setMap(false);search("");setMinimum("");filterBy(farm?"farm":"all");
    }
  }

  return <>
    <section>
      <div className="bar">
        <h2>{t("Receiving sites","مواقع الاستلام")}</h2>
        {can("partner") && <Button type="button" className="button" onClick={() => startEdit({tier: 1, state: "available", free: 20000, price: 2500, eta: 25})}>{t("Add recipient","إضافة مستلم")}</Button>}
      {w.demo && can("partner") && <Button type="button" onClick={()=>startEdit({kind:"farm",tier:3,state:"unconfirmed",price:0,eta:30})}>{t("Register a farm","تسجيل مزرعة")}</Button>}
      </div>
      {w.demo && <p>{t("Demo directory · fictional hotels, sample locations and estimates. Staff dining is a commercial recipient. Farm applications require separate site and lot reviews.","دليل تجريبي · فنادق افتراضية ومواقع وتقديرات توضيحية. مطاعم الموظفين جهات شراء. تتطلب المزارع مراجعة الموقع وكل دفعة على حدة.")}</p>}
      <small>{w.demo?t("Built-in demo sites renew hourly. Manual quotes expire after one hour.","تتجدد سعة المواقع التجريبية كل ساعة. تنتهي العروض اليدوية بعد ساعة."):t("Capacity and quotes expire after one hour.","تنتهي صلاحية السعة والسعر بعد ساعة.")}</small>
      <p className="site-count" role="status">{matches.filter(n=>n.state==="available").length} / {matches.length} {t("sites available","مواقع متاحة")}</p>

      {edit && (
        <form key={edit.id || "new"} onSubmit={save} className="subform" onInvalid={e=>showIssue(e.target.validationMessage)} onInput={()=>showIssue("")}>
          {issue && <p role="alert">{issue}</p>}
          <div className="bar">
            <h3>{farm?t("Animal feed · demo registration","علف حيواني · تسجيل تجريبي"):edit.id ? t("Update recipient","تحديث مستلم") : t("New recipient","مستلم جديد")}</h3>
            <span className="pill accent"><MapPin size={13}/> {t("Click map to pin:","انقر على الخريطة:")} {coords[0]}, {coords[1]}</span>
          </div>
          <div className="fields">
            <label>{t("Delivery address","عنوان التسليم")}<input required={farm||edit.kind==="hotel"} name="address" maxLength={200} defaultValue={edit.address||""}/></label>
            <label>{t("Name","الاسم")}<input name="name" defaultValue={edit.name} required/></label>
            {farm && <label>{t("Animal species","نوع الحيوان")}<input required name="species" maxLength={80} defaultValue={edit.species}/></label>}
            <label>{t("Type","النوع")}<select disabled={farm||edit.kind==="hotel"} defaultValue={edit.tier || 1} name="tier">{tiers.map((v, i) => <option key={v} value={i + 1}>{farm&&i===2?t("Farm · animal feed","مزرعة · أعلاف"):v}</option>)}</select></label>
            <label>{t("Status","الحالة")}<select disabled={farm&&!edit.approval} name="state" defaultValue={edit.state || "available"}>{["available","full","closed","suspended","unconfirmed"].map(s => <option key={s} value={s}>{status(s, t)}</option>)}</select></label>
            <label>{t("Available kg","الكيلوغرامات المتاحة")}<input required name="free" min="0" type="number" step="any" defaultValue={edit.free != null ? edit.free / 1000 : ""}/></label>
            <label>{t(`Quote (${cur})`,"السعر")}<input required name="price" min="0" type="number" step="any" defaultValue={edit.price != null ? edit.price / 100 : ""}/></label>
            <label>{t("ETA (min)","الدقائق")}<input required name="eta" min="1" type="number" step="1" defaultValue={edit.eta ?? ""}/></label>
            <label>{t("Quote for kitchen","المطبخ المحدد")}
              <input name="origin" list="saved-kitchens-list" defaultValue={edit.origin || kitchens[0]?.name || ""} required={!w.demo||farm||edit.kind==="hotel"}/>
              <datalist id="saved-kitchens-list">{kitchens.map(k => <option key={k.id} value={k.name}/>)}</datalist>
            </label>
            <label>WhatsApp<input name="phone" defaultValue={edit.phone} placeholder="+971…"/></label>
          </div>
          {farm?<p>{t("No automatic offers. Register a site first, then record an independent review. Use fictional details only.","لا عروض تلقائية. سجل الموقع ثم وثّق المراجعة المستقلة. استخدم بيانات افتراضية فقط.")}</p>:<div className="quick-strip" style={{marginTop: 8}}>
            <div>
              <span className="strip-label">{t("Excluded allergens","مسببات الحساسية المستبعدة")}</span>
              <div className="chip-row">
                {COMMON_ALLERGENS.map(a => (
                  <Button type="button" key={a} className={"chip" + (excludes.includes(a) ? " active warn" : "")} onClick={() => setExcludes(prev => prev.includes(a) ? prev.filter(x => x !== a) : [...prev, a])}>{foodLabel(a,t)}</Button>
                ))}
              </div>
            </div>
            <div>
              <span className="strip-label">{t("Dietary requirements","متطلبات غذائية")}</span>
              <div className="actions" style={{margin: 0}}>
                <label className="tick"><input name="halal" type="checkbox" defaultChecked={edit.halal}/>{t("Halal only","حلال فقط")}</label>
                <label className="tick"><input name="vegetarian" type="checkbox" defaultChecked={edit.vegetarian}/>{t("Vegetarian only","نباتي فقط")}</label>
              </div>
            </div>
          </div>}
          <div className="actions">
            <Button type="submit" className="button">{t("Confirm","تأكيد")}</Button>
            <Button type="button" onClick={() => {set(null);setMap(false)}}>{t("Cancel","إلغاء")}</Button>
          </div>
        </form>
      )}

      <div className="bar">
        <label>{t("Search sites","بحث المواقع")}<input type="search" value={query} onChange={e=>search(e.target.value)}/></label>
        <label>{t("Recipient type","نوع المستلم")}<select value={filter} onChange={e=>filterBy(e.target.value)}>
        <option value="all">{t("All sites","كل المواقع")}</option>
        {tiers.map((v,i)=><option key={i} value={i+1}>{v}</option>)}
        {w.demo && <><option value="hotel">{t("Hotel staff dining","مطاعم موظفي الفنادق")}</option><option value="farm">{t("Animal feed farms","مزارع الأعلاف")}</option></>}
        </select></label>
        <label>{t("Minimum available kg","السعة المتاحة بالكيلو")}<input type="number" min="0" step="any" value={minimum} onChange={e=>setMinimum(e.target.value)}/></label>
        <Button type="button" aria-pressed={map} onClick={()=>setMap(!map)}>{map?t("List","قائمة"):t("Map","خريطة")} · {matches.length}</Button>
      </div>
      {!matches.length && <p>{t("No sites match this capacity.","لا توجد مواقع مطابقة")}</p>}
      {!map && w.driving && origin && <label>{t("Driving estimates from", "تقديرات القيادة من")}
        <select value={origin.id} onChange={e => setKitchenId(e.target.value)}>
          {kitchens.map(k => <option key={k.id} value={k.id}>{k.name}</option>)}
        </select>
      </label>}
      {!map && matches.map(n => (
        <article key={n.id}>
          <div><b>{n.name}</b><small>{n.kind==="farm"?t("Animal feed","أعلاف")+" · "+n.species:tiers[n.tier - 1]} · {n.address||n.id}{n.origin ? ` · ${n.origin}` : ""}</small>
          {n.kind==="farm" && (n.approval?<small>{t("Site reviewed","تمت مراجعة الموقع")} · {n.approval.reference}</small>:can("farm_review")?<form className="bar" onSubmit={e=>{e.preventDefault();act("farm_review",{id:n.id,reference:e.currentTarget.reference.value})}}><label>{t("Farm review reference","مرجع مراجعة المزرعة")}<input name="reference" minLength={4} maxLength={100} required/></label><Button type="submit">{t("Approve site for feed review","اعتماد الموقع لمراجعة الأعلاف")}</Button></form>:<small>{t("Awaiting site review","بانتظار مراجعة الموقع")}</small>)}
          </div>
          <Badge s={n.state} t={t}/>
          <span>{kg(n.free)} {t("kg","كغ")}</span>
          <span>{money(n.price, cur)} · {n.eta} {t("min","دقيقة")}</span>
          {w.driving && origin && <DriveEstimate key={[origin.lat,origin.lng,n.lat,n.lng].join()} origin={origin} destination={n} t={t}/>}
          {can("partner") && <Button type="button" onClick={() => startEdit(n)}>{t("Update","تحديث")}</Button>}
        </article>
      ))}
    </section>

    {(map || edit) && <MapLegend t={t}/>}
    {(map || edit) && <Locations
      nodes={matches}
      center={center}
      picking={!!edit}
      pin={coords}
      onPick={edit ? (lat, lng) => setCoords([lat, lng]) : null}
    />}
  </>;
}
