import { ArrowRight, CircleCheck, House, Recycle, Sprout, Store } from "lucide-react";
import {agents, Badge} from "./agents";
import { icons } from "./icons";
import { receipts, totals } from "./mission";

const at = y => ({"--offset": y-76});
const photos = {rice:"Vegetable rice", veg:"Trimmings", dairy:"Dairy sauce", scale:"Scale", temp:"Thermometer"};
const refusal = "الثلاجة ممتلئة، لا يمكننا الاستلام الآن";

export function Choice({action, choose}) {
  const {label, detail, kind, to, icon, height, y} = action;
  const Icon = icons[icon];
  return <button className="game-choice" data-kind={kind} data-to={to}
    style={{...at(y),"--height":height}} onClick={() => choose(to)}>
    {kind==="shortcut" && <Icon/>}
    <span>{label}{detail && <small>{detail}</small>}</span>
    {kind==="shortcut" ? <ArrowRight/> : <Icon/>}
  </button>;
}

function AgentMessage({message, index, next}) {
  const {sender,target,text,color,icon,y} = message;
  const Icon = icons[icon];
  const role = agents.findIndex(a=>a[0]===sender);
  return <div className="agent-message" style={{...at(y), "--delay":index, "--join":next ? next.y-y : 0}}>
    {role<0?<i style={{backgroundColor:color}}><Icon/></i>:<Badge id={role}/>}
    <div><strong>{sender} <ArrowRight aria-label="to"/> <b>{target}</b></strong>{text}</div>
  </div>;
}

function Evidence({note}) {
  const Icon = icons[note.icon];
  return <aside className="game-note" data-warn={note.warn} style={at(note.y)}>
    <Icon/><div><strong>{note.title}</strong>{note.body}</div>
  </aside>;
}

function Kitchen() {
  return <section className="kitchen-packet" style={at(212)}>
    <div className="chef-id"><img src="/rescue/chefFace.webp" alt=""/>
      <div><b>Chef Ahmed</b><small>Creekside Hotel</small></div><time>10:45 PM</time>
    </div>
      <p>“We close in 45 minutes. Can you help us find a home for tonight’s surplus?”</p>
    <div className="food-strip">{Object.entries(photos).map(([name,alt]) =>
      <img key={name} alt={alt} src={`/rescue/${name}.webp`}/>)}</div>
    <small>5 photos selected <span>Sample images</span></small>
    <div className="game-label">First handoff</div>
  </section>;
}

function Ledger({state, copy}) {
  const full = state.id===12;
  const rows = receipts(state);
  const {donated} = totals(rows);
  const sites = rows.filter(row => row[1]==="Donation").map(([name,,kg])=>name.slice(-1)+" · "+kg+" kg");
  const entries = full ? [
    [House, "2 charities", sites.join(" / "), donated+" kg"],
    [Store, "Canteen", "Resale", "8 kg"],
    [Sprout, "Farm", "Feed approved", "8 kg"],
    [Recycle, "Processor", "Compost approved", "4 kg"]
  ] : copy.filter((_,i)=>i%2===0).map((name,i)=>[
    name==="Charities" ? House : name==="Canteen" ? Store : Recycle,name,"",copy[i*2+1]
  ]);
  return <div className="game-ledger" style={at(full ? 190 : 210)}>
    {entries.map(([Icon,name,sub,kg]) => <div key={name}>
      <i><Icon/></i><strong>{name}</strong><span>{sub}</span><b>{kg}</b><CircleCheck/>
    </div>)}
    {full && <div className="game-label">Final handoff</div>}
  </div>;
}

