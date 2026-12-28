import {LiveRescue} from "@/components/LiveRescue";
import "./live.css";

export default async function Page({searchParams}) {
  const {scenario,lang}=await searchParams;
  return <LiveRescue initialScenario={["farm","hotel"].includes(scenario)?scenario:"circular"} language={lang==="ar"?"ar":lang==="en"?"en":null}/>;
}
