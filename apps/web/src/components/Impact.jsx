"use client";
import {useState, useEffect} from "react";
import {api, kg, money} from "./workspaceApi";
import {Button} from "./ui/button";
import {localName} from "./FieldWork";

export default function Impact({ctx: {w, t, setError}}) {
  const [period, group] = useState("month");
  const [carbon, setCarbon] = useState("");
  const [value, setValue] = useState("");
  const [data, set] = useState(null);
  const path = "impact?period=" + period + (carbon !== "" ? "&carbon=" + encodeURIComponent(carbon) : "") + (value !== "" ? "&value=" + encodeURIComponent(value) : "");
  const valid = [carbon, value].every(v => Number(v) >= 0 && Number(v) <= 1000000);

  useEffect(() => {
    let stale = false;
    const timer = setTimeout(() => {
      if (valid) api(path).then(d => { if (!stale) set(d); }).catch(e => { if (!stale) setError(e.message); });
    }, 200);
    return () => { stale = true; clearTimeout(timer); };
  }, [path, w.version]);

  async function download() {
    try {
      const a = document.createElement("a");
      a.href = URL.createObjectURL(await api(path + "&pdf=true"));
      a.download = "SaveEveryBite-impact-" + period + ".pdf";
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 10000);
    } catch (e) { setError(e.message); }
  }

  if (!data) return <div className="skeleton" aria-busy="true"/>;
  const m = data.total, unit = t(" kg", " كغ");

  return (
    <section>
      <div className="bar" style={{marginBottom: 18}}>
        <h2>{t("Diversion Breakdown", "تفاصيل التحويل")}</h2>
        <div className="bar">
          <select style={{width: 130, margin: 0}} aria-label={t("Period", "الفترة")} value={period} onChange={e => group(e.target.value)}>
            <option value="day">{t("Daily", "يومي")}</option>
            <option value="week">{t("Weekly", "أسبوعي")}</option>
            <option value="month">{t("Monthly", "شهري")}</option>
          </select>
          <Button type="button" className="button" disabled={!valid} onClick={download}>
            {t("Export PDF", "تصدير PDF")}
          </Button>
        </div>
      </div>

      {Object.keys(data.periods).length > 0 && (
        <div className="scroll">
          <table>
            <thead>
              <tr>
                {[t("Period", "الفترة"), t("Offered", "المعروض"), t("Received", "المستلم"), t("Pending", "معلق")].map(v => <th key={v}>{v}</th>)}
              </tr>
            </thead>
            <tbody>
              {Object.entries(data.periods).map(([label, row]) => (
                <tr key={label}>
                  <th>{label}</th>
                  <td>{kg(row.offered)}{unit}</td>
                  <td>{kg(row.received)}{unit}<progress aria-label={label} value={row.received} max={row.offered || 1}/></td>
                  <td>{kg(row.pending)}{unit}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <details className="quiet-disclosure" style={{marginTop: 20}}>
        <summary>{t("By kitchen, partner & carbon estimator", "حسب المطبخ والشريك وحاسبة الكربون")}</summary>
        <div className="split" style={{marginBottom: 18}}>
          {["kitchens", "recipients"].map(key => (
            <div key={key}>
              <h3>{key === "kitchens" ? t("By Kitchen", "حسب المطبخ") : t("By Partner", "حسب الشريك")}</h3>
              {Object.entries(data[key]).map(([name, g]) => (
                <div className="outcome-line" key={name}>
                  <span>{localName(name, t)}</span>
                  <strong>{kg(g)}{unit}</strong>
                </div>
              ))}
            </div>
          ))}
        </div>

        <div className="fields">
          <label>{t("kg CO₂e per kg food", "كغ مكافئ الكربون لكل كغ")}
            <input type="number" min="0" max="1000000" step="any" value={carbon} onChange={e => setCarbon(e.target.value)}/>
          </label>
          <label>{t("Sale price per kg", "السعر لكل كغ")} ({w.settings.currency})
            <input type="number" min="0" max="1000000" step="any" value={value} onChange={e => setValue(e.target.value)}/>
          </label>
        </div>
        {m && (
          <div style={{marginTop: 10}}>
            <small>{t("Transport quotes (completed):", "تكلفة النقل:")} {money(m.transport, data.currency)}</small>
            {carbon !== "" && data.carbon != null && <p>{kg(m.food)}{unit} × {carbon} = <strong>{data.carbon.toFixed(2)} kg CO₂e</strong></p>}
            {value !== "" && data.value != null && <p>{kg(m.sold)}{unit} × {value} = <strong>{data.value.toFixed(2)} {data.currency}</strong></p>}
          </div>
        )}
      </details>
    </section>
  );
}