function Context({scene,state}) {
  const {copy} = scene, {id} = state;
  switch(id) {
    case 1: case 33: case 18:
      return <p style={at(id===18?220:208)} className="game-intro">{copy.join(" ")}</p>;
    case 2: return <Kitchen/>;
    case 5: return <div className="chef-id chef-reply" style={at(331)}>
      <img src="/rescue/chefFace.webp" alt=""/><div><b>Chef Ahmed</b><p>I don’t have a reliable time record.</p></div>
    </div>;
    case 8: return <p className="game-intro" style={at(207)}>{copy.slice(0,2).join(" ")}</p>;
    case 9: case 17: return <div className="game-reply" style={at(211)}>
      <strong>Charity A <time>10:57 PM</time></strong>
      <p lang="ar" dir="rtl">{refusal}</p>Our fridge is full. We can’t accept food now.
    </div>;
    case 12: case 22: case 24: case 26: return <Ledger state={state} copy={copy}/>;
    case 30: return <div lang="ar" dir="rtl" className="arabic-line" style={at(220)}>
      سيغلق المطبخ بعد خمس وأربعين دقيقة<br/>تابع توزيع الطعام مع فريق الإنقاذ
    </div>;
    case 35: return null;
    case 38: {
      const rows=receipts(state), {weight,meals}=totals(rows);
      return <div className="game-score" style={at(210)}>
        <strong>{weight} / 50 kg</strong>{rows.length} receipts &nbsp; / &nbsp; {meals} meal equivalents
      </div>;
    }
    default: return null;
  }
}

export function DecisionPanel({scene, state, choose, heading}) {
  const {id} = state;
  return <section className="decision-panel" aria-labelledby="decision">
    <div className="game-label" style={at(117)}>{scene.eyebrow}</div>
    <h1 id="decision" ref={heading} tabIndex={-1} style={at(143)}
        dir={id===30?"rtl":"ltr"} lang={id===30?"ar":"en"}>{scene.title}</h1>
    {id!==5 && <Context state={state} scene={scene}/>}
    {scene.messages.map((m,i) => <AgentMessage message={id===22 && state.plan ? {...m,text:"Farm declined. 12 kg composted after review. Donations · "+Object.entries(state.plan).filter(([,kg])=>kg).map(([k,n])=>k+" "+n+" kg").join(" / ")} : id===38 && i===0 && state.plan ? {...m,text:(state.plan.A===22?"Original route kept.":(22-state.plan.A)+" kg reassigned.")+(state.backup?" Backup van · AED 36.":" Both reservations kept.")} : m} key={i} index={i} next={scene.messages[i+1]}/>)}
    {id===5 && <><Context state={state} scene={scene}/><div className="game-note" style={at(435)}>Unknown · Hold for review</div></>}
    {id===15 && <div className="source-photos" style={at(343)}><img alt="Scale reading" src="/rescue/scale.webp"/><img alt="Thermometer reading" src="/rescue/temp.webp"/></div>}
    {scene.note && <Evidence note={scene.note}/>}
    {id===11 && <p className="game-intro" style={at(625)}>{scene.copy[0]}</p>}
    {(id===19 || id===30) && <div className="script-preview" style={at(368)}>
      <div aria-hidden="true">{Array.from({length:52},(_,i)=>
        <i key={i} style={{height:Math.round(6+48*Math.abs(Math.sin(i*.83)*Math.sin(i*.13)))+"%"}}/>)}</div>
      <a href={id===30 ? "/live?lang=ar" : "/live?lang=en"}>
        {id===30 ? "استمع إلى تجربة الإنقاذ بالعربية" : "Hear the narrated Live Rescue tour"} <ArrowRight/>
      </a>
    </div>}
    {id===35 && <div className="game-label" style={at(451)}>{scene.copy[0]}</div>}
    {scene.actions.filter(a=>a.kind!=="shortcut").map(a=><Choice key={a.to} action={a} choose={choose}/>)}
    {id===8 && <p className="game-intro" style={at(724)}>{scene.copy.slice(2).join(" ")}</p>}
    {scene.caption && <div className="game-caption" style={at(780)}>{scene.caption}</div>}
  </section>;
}
