import "@fontsource/instrument-serif/latin-400.css";
import { RescueGame } from "./RescueGame";
import FoodRescue from "./FoodRescue";
import "./game.css";
import "./run.css";

export const metadata = {
  title: "SaveEveryBite · Agentic Rescue",
  description: "Play a simulated Dubai food rescue. Review evidence, negotiate a reroute and account for every kilogram.",
};

export default async function Page({searchParams}) {
  const {mode} = await searchParams;
  if (!mode || mode === "autonomous") return <FoodRescue/>;
  const start = mode === "replay" ? 31 : mode === "hotel" ? 23 :
    mode === "farm" ? 25 : mode === "ar" ? 30 : 1;
  return <RescueGame start={start}/>;
}
