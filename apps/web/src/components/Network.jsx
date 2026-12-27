"use client";
import {useState, useEffect, useRef} from "react";
import {MapPin} from "lucide-react";
import {Button} from "./ui/button";
import {foodLabel} from "./foodLabels";
import {Badge, kg, money, status, post} from "./workspaceApi";

const pinColors = ["#71717a", "#10b981", "#2563eb", "#f59e0b", "#7c3aed"];

function addRoadMap(L, map, show) {
  show("loading");
  const ready = () => { clearTimeout(timeout); clearTimeout(limit); show(""); };
  const timeout = setTimeout(fallback, 6000);
  let limit, pending, credit, stopped = false;
  const tiles = L.tileLayer("/api/maps/tile/{z}/{x}/{y}", {maxZoom: 19});

  function fallback() {
    if (stopped) return;
    stopped = true;
    clearTimeout(timeout);
    limit = setTimeout(() => show("failed"), 6000);
    pending?.abort();
    tiles.remove();
    if (credit) map.attributionControl.removeAttribution(credit);
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: '<a href="https://www.openstreetmap.org/copyright">© OpenStreetMap</a>',
    }).once("load", ready).addTo(map);
  }

  async function refresh() {
    if (stopped) return;
    pending?.abort();
    const {signal} = pending = new AbortController();
    const b = map.getBounds();
    const query = new URLSearchParams({z: map.getZoom(), west: b.getWest(), east: b.getEast(), south: b.getSouth(), north: b.getNorth()});
    try {
      const response = await fetch("/api/maps/credits?" + query, {signal});
      const data = await response.json();
      if (signal.aborted) return;
      if (!data.credit) return fallback();
      const label = document.createElement("span");
      label.textContent = "Azure Maps · " + data.credit;
      if (credit) map.attributionControl.removeAttribution(credit);
      credit = label.innerHTML;
      map.attributionControl.addAttribution(credit);
      if (!map.hasLayer(tiles)) tiles.addTo(map);
    } catch { if (!signal.aborted) fallback(); }
  }

  tiles.once("load", () => { if (!stopped) ready(); }).once("tileerror", fallback);
  map.on("moveend", refresh);
  map.once("unload", () => { clearTimeout(limit); clearTimeout(timeout); stopped = true; pending?.abort(); });
  refresh();
}

const COMMON_ALLERGENS = ["milk", "gluten", "nuts", "eggs", "soy", "fish", "shellfish", "sesame"];

export function MapLegend({t}) {
  return (
    <div className="legend">
      {[t("Unavailable", "غير متاح"), t("Donation", "تبرع"), t("Resale", "بيع"), t("Compost", "تسميد"), t("Feed", "أعلاف")].map((name, i) => (
        <span key={name}><i style={{background: pinColors[i]}}/>{name}</span>
      ))}
    </div>
  );
}

export function Locations({nodes, center, picking, pin, onPick}) {
  const [state, show] = useState("loading");
  const root = useRef(), pinRef = useRef(null), mapRef = useRef(null);
  const sites = JSON.stringify(nodes.map(({name, lat, lng, state, tier, kind}) => ({name, lat, lng, state, tier, kind})));

  useEffect(() => {
    let closed = false;
    import("leaflet").then(({default: L}) => {
      if (closed || !root.current) return;
      const map = L.map(root.current, {maxZoom: 19, scrollWheelZoom: false, zoomAnimation: false, fadeAnimation: false}).setView(center, 11);
      mapRef.current = map;
      const parsed = JSON.parse(sites);
      const markers = L.layerGroup().addTo(map);

      function renderSites() {
        markers.clearLayers();
        const groups = [];
        for (const site of parsed) {
          const point = map.latLngToLayerPoint([site.lat, site.lng]);
          const nearby = groups.find(g => g.point.distanceTo(point) < 34);
          if (nearby) nearby.sites.push(site);
          else groups.push({point, sites: [site]});
        }
        for (const {sites: groupSites} of groups) {
          const n = groupSites[0], multiple = groupSites.length > 1;
          const color = multiple ? "#171717" : n.state !== "available" ? pinColors[0] : pinColors[n.kind === "farm" ? 4 : n.tier] || pinColors[0];
          const size = multiple ? 28 : 18;
          const icon = L.divIcon({
            className: "recipient-pin",
            iconSize: [size, size],
            html: `<span style="background:${color}">${multiple ? groupSites.length : ""}</span>`,
          });
          const label = document.createElement("div");
          for (const s of groupSites) {
            const row = document.createElement("p");
            row.style.margin = "4px 0";
            row.textContent = `${s.name} · ${s.state}`;
            label.append(row);
          }
          L.marker([n.lat, n.lng], {icon, title: multiple ? `${groupSites.length} sites` : n.name}).bindPopup(label, {maxWidth: 210}).addTo(markers);
        }
      }

      map.on("zoomend", renderSites);
      if (pin && Number.isFinite(pin[0]) && Number.isFinite(pin[1])) {
        pinRef.current = L.circleMarker(pin, {color: "#171717", fillColor: "#171717", fillOpacity: 0.9, radius: 9}).addTo(map);
      }
      if (parsed.length) map.fitBounds(parsed.map(n => [n.lat, n.lng]), {animate: false, maxZoom: 13, padding: [26, 26]});
      renderSites();
      addRoadMap(L, map, show);
      map.on("click", e => { if (onPick) onPick(Number(e.latlng.lat.toFixed(5)), Number(e.latlng.lng.toFixed(5))); });
    }).catch(() => { if (!closed) show("failed"); });
    return () => { closed = true; mapRef.current?.remove(); mapRef.current = null; };
  }, [sites, center[0], center[1], !!onPick]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    import("leaflet").then(({default: L}) => {
      if (pinRef.current) { map.removeLayer(pinRef.current); pinRef.current = null; }
      if (picking && pin && Number.isFinite(pin[0]) && Number.isFinite(pin[1])) {
        pinRef.current = L.circleMarker(pin, {color: "#171717", fillColor: "#171717", fillOpacity: 0.9, radius: 9}).addTo(map);
      }
    }).catch(() => {});
  }, [picking, pin?.[0], pin?.[1]]);

  return (
    <>
      {state && <small className="map-state" role="status">{state === "loading" ? "Loading map…" : "Map unavailable."}</small>}
      <div className={"map" + (picking ? " picking" : "")} ref={root}/>
    </>
  );
}

