"use client";

import {useState, useEffect, useRef} from "react";
import {Leaf, ArrowRight, Play, Pause, StepForward, X, Clock3, RotateCcw, Check, ChevronRight, MapPin, FileCheck2, ShieldCheck, History, FastForward} from "lucide-react";
import SafetyEvidence from "../../components/SafetyEvidence";
import {agents, Badge} from "./agents";

const stages = ["Identify","Check safety","Match","Adapt","Confirm"];
const sample = "الثلاجة ممتلئة، لا يمكننا الاستلام الآن";
const steps = {start:0, photos:1, safety:2, match:3, challenge:4, plan:4, receipt:5, report:5};
const next = {photos:"safety", match:"challenge"};
const phases = {
  photos:[[0,1,"Five photos received. Separate the food from the scale and thermometer."],
    [1,2,"The chef confirms the 38 kg and 65°C readings belong to the rice."],
    [2,0,"The kitchen has no holding time for the dairy sauce."]],
  match:[[0,3,"Find space for 30 kg of donations. The staff canteen already ordered 8 kg."],
    [3,4,"Charity C reserved 8 kg. Offer the remaining 22 kg to Charity A."],
    [4,5,"Keep the two accepted orders. Check transport while we wait for A."]]
};
const meals = 30 * 1000 / 400;
function Flow({links, count=links.length}) {
  return <div className="run-flow" aria-live="polite">
    {links.slice(0,count).map(([from,to,text],i)=><div key={i}>
      <Badge id={from}/><div><b>{agents[from][0]} <ArrowRight/> {typeof to==="number" ? agents[to][0] : to}</b>
      <p>{text}</p></div></div>)}
  </div>;
}
function Trail({ids,active}) {
  return <div className="run-trail">{ids.map((id,i)=><div key={id} data-lit={i===active}>
    <Badge id={id}/><strong>{agents[id][0]}</strong></div>)}</div>;
}
function Record({result, input, finished, approvals}) {
  return <>
    <small>Run {result.run} · {result.ms} ms · LangGraph</small>
    <p dir="auto">{input.reply}</p>
    <p>Transport budget AED {input.budget} · Driver {input.cancelled?"cancelled":"available"}</p>
    {result.events.map(({agent,tool,result:text},i)=><div className="run-event" key={i}>
      <Badge id={agents.findIndex(a=>a[0]===agent)}/><div><b>{agent}</b><small>{tool}</small><p>{text}</p></div>
    </div>)}
    <SafetyEvidence city="Dubai" topics={["missing_hours","feed","compost"]}/>
    {approvals && <p>You approved the route. The simulated farm and compost reviewers approved the items separately.</p>}
    {finished && <p>You confirmed the last 8 kg. All simulated receipts are reconciled.</p>}
    <small>Sample photos and kitchen readings · Local statistical model and routing rules on the server · Simulated partners and transport · No external messages</small>
  </>;
}
function distribution(plan) {
  return Object.entries(plan).filter(([,kg])=>kg).map(([site,kg])=>["Charity "+site,kg]);
}
function Result({result, input, attempts, finished}) {
  const {allocation, vehicle, accepted} = result;
  const rows=distribution(allocation);
  const shift=22-accepted;
  return <div className="run-plan">
    <small>{finished?"Final allocation · simulated":"Revised rice allocation"}</small>
    <h2>{finished?"50 kg accounted for":shift?shift+" kg reassigned":"Original route kept"}</h2>
    <div className="run-lines">
      {rows.map(([site,kg])=><div key={site}><span>{site}</span>
        <span>{site==="Charity C"?"8 kg protected":site==="Charity B"?"New partner":"Accepted"}</span><b>{kg} kg</b></div>)}
      <div><span>Staff canteen</span><span>Resale protected</span><b>8 kg</b></div>
      {finished && <><div><span>Reviewed farm</span><span>Animal feed</span><b>8 kg</b></div>
      <div><span>Processor</span><span>Compost</span><b>4 kg</b></div></>}
    </div>
    <p>{finished?rows.length+3+" simulated receipts · 30 kg donated":(accepted===0?"Charity A declined all 22 kg.":"Charity A accepted "+accepted+" of 22 kg.")+" Both 8 kg reservations stay in place."}</p>
    {vehicle && <div className="run-facts"><div><strong>AED {vehicle.price}</strong>{vehicle.name}</div>
      <div><strong>{33-vehicle.minutes} min</strong>to spare</div>
      <div><strong>{finished?meals:"AED "+(input.budget-vehicle.price)}</strong>{finished?"meal equivalents":"remaining"}</div></div>}
    {!vehicle && <p>The food has a proposed destination. Delivery is on hold.</p>}
    {finished && <small>Run {result.run} · {attempts} {attempts===1?"plan check":"plan checks"}</small>}
  </div>;
}
function FoodList(){
  return <div className="run-plan"><small>Chef verified · 50 kg total</small><h2>Three separate decisions</h2>
    <div className="run-food">{[["rice","Vegetable rice","Eligible for your approval",38],["veg","Vegetable trimmings","Separate farm review",8],["dairy","Dairy sauce","On hold · Time record missing",4]].map(([pic,name,status,kg])=>
      <div key={pic}><img src={"/rescue/"+pic+".webp"} alt=""/><div><b>{name}</b><span>{status}</span></div><strong>{kg} kg</strong></div>)}</div>
    <p>50 kg in this rescue: 38 kg rice + 8 kg trimmings + 4 kg dairy sauce. The chef matched both readings to the rice. The sauce has its own record.</p></div>;
}

