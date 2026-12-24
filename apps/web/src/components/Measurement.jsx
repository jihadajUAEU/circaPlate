import {useState} from "react";
import {Thermometer, Clock} from "lucide-react";
import {Slider} from "./ui/slider";

export function Measurement({id, temperature=false, value, change, t, ar}) {
  const bands = [
    [0,10,t("Chilled","مبرد")], [10,40,t("Ambient","عادي")],
    [40,100,t("Hot","ساخن")], [-40,0,t("Frozen","مجمد")]
  ];
  const empty = value === "" || value == null;
  const [band,setBand] = useState(null);
  const current = band ?? (empty ? 0 : Math.max(0,bands.findIndex(([a,b])=>value>=a && value<=b)));
  const [min,max] = temperature ? bands[current] : [0,6];
  const outside = !empty && (value<min || value>max);
  const label = temperature ? t("Measured °C","الحرارة °م") : t("Hours held","ساعات الحفظ");
  const Icon = temperature ? Thermometer : Clock;
  return <div className="reading">
    <label htmlFor={id}><Icon size={17}/>{label}</label>
    {temperature && <select aria-label={t("Temperature range","نطاق الحرارة")} value={current}
      onChange={e=>setBand(Number(e.target.value))}>
      {bands.map(([, ,name],i)=><option key={i} value={i}>{name}</option>)}
    </select>}
    <div className="ruler">
      <Slider label={label} empty={empty || outside} dir={ar?"rtl":"ltr"} min={min} max={max} step={0.1}
        value={[empty || outside ? min : Number(value)]}
        onValueChange={([v])=>change(v)}/>
      <div className="ends"><span>{min}</span><span>{max}</span></div>
    </div>
    <input id={id} type="number" step="0.1" min={temperature?-80:0} max={temperature?150:10000}
      placeholder="—" value={value ?? ""} onChange={e=>{setBand(null);change(e.target.value)}}/>
    {outside && <small>{t("Exact value outside slider range","القيمة خارج نطاق المؤشر")}</small>}
  </div>
}