export function Network({ctx: {w, t, act, can}}) {
  const cur = w.settings?.currency || "AED";
  const center = [w.settings?.lat ?? 25.2425, w.settings?.lng ?? 55.3412];
  const kitchens = w.kitchens || [];
  const defaultNew = {tier: 1, kind: "standard", state: "available", free: 20000, price: 2500, eta: 25};
  const [edit, set] = useState(defaultNew);
  const [excludes, setExcludes] = useState([]);
  const [issue, showIssue] = useState("");
  const [filter, filterBy] = useState("all"), [query, search] = useState("");
  const [coords, setCoords] = useState(center);
  const tiers = [t("Charity", "جمعية"), t("Buyer", "مشترٍ"), t("Compost / Processor", "معالج")];
  const farm = edit?.kind === "farm";

  const matches = w.partners.filter(n =>
    (filter === "all" || filter === n.kind || (filter === String(n.tier) && n.kind !== "farm")) &&
    [n.name, n.address, n.species, n.origin].join(" ").toLowerCase().includes(query.trim().toLowerCase())
  );

  function startEdit(node) {
    showIssue("");
    set(node);
    setExcludes(node.excludes || []);
    setCoords([node.lat ?? center[0], node.lng ?? center[1]]);
  }

  async function save(e) {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(e.target));
    const isFarm = f.tier === "farm";
    const partner = {
      name: f.name,
      address: f.address || "",
      kind: isFarm ? "farm" : (edit.kind === "hotel" ? "hotel" : "standard"),
      species: f.species || "",
      tier: isFarm ? 3 : (edit.kind === "hotel" ? 2 : +f.tier),
      state: f.state || "available",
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
      set(defaultNew);
      setExcludes([]);
    }
  }

  return (
    <div>
      <div className="page-head">
        <div>
          <h1>{t("Partners", "الشركاء")}</h1>
          <small>{matches.filter(n => n.state === "available").length} / {matches.length} {t("open · Click map to pin location", "متاح · انقر على الخريطة لتحديد الموقع")}</small>
        </div>
        <div className="bar">
          <input type="search" style={{width: 210, margin: 0}} placeholder={t("Search partners…", "بحث الشركاء…")} value={query} onChange={e => search(e.target.value)}/>
          <select style={{width: 170, margin: 0}} aria-label={t("Partner type", "نوع الشريك")} value={filter} onChange={e => filterBy(e.target.value)}>
            <option value="all">{t("All types", "كل الأنواع")}</option>
            {tiers.map((v, i) => <option key={i} value={i + 1}>{v}</option>)}
            <option value="farm">{t("Animal feed farms", "مزارع الأعلاف")}</option>
          </select>
        </div>
      </div>

      {/* Side-by-side Split: Map & Directory Left, Add/Edit Drawer Right */}
      <div className="split">
        <section>
          <Locations
            nodes={matches}
            center={center}
            picking={can("partner")}
            pin={coords}
            onPick={can("partner") ? (lat, lng) => setCoords([lat, lng]) : null}
          />
          <MapLegend t={t}/>

          {!matches.length && <p className="empty">{t("No matching partners.", "لا توجد جهات مطابقة.")}</p>}
          {matches.map(n => (
            <article key={n.id}>
              <div>
                <strong>{n.name}</strong>
                <small>{n.kind === "farm" ? `${t("Feed farm", "مزرعة")} · ${n.species}` : tiers[n.tier - 1]} · {n.eta} {t("min", "د")} · {money(n.price, cur)}</small>
                {n.kind === "farm" && !n.approval && can("farm_review") && (
                  <form className="bar" style={{marginTop: 8}} onSubmit={e => { e.preventDefault(); act("farm_review", {id: n.id, reference: e.currentTarget.reference.value}); }}>
                    <input name="reference" style={{width: 180, margin: 0}} minLength={4} required placeholder={t("Review ref…", "مرجع المراجعة…")}/>
                    <Button type="submit">{t("Approve farm", "اعتماد المزرعة")}</Button>
                  </form>
                )}
              </div>
              <div className="bar">
                <span className="lot-status-inline">
                  <i className={`dot ${n.state === "available" ? "ok" : "warn"}`}/>
                  {n.state === "available" ? `${kg(n.free)} ${t("kg", "كغ")}` : status(n.state, t)}
                </span>
                {can("partner") && <Button type="button" className="btn-ghost" onClick={() => startEdit(n)}>{t("Edit", "تعديل")}</Button>}
              </div>
            </article>
          ))}
        </section>

        {can("partner") && (
          <section>
            <div className="bar" style={{marginBottom: 12}}>
              <h2>{edit.id ? t("Edit Partner", "تعديل شريك") : t("Add Partner", "إضافة شريك")}</h2>
              <span className="pill subtle"><MapPin size={12}/> {coords[0]}, {coords[1]}</span>
            </div>
            <form key={edit.id || "new"} onSubmit={save} onInvalid={e => showIssue(e.target.validationMessage)} onInput={() => showIssue("")}>
              {issue && <p role="alert" style={{color: "var(--danger)"}}>{issue}</p>}
              <label>{t("Name", "الاسم")}<input name="name" defaultValue={edit.name || ""} required/></label>
              <label>{t("Type", "النوع")}
                <select name="tier" defaultValue={farm ? "farm" : (edit.tier || 1)} onChange={e => set({...edit, kind: e.target.value === "farm" ? "farm" : "standard", tier: e.target.value === "farm" ? 3 : +e.target.value})}>
                  <option value="1">{t("Charity (Donation)", "جمعية (تبرع)")}</option>
                  <option value="2">{t("Commercial Buyer", "مشترٍ تجاري")}</option>
                  <option value="3">{t("Compost / Processor", "تسميد / معالجة")}</option>
                  <option value="farm">{t("Animal Feed Farm", "مزرعة أعلاف")}</option>
                </select>
              </label>
              <label>{t("Address", "العنوان")}<input name="address" defaultValue={edit.address || ""} required={farm}/></label>
              {farm && <label>{t("Animal species", "نوع الحيوان")}<input name="species" defaultValue={edit.species || ""} required/></label>}
              <div className="fields">
                <label>{t("Status", "الحالة")}
                  <select name="state" defaultValue={edit.state || "available"}>
                    {["available", "full", "closed", "suspended", "unconfirmed"].map(s => <option key={s} value={s}>{status(s, t)}</option>)}
                  </select>
                </label>
                <label>{t("Capacity (kg)", "السعة (كغ)")}<input required name="free" min="0" type="number" step="any" defaultValue={edit.free != null ? edit.free / 1000 : 20}/></label>
                <label>{t(`Quote (${cur})`, "التكلفة")}<input required name="price" min="0" type="number" step="any" defaultValue={edit.price != null ? edit.price / 100 : 25}/></label>
                <label>{t("ETA (min)", "المدة (د)")}<input required name="eta" min="1" type="number" defaultValue={edit.eta ?? 25}/></label>
              </div>
              <label>{t("Origin kitchen", "المطبخ")}<input name="origin" list="saved-kitchens-list" defaultValue={edit.origin || kitchens[0]?.name || ""}/>
                <datalist id="saved-kitchens-list">{kitchens.map(k => <option key={k.id} value={k.name}/>)}</datalist>
              </label>
              <label>WhatsApp<input name="phone" defaultValue={edit.phone || ""} placeholder="+971…"/></label>

              {!farm && (
                <details className="quiet-disclosure" style={{marginTop: 14}}>
                  <summary>{t("Dietary & allergen exclusions", "المتطلبات الغذائية والحساسية")}</summary>
                  <div className="chip-row">
                    {COMMON_ALLERGENS.map(a => (
                      <Button type="button" key={a} className={"chip" + (excludes.includes(a) ? " active warn" : "")} onClick={() => setExcludes(prev => prev.includes(a) ? prev.filter(x => x !== a) : [...prev, a])}>
                        {foodLabel(a, t)}
                      </Button>
                    ))}
                  </div>
                  <div className="actions">
                    <label className="tick"><input name="halal" type="checkbox" defaultChecked={edit.halal}/>{t("Halal only", "حلال فقط")}</label>
                    <label className="tick"><input name="vegetarian" type="checkbox" defaultChecked={edit.vegetarian}/>{t("Vegetarian only", "نباتي فقط")}</label>
                  </div>
                </details>
              )}

              <div className="actions">
                <Button type="submit" className="button">{edit.id ? t("Update Partner", "تحديث الشريك") : t("Save Partner", "حفظ الشريك")}</Button>
                {edit.id && <Button type="button" className="btn-ghost" onClick={() => { set(defaultNew); setExcludes([]); }}>{t("Cancel", "إلغاء")}</Button>}
              </div>
            </form>
          </section>
        )}
      </div>
    </div>
  );
}
