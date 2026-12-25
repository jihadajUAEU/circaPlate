"use client";
import {useEffect,useRef,useState} from "react";
import {Mic} from "lucide-react";
import {Button} from "./ui/button";
import {api} from "./workspaceApi";

// Only accept one bare number. Never parse a range or infer units.
export function VoiceReading({t,apply}) {
  const recorder=useRef(null);
  const [phase,setPhase]=useState("idle");
  const [text,setText]=useState("");
  const numeric=text.trim().replace(/[٠-٩]/g,c=>String(c.charCodeAt(0)-1632)).replace("٫",".").replace(/[.。]$/,"");
  const error=()=>setPhase("error");
  useEffect(()=>{
    recorder.current=null;
    return ()=>{
    const r=recorder.current;
    if (r) {
      r.onstop=null;
      r.stream.getTracks().forEach(track=>track.stop());
    }
    recorder.current=false;
    };
  },[]);
  async function record() {
    if (phase==="recording") { recorder.current.stop(); return; }
    setText(""); setPhase("waiting");
    let stream;
    try {
      stream=await navigator.mediaDevices.getUserMedia({audio:true});
      const stop=()=>stream.getTracks().forEach(track=>track.stop());
      if (recorder.current===false) {stop();return;}
      const r=new MediaRecorder(stream);
      recorder.current=r;
      const chunks=[];
      r.ondataavailable=e=>chunks.push(e.data);
      r.onstop=async()=>{
        stop();
        setPhase("waiting");
        const form=new FormData();
        form.append("audio",new Blob(chunks,{type:r.mimeType}),"measurement.webm");
        try {
          const result=await api("check-reading",{method:"POST",body:form});
          setText(result.transcript);
          setPhase("idle");
        } catch {error();}
      };
      r.start();
      setPhase("recording");
      setTimeout(()=>{if(r.state==="recording") r.stop();},10000);
    } catch {
      stream?.getTracks().forEach(track=>track.stop());
      error();
    }
  }
  return <div>
    <Button type="button" disabled={phase==="waiting"} onClick={record}>
      <Mic size={15}/>{phase==="waiting"?"…":phase==="recording"?t("Stop recording","إيقاف التسجيل"):t("Speak number","انطق الرقم")}
    </Button>
    <small aria-live="polite">{phase==="error"?t("Recording unavailable. Type the reading.","التسجيل غير متاح. اكتب القياس."):
      text || t("Say only the number in the unit shown.","انطق الرقم فقط بالوحدة المعروضة.")}</small>
    {text && (/^-?\d+(\.\d+)?$/.test(numeric)?
      <Button type="button" onClick={()=>{apply(Number(numeric));setText("");}}>{t("Use reading","استخدم القياس")} · {numeric}</Button>:
      <small>{t("Check the transcript and type the reading.","راجع النص وأدخل القياس.")}</small>)}
  </div>;
}
