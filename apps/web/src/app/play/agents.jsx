import {Workflow, ScanEye, ShieldCheck, Route, MessagesSquare, Truck, Sprout} from "lucide-react";

export const agents = [
  ["Lead Agent", Workflow, "#d3e7b4", "Coordinates the food rescue and pauses for approval."],
  ["Food Recognition Agent", ScanEye, "#beddfc", "Links the sample photos to a kitchen record for review."],
  ["Food Safety Agent", ShieldCheck, "#ffda93", "Checks each item and keeps missing evidence on hold."],
  ["Matching Agent", Route, "#d7cef6", "Finds available space and protects accepted offers."],
  ["Negotiation Agent", MessagesSquare, "#bce1cf", "Interprets an English or Arabic reply and asks when unclear."],
  ["Delivery Agent", Truck, "#bfd3ec", "Checks transport quotes against the budget and deadline."],
  ["Recovery Agent", Sprout, "#f2bf9e", "Keeps animal feed and compost decisions separate."],
];

export function Badge({id}) {
  const [name, Icon, color] = agents[id];
  return <i className="role-disc" title={name} style={{backgroundColor:color}}><Icon aria-hidden/></i>;
}