export default function FoodRescue() {
  const [step, change] = useState("start");
  const [beat,tick]=useState(0), [pace,setPace]=useState("manual"), [panel,open]=useState("");
  const [reply,write]=useState(sample), [budget,limit]=useState("40"), [cancelled,cancel]=useState(true);
  const [override,request]=useState(false), [error,fail]=useState(""), [busy,pending]=useState(false);
  const [runs,save]=useState([]);
  const dialog=useRef(null),heading=useRef(null),playback=useRef(null),lock=useRef(false);
  const {result,input}=runs.at(-1)||{};
  const stage=steps[step], messages=phases[step], playing=pace==="auto";
  const lastMessage=messages && beat===messages.length-1;
  const done=step==="report", approved=done||step==="receipt";
  const left=step==="start"||step==="photos"?45:step==="safety"?40:step==="match"?36:33;
  const go=to=>{change(to);tick(0);fail("")};
  function advanceMessage(){
    if(lastMessage)go(next[step]);
    else tick(beat+1);
  }
  useEffect(()=>{
    if(step!=="start")heading.current?.focus({preventScroll:true});
    window.scrollTo(0,0);
  },[step]);
  useEffect(()=>{
    // Keep the newest handoff and the controls together on short screens.
    playback.current?.scrollIntoView({block:"nearest",behavior:"instant"});
  },[step,beat]);
  useEffect(()=>{
    if(panel) dialog.current.showModal();
    else dialog.current.close();
  },[panel]);
  useEffect(()=>{
    if(!messages||!playing||panel)return;
    // Only agent messages can advance automatically. Leave every decision to the player.
    let timer;
    function schedule(){
      clearTimeout(timer);
      if(!document.hidden)timer=setTimeout(advanceMessage,4200);
    }
    schedule();
    document.addEventListener("visibilitychange",schedule);
    return ()=>{
      clearTimeout(timer);
      document.removeEventListener("visibilitychange",schedule);
    };
  },[step,beat,playing,panel]);
  async function submit(e){
    e.preventDefault();
    if(lock.current||!reply.trim()||!budget)return;
    const data={reply:reply.trim(),budget:Number(budget),cancelled,override};
    const controller=new AbortController();
    const timer=setTimeout(()=>controller.abort(),12000);
    lock.current=true;pending(true);fail("");
    try {
      const res=await fetch("/api/game/plan",{method:"POST",body:JSON.stringify(data),
        headers:{"Content-Type":"application/json"},signal:controller.signal});
      if(!res.ok)throw Error();
      const decision=await res.json();
      if(!decision.events?.length)throw Error();
      save(old=>[...old,{input:data,result:decision}]);
      go("plan");
    } catch {
      fail("The planner didn’t respond. Retry or use the scripted replay.");
    } finally { clearTimeout(timer); lock.current=false;pending(false); }
  }
  const action=(text,to,Icon=ArrowRight)=><button type="button" className="run-primary" onClick={()=>go(to)}>{text}<Icon/></button>;
  const inspect=<button type="button" className="run-text" onClick={()=>open("Decision history")}><History/> See how the agents decided</button>;
  const titles={start:"Can you place all 50 kg?",photos:"Reading five photos",safety:"Approve the rice?",match:"Finding partners",challenge:"Change the situation",
    plan:result?.status==="clarify"?"Ask for a clear reply":result?.status==="blocked"?"No affordable vehicle":"Approve the new plan?",
    receipt:"Confirm the last 8 kg",report:"Food rescue complete"};
  const refusal=runs.some(r=>r.input.override);
  return <main className="food-run" lang="en" dir="ltr" data-run-step={step} data-playing={!!messages&&playing&&!panel}>
    <div className="run-shell">
      <header><a className="run-brand" href="/play"><Leaf/>SaveEveryBite</a><span className="run-tag">Simulation</span>
        <button type="button" className="run-text" aria-label="Meet the agents" onClick={()=>open("Meet the agents")}>{step==="start"?"Meet the agents":"Agents"}</button>
        {step!=="start"&&<button type="button" className="run-text" onClick={()=>open("Restart the rescue?")}><RotateCcw/> Restart</button>}</header>
      <div className="run-body">
        <div className="run-art">
          {["start","photos","challenge","receipt"].includes(step)&&<>
            <img className="run-cover" alt="" src={"/rescue/"+({start:"city",photos:"hero",challenge:"city",receipt:"qr"}[step])+".webp"} fetchPriority="high"/>
            <div className="run-place"><span><MapPin/> Dubai · Creekside Hotel</span><span><Clock3/> {left} min left</span></div>
            <div className="run-story">
              <small>{step==="start"?"One chef · Five photos · Seven AI agents":step==="photos"?"Kitchen · Sample evidence":step==="challenge"?"Charity A · 22 kg pending":"Staff canteen · Simulated QR"}</small>
              <h2>{step==="start"?<>Dinner service is over.<br/>50 kg left.</>:step==="photos"?"A message from the chef":step==="challenge"?(cancelled?"The driver cancelled.":"The driver is available."):"One receipt to go"}</h2>
              {step==="photos"?<><div className="run-pics">{[["rice","Vegetable rice · 38 kg"],["veg","Vegetable trimmings · 8 kg"],["dairy","Dairy sauce · 4 kg · on hold"],["scale","Scale reading"],["temp","Thermometer reading"]].map(([pic,caption])=><figure key={pic}><img src={"/rescue/"+pic+".webp"} alt={caption}/><figcaption>{caption}</figcaption></figure>)}</div>
                <p>50 kg in this rescue: 38 kg rice + 8 kg trimmings + 4 kg dairy sauce.</p></>:
                <p>{step==="start"?"Help a Dubai kitchen find a destination for every item.":step==="challenge"?"Charity C and the canteen each reserved 8 kg. Keep those commitments.":"42 of 50 kg confirmed. One receipt to go: the canteen's 8 kg of rice."}</p>}
            </div></>}
          {step==="safety"&&<FoodList/>}
          {step==="match"&&<div className="run-plan"><small>30 kg donation · 8 kg resale</small><h2>38 kg of rice approved</h2><Trail ids={[3,4,5]} active={beat}/>
            <div className="run-lines"><div>Charity A<span>Awaiting reply</span><b>22 kg</b></div><div>Charity C<span>Reserved</span><b>8 kg</b></div><div>Staff canteen<span>Reserved</span><b>8 kg</b></div></div></div>}
          {step==="plan"&&result.status==="clarify"&&<div className="run-plan"><small>Negotiation Agent · Waiting</small><h2>22 kg still pending</h2><p dir="auto">{input.reply}</p><p>Charity C and the staff canteen keep their 8 kg each. No new reservation was made.</p></div>}
          {(step==="plan"||done)&&result.allocation&&<Result result={result} input={input} attempts={runs.length} finished={done}/>}
        </div>
        <section className="run-side">
          <small>{!stage?"Interactive prototype · Dubai":stage+" / 5 · "+stages[stage-1]+(done?" · Simulation":" · "+left+" min left")}</small>
          <h1 ref={heading} tabIndex={-1}>{titles[step]}</h1>
          {step==="start"&&<>
            <p>You’re the supervisor. Review the agents’ plan, then change a charity’s reply or the delivery budget.</p>
            <div className="run-chef"><img src="/rescue/chefFace.webp" alt=""/><div><b>Chef Ahmed</b><p>“Can you find a home for tonight’s surplus before 11:30?”</p></div></div>
            <div className="run-pace" role="group" aria-label="Playback mode" aria-describedby="pace-help">
              <button type="button" aria-pressed={playing} onClick={()=>setPace("auto")}><Play/> Autoplay</button>
              <button type="button" aria-pressed={!playing} onClick={()=>setPace("manual")}><StepForward/> Step by step</button>
            </div>
            <small id="pace-help" aria-live="polite">{playing?"Agents advance automatically and wait for your decisions.":"Each message waits for you to continue."}</small>
            {action("Start the AI rescue","photos",Play)}
            <a className="run-text" href="/play?mode=guided">Explore other scenarios <ChevronRight/></a>
            <small>Sample photos · Simulated approvals and deliveries</small></>}
          {messages&&<>
            <Flow links={messages} count={beat+1}/>
            <div className="run-playback" ref={playback}>
              <small>{playing?"Autoplay":pace==="paused"?"Paused":"Step by step"} · Message {beat+1} of {messages.length} · {step==="photos"?"Sample readings":"Simulated offers"}</small>
              <div className="run-controls">
                <button type="button" onClick={()=>setPace(playing?"paused":"auto")}>
                  {playing?<Pause/>:<Play/>}{playing?"Pause":pace==="paused"?"Resume":"Autoplay"}
                </button>
                {playing?<button type="button" onClick={()=>go(next[step])}>Skip ahead <FastForward/></button>:
                  <button type="button" className="run-advance" onClick={advanceMessage}>
                    {lastMessage?(step==="photos"?"Check safety":"View challenge"):"Next message"} <ArrowRight/>
                  </button>}
              </div>
            </div></>}
          {step==="safety"&&<>
            <Flow links={[[2,"You","The chef verified the rice record. Approve just the 38 kg of rice for matching."],[6,0,"Keep the sauce out of donation and feed. Review the trimmings separately."]]}/>
            {action("Approve 38 kg of rice","match",Check)}
            <button className="run-text" onClick={()=>open("Kitchen evidence")}>Review kitchen evidence <ChevronRight/></button>
            <small>Your decision applies only to this simulation.</small></>}
          {step==="challenge"&&<form onSubmit={submit}>
            <label htmlFor="reply">Charity A’s reply · English or Arabic</label>
            <textarea required id="reply" dir="auto" rows={2} maxLength={200} value={reply} disabled={busy} onChange={e=>write(e.target.value)}/>
            {reply===sample&&<p>“Our fridge is full. We can’t accept food now.”</p>}
            <div className="run-samples">{[[sample,"Full fridge"],["We can take only 7 kg","Take 7 kg"],["Maybe later. What time?","Unclear"]].map(([v,label])=>
              <button key={v} type="button" disabled={busy} aria-pressed={reply===v} onClick={()=>write(v)}>{label}</button>)}</div>
            <label>Budget (AED)<input type="number" required min="0" max="150" step="1" value={budget} disabled={busy} onChange={e=>limit(e.target.value)}/></label>
            <label><input type="checkbox" checked={cancelled} disabled={busy} onChange={e=>cancel(e.target.checked)}/> Driver cancelled</label>
            <label><input type="checkbox" checked={override} disabled={busy} onChange={e=>request(e.target.checked)}/> Test a dairy safety override</label>
            <small>Use fictional replies only. The server checks your reply and sample routes. No partner is contacted.</small>
            {error&&<p role="alert">{error} <a href="/play?mode=replay">Open replay</a></p>}
            <button className="run-primary" disabled={busy||!reply.trim()}>{busy?"Checking the plan…":"Run the agents"}<ArrowRight/></button>
          </form>}
          {step==="plan"&&<>
            {input.override&&<div className="run-alert"><ShieldCheck/>Override refused. The sauce stays out of food and feed.</div>}
            {result.status==="clarify"?<Flow links={[[4,"Charity A","How many kilograms can you accept now? Reply with one quantity, for example “We can take 7 kg”."]]}/>:
              <Flow links={[[4,3,result.accepted===0?"Charity A has no space. Move its 22 kg to B and C.":result.accepted===22?"Charity A accepted all 22 kg. Keep both orders.":"Charity A accepted "+result.accepted+" kg. Find space for "+(22-result.accepted)+" kg."],[5,0,result.vehicle?
                result.vehicle.name+" can deliver in "+result.vehicle.minutes+" minutes for AED "+result.vehicle.price+" within the AED "+input.budget+" limit.":
                "The cheapest quote is AED "+Math.min(...result.quotes.map(q=>q.price))+". Request a budget change before dispatch."]]}/>}
            {inspect}
            {result.status==="ready"?<>
              <small>Separate reviewers check feed and compost eligibility.</small>
              {action("Approve simulated delivery","receipt",Check)}
              <button className="run-text" onClick={()=>go("challenge")}>Change the situation</button></>:action(result.status==="blocked"?"Revise the budget":"Clarify the reply","challenge")}
          </>}
          {step==="receipt"&&<>
            <Flow links={[[6,"Supervisor","Separate simulated reviews approved 8 kg of trimmings for feed and 4 kg of sauce for compost."],[5,"You","The charities confirmed 30 kg. Match the final canteen handoff to its delivery receipt."]]}/>
            {action("Simulate QR scan and confirm","report",FileCheck2)}
            <small>No real booking, transfer or signature.</small></>}
          {done&&<>
            <p>{result.accepted===22?"Charity A accepted the full offer.":(22-result.accepted)+" kg found another destination."} Both existing reservations were protected.</p>
            <div className="run-recap"><b>{input.cancelled?"Driver cancellation handled":"Original driver retained"}</b>
            <p>{result.vehicle.name} · AED {result.vehicle.price} of {input.budget} · {result.vehicle.minutes} minutes</p>
            <b>{refusal?"Dairy override refused":"Dairy excluded from food and feed"}</b><p>Only the 30 kg donated count toward meals, at 400 g each.</p></div>
            {inspect}<a className="run-primary" href="/play">Play again <RotateCcw/></a>
            <a className="run-text" href="/play?mode=guided">Explore other scenarios <ChevronRight/></a>
            <small>Illustrative results · No real deliveries</small></>}
        </section>
      </div>
      <footer><ol>{stages.map((name,i)=><li key={name} aria-current={stage===i+1?"step":undefined} data-past={i+1<stage||done}>
        <span>{i+1<stage||done?<Check/>:i+1}</span>{name}</li>)}</ol></footer>
    </div>
    <dialog ref={dialog} onCancel={()=>open("")} aria-labelledby="run-modal">
      <div className="run-dialog-title"><h2 id="run-modal">{panel}</h2><button aria-label="Close" onClick={()=>open("")}><X/></button></div>
      {panel==="Meet the agents"&&<>
        <p>Seven roles share one food rescue. The kitchen photos use sample readings. A local classifier and planning tools process your challenge.</p>
        {agents.map(([name,,,text],i)=><div className="run-event" key={name}><Badge id={i}/><div><b>{name}</b><p>{text}</p></div></div>)}</>}
      {panel==="Decision history"&&<>
        <p>Chef verified the sample weights. You approved 38 kg of rice. An existing canteen order reserved 8 kg before matching.</p>
        {[...runs].reverse().map((r,i)=><details key={r.result.run} open={i===0}><summary>Attempt {runs.length-i} · {r.result.status}</summary>
          <Record {...r} finished={done&&i===0} approvals={approved&&i===0}/></details>)}</>}
      {panel==="Kitchen evidence"&&<><div className="run-pics"><img alt="Scale reading" src="/rescue/scale.webp"/><img alt="Thermometer reading" src="/rescue/temp.webp"/></div><p>Chef Ahmed confirmed 38 kg of rice at 65°C, covered for one hour. The dairy holding time is unknown. No reading is shared between items.</p><SafetyEvidence city="Dubai" expanded topics={["missing_hours","hot","packaging"]}/></>}
      {panel==="Restart the rescue?"&&<><p>This will discard your current simulation.</p><a className="run-primary" href="/play">Restart</a></>}
      <button className="run-text" onClick={()=>open("")}>Return to the rescue</button>
    </dialog>
  </main>;
}
