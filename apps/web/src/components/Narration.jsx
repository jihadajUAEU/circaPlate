import {useEffect, useRef, useState} from "react";
import {Volume2, VolumeX, RotateCcw} from "lucide-react";
import {Button} from "./ui/button";
import lines from "./narration.json";

const speakers={
  host:["Narrator","الراوي"], safety:["Food Safety Agent","وكيل سلامة الغذاء"],
  matching:["Matching Agent","وكيل المطابقة"], dispatch:["Delivery Agent","وكيل التوصيل"],
  impact:["Lead Agent","الوكيل الرئيسي"]
};

export function clipFor(history,scenario) {
  const step=history.at(-1)?.step;
  const donated=["take_all","take_ten"].includes(history[3]?.step);
  if(step==="dropoff"){
    if(donated)return "all_donated";
    if(scenario==="hotel")return "hotel_drop";
  }
  if(step==="feed_receive"){
    if(history.some(row=>row.step==="feed_decline"))return "compost_receipt";
    if(scenario==="farm")return "farm_receipt";
  }
  if(step==="recover"){
    if(scenario==="hotel")return "hotel_recover";
    if(donated)return "all_recover";
  }
  return step;
}

export function useNarration({clip,t,enabled,toggle,paused,busy,volume,setVolume}) {
  const player=useRef(null);
  const [state,setState]=useState({});
  const [repeat,replay]=useState(0);
  const [muted,mute]=useState(false);
  const line=lines[clip];
  const src=enabled && line?"/voice/"+t("en","ar")+"/"+clip+".mp3":null;
  const key=src && src+"#"+repeat;
  const current=state.key===key?state.status:"loading";
  const waiting=!!src && !["ended","failed"].includes(current);

  useEffect(()=>{
    const audio=player.current;
    if(!src){
      audio.pause();
      audio.removeAttribute("src");
      audio.load();
      setState({});
      return;
    }
    audio.src=src;
    setState({key,status:"loading"});
    return ()=>audio.pause();
  },[key,src]);

  useEffect(()=>{
    const audio=player.current;
    audio.volume=volume;
    audio.muted=muted;
  },[volume,muted,key]);

  useEffect(()=>{
    const audio=player.current;
    if(!waiting || paused || busy){audio.pause();return}
    let active=true;
    const update=status=>{if(active)setState({key,status})};
    const fail=()=>{audio.pause();update("failed")};
    // A blocked or stalled audio request must never block a rescue.
    const watchdog=setTimeout(fail,18000);
    audio.onended=()=>update("ended");
    audio.onerror=fail;
    audio.onplaying=()=>update("playing");
    audio.play().catch(()=>{if(active)fail()});
    return ()=>{
      active=false;
      clearTimeout(watchdog);
      audio.onended=audio.onerror=audio.onplaying=null;
      audio.pause();
    };
  },[key,waiting,paused,busy]);

  const controls=<div className="voice-controls">
    <audio ref={player} preload="none"/>
    <Button type="button" aria-pressed={enabled} onClick={()=>toggle(!enabled)}>
      {enabled?<Volume2 size={16}/>:<VolumeX size={16}/>}
      {enabled?t("Narration on","التعليق مفعّل"):t("Narration off","التعليق متوقف")}
    </Button>
    {enabled && <>
      <Button onClick={()=>mute(!muted)} aria-label={muted?t("Unmute","تشغيل الصوت"):t("Mute","كتم الصوت")}>
        {muted?<VolumeX size={16}/>:<Volume2 size={16}/>}
      </Button>
      <input type="range" aria-label={t("Narration volume","مستوى الصوت")} min="0" max="1" step="0.05"
        value={volume} onChange={e=>{setVolume(Number(e.target.value));mute(false)}}/>
      {src && <Button disabled={paused||busy} aria-label={t("Replay narration","إعادة التعليق")} onClick={()=>replay(r=>r+1)}><RotateCcw size={15}/></Button>}
    </>}
  </div>;
  const caption=src && <div className="voice-caption" data-speaking={current==="playing"&&!busy&&!paused&&!muted&&volume>0}>
    <b><i aria-hidden="true"/>{t(...speakers[line[0]])}</b> · {t(line[1],line[2])}
    {current==="failed" && <small>{t("Audio unavailable. Continuing with captions.","الصوت غير متاح. يستمر العرض بالنص.")}</small>}
  </div>;
  return {controls,caption,waiting};
}
