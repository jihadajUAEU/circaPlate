"use client";

import React from "react";
import type { AllocationLeg, RecipientNode } from "@/types/rescue";

interface Props {
  recipients: RecipientNode[];
  allocations: AllocationLeg[];
}

// Map Dubai WGS84 bounds to clean SVG viewport (420 x 260)
const MIN_LAT = 25.09;
const MAX_LAT = 25.29;
const MIN_LNG = 55.17;
const MAX_LNG = 55.44;

function project(lat: number, lng: number): { x: number; y: number } {
  const x = 30 + ((lng - MIN_LNG) / (MAX_LNG - MIN_LNG)) * 360;
  const y = 230 - ((lat - MIN_LAT) / (MAX_LAT - MIN_LAT)) * 200;
  return { x: Math.max(24, Math.min(396, x)), y: Math.max(24, Math.min(236, y)) };
}

const DONOR = project(25.2425, 55.3412);

export function DubaiLiveMap({ recipients, allocations }: Props) {
  return (
    <div className="rounded-xl border border-slate-800 bg-[#0b1116] p-3">
      <div className="mb-2 flex items-center justify-between">
        <div>
          <h3 className="text-xs font-semibold tracking-wider text-slate-300 uppercase">
            Dubai Live 3-Tier Cold-Chain Graph (PostGIS)
          </h3>
          <p className="text-[11px] text-slate-500">
            Real-time fridge capacity locks & autonomous rerouting
          </p>
        </div>
        <div className="flex items-center gap-2 text-[10px]">
          <span className="flex items-center gap-1 text-emerald-400">
            <span className="h-2 w-2 rounded-full bg-emerald-400" /> T1 Charity
          </span>
          <span className="flex items-center gap-1 text-sky-400">
            <span className="h-2 w-2 rounded-full bg-sky-400" /> T2 B2B
          </span>
          <span className="flex items-center gap-1 text-amber-400">
            <span className="h-2 w-2 rounded-full bg-amber-400" /> T3 Compost
          </span>
        </div>
      </div>

      <svg
        viewBox="0 0 420 260"
        className="w-full rounded-lg border border-slate-800/80 bg-[#070d12]"
        role="img"
        aria-label="Dubai cold-chain 3-tier food rescue routing map"
      >
        {/* Subtle grid & Dubai coastline accent */}
        <defs>
          <pattern id="grid" width="30" height="30" patternUnits="userSpaceOnUse">
            <path
              d="M 30 0 L 0 0 0 30"
              fill="none"
              stroke="rgba(148,163,184,0.06)"
              strokeWidth="1"
            />
          </pattern>
        </defs>
        <rect width="420" height="260" fill="url(#grid)" />
        <path
          d="M 0 110 Q 95 95, 190 55 T 390 15"
          fill="none"
          stroke="rgba(14,165,233,0.18)"
          strokeWidth="16"
        />
        <text x="26" y="42" fill="rgba(56,189,248,0.35)" fontSize="9" fontWeight="600">
          ARABIAN GULF
        </text>
        <text x="280" y="248" fill="rgba(148,163,184,0.3)" fontSize="8">
          DUBAI METROPOLITAN CORRIDOR
        </text>

        {/* Active & Superseded Route Lines */}
        {allocations.map((leg) => {
          const dst = project(leg.recipient_lat, leg.recipient_lng);
          const isSuperseded = leg.status === "SUPERSEDED";
          const stroke = isSuperseded
            ? "#ef4444"
            : leg.tier === 1
            ? "#10b981"
            : leg.tier === 2
            ? "#38bdf8"
            : "#f59e0b";

          return (
            <g key={leg.id}>
              <line
                x1={DONOR.x}
                y1={DONOR.y}
                x2={dst.x}
                y2={dst.y}
                stroke={stroke}
                strokeWidth={isSuperseded ? 1.5 : 2.5}
                strokeOpacity={isSuperseded ? 0.45 : 0.9}
                strokeDasharray={isSuperseded ? "3 4" : undefined}
                className={isSuperseded ? "" : "route-animated"}
              />
              <rect
                x={(DONOR.x + dst.x) / 2 - 22}
                y={(DONOR.y + dst.y) / 2 - 8}
                width="44"
                height="15"
                rx="4"
                fill="#0b1116"
                stroke={stroke}
                strokeWidth="0.8"
              />
              <text
                x={(DONOR.x + dst.x) / 2}
                y={(DONOR.y + dst.y) / 2 + 2.5}
                textAnchor="middle"
                fill={stroke}
                fontSize="8"
                fontWeight="700"
              >
                {isSuperseded ? "FULL" : `${leg.allocated_kg}kg`}
              </text>
            </g>
          );
        })}

        {/* Recipient Nodes */}
        {recipients.map((node) => {
          const p = project(node.lat, node.lng);
          const isFull = node.available_fridge_kg <= 0 && node.tier !== 3;
          const color = isFull
            ? "#ef4444"
            : node.tier === 1
            ? "#10b981"
            : node.tier === 2
            ? "#38bdf8"
            : "#f59e0b";
          return (
            <g key={node.id}>
              <circle cx={p.x} cy={p.y} r="6.5" fill={color} fillOpacity="0.22" stroke={color} strokeWidth="1.8" />
              <circle cx={p.x} cy={p.y} r="2.6" fill={color} />
              <text
                x={p.x}
                y={p.y + 16}
                textAnchor="middle"
                fill={isFull ? "#fca5a5" : "#cbd5e1"}
                fontSize="8.5"
                fontWeight="600"
              >
                {node.short_label}
              </text>
              <text
                x={p.x}
                y={p.y + 25}
                textAnchor="middle"
                fill="#64748b"
                fontSize="7.2"
              >
                {node.tier === 3 ? "500kg cap" : isFull ? "FRIDGE FULL" : `${node.available_fridge_kg}kg free`}
              </text>
            </g>
          );
        })}

        {/* Donor Hotel Node */}
        <g>
          <circle cx={DONOR.x} cy={DONOR.y} r="9" fill="#a855f7" fillOpacity="0.25" stroke="#c084fc" strokeWidth="2" />
          <circle cx={DONOR.x} cy={DONOR.y} r="3.5" fill="#e9d5ff" />
          <text x={DONOR.x} y={DONOR.y - 13} textAnchor="middle" fill="#e9d5ff" fontSize="8.5" fontWeight="700">
            Donor Hotel (Kitchen)
          </text>
        </g>
      </svg>
    </div>
  );
}
