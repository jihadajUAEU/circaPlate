import {useState} from "react";
import {Wheat,Milk,Salad,Fish,Beef,Soup,CupSoda} from "lucide-react";

const icons = {bakery:Wheat,dairy:Milk,produce:Salad,seafood:Fish,protein_meat:Beef,beverages:CupSoda};

export function DemoFood({index, label}) {
  const pos=(index%4)*100/3+"% "+Math.floor(index/4)*20+"%";
  return <span className="demo-food" role={label?"img":undefined} aria-label={label}
    style={{backgroundPosition:pos}}/>;
}

// A rescue photo represents the whole batch. Never substitute another rescue's photo.
export function FoodThumbnail({batch}) {
  const [failed,setFailed] = useState("");
  const src = batch.photo_url || "";
  const category = batch.lots?.[0]?.category;
  const Icon = icons[category] || Soup;
  const allowed = src === "/demo-rice.jpg" || /^\/api\//.test(src) || /^https:\/\/[a-z0-9]+\.blob\.core\.windows\.net\//i.test(src);
  return <span className="food-thumb" data-category={category} aria-hidden="true">
    {batch.illustration!=null?<DemoFood index={batch.illustration}/>:allowed && failed !== src
      ? <img src={src} alt="" loading="lazy" referrerPolicy="no-referrer" onError={()=>setFailed(src)}/>
      : <Icon size={24} strokeWidth={1.65}/>}
  </span>;
}
