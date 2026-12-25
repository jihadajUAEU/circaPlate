"use client";
import {useState} from "react";
import {Button} from "./ui/button";
import {api} from "./workspaceApi";
export function simulation(id,path,data){

  return api(path,{headers:{Authorization:"","X-Demo":id,"X-Demo-Role":"demo","Content-Type":"application/json"},
    ...(data?{method:"POST",body:JSON.stringify(data)}:{})});
}
export function Practice({scenario="circular",t,children}){
  const [blocked,setBlocked]=useState(false);
  return <><Button type="button" className="practice-start" onClick={()=>{
    setBlocked(!openPractice(crypto.randomUUID(),"/rescues",null,scenario,t("en","ar")));
  }}>{children||t("Try it yourself ↗","جرّب بنفسك ↖")}</Button>
  {blocked && <small role="alert">{t("Allow a new tab for this practice.","اسمح بفتح علامة تبويب للتدريب.")}</small>}</>
}

export function openPractice(id, path, draft, scenario,lang){
  const tab=window.open("about:blank","_blank");
  if(!tab)return false;
  tab.opener=null;
  const storage=tab.sessionStorage;
  storage.removeItem("operator");
  storage.practice=id;
  if(scenario){
    storage.exerciseStart={hotel:"intake",circular:"circular",farm:"farm_start"}[scenario];
    storage.exerciseLang=lang;
  }
  storage.practiceChoice="manual";
  storage.demoRole="demo";
  storage.removeItem("demoPartner");
  if(draft){
    storage.customRescue=id;
    storage.setItem("liveDraft:"+id,JSON.stringify(draft));
  }
  tab.location.replace(path);
  return true;
}
