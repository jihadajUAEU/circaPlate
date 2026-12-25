import {kg} from "./workspaceApi";
import {localName} from "./localName";
const grams=l=>Object.values(l.split).reduce((n,v)=>n+v,0);

export function RouteChange({b,t}) {
  // The exercise starts with exactly two offers. Partial acceptance can resize A.
  const initial={"shelter-a":22,"shelter-b":16};
  const names=new Map(b.legs.map(l=>[l.partner,localName(l.name,t)]));
  return <div className="change-grid">{[...names].map(([id,name])=>{
    const current=b.legs.filter(l=>l.partner===id && l.status!=="cancelled").reduce((n,l)=>n+grams(l),0);
    return <div key={id}><small>{name}</small><b dir="ltr">{initial[id]||0} → {kg(current)} {t("kg","كغ")}</b></div>
  })}</div>
}
