"use client";

import React, { useEffect, useRef } from "react";
import type { AllocationLeg, RecipientNode } from "@/types/rescue";

interface Props {
  recipients: RecipientNode[];
  allocations?: AllocationLeg[];
  heightClass?: string;
}

const DONOR_COORDS: [number, number] = [25.2425, 55.3412];

export function DubaiLeafletMap({
  recipients,
  allocations = [],
  heightClass = "h-[360px]",
}: Props) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<import("leaflet").Map | null>(null);
  const layerGroupRef = useRef<import("leaflet").LayerGroup | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function initMap() {
      if (!containerRef.current || mapRef.current) return;
      const L = (await import("leaflet")).default;
      if (cancelled || !containerRef.current) return;

      const isDark = document.documentElement.classList.contains("dark");
      const map = L.map(containerRef.current, {
        center: [25.192, 55.295],
        zoom: 11,
        zoomControl: true,
        scrollWheelZoom: false,
      });

      const tileUrl = isDark
        ? "https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png"
        : "https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png";

      L.tileLayer(tileUrl, {
        attribution: "&copy; OpenStreetMap &copy; CARTO",
        maxZoom: 18,
      }).addTo(map);

      mapRef.current = map;
      layerGroupRef.current = L.layerGroup().addTo(map);
      drawOverlays(L);
    }

    function drawOverlays(L: typeof import("leaflet")) {
      const group = layerGroupRef.current;
      if (!group) return;
      group.clearLayers();

      // Donor Hotel Marker
      L.circleMarker(DONOR_COORDS, {
        radius: 9,
        color: "#7c3aed",
        fillColor: "#8b5cf6",
        fillOpacity: 0.9,
        weight: 2.5,
      })
        .bindPopup("<strong>Jumeirah Creekside Hotel</strong><br/>Commercial Donor Kitchen")
        .addTo(group);

      // Recipient Markers
      recipients.forEach((node) => {
        const isFull = node.available_fridge_kg <= 0 && node.tier !== 3;
        const color = isFull
          ? "#dc2626"
          : node.tier === 1
          ? "#059669"
          : node.tier === 2
          ? "#0284c7"
          : "#d97706";

        L.circleMarker([node.lat, node.lng], {
          radius: 7.5,
          color,
          fillColor: color,
          fillOpacity: 0.85,
          weight: 2,
        })
          .bindPopup(
            `<strong>${node.name}</strong><br/>Tier ${node.tier} • ${node.area}<br/>` +
              (node.tier === 3
                ? "Organic Bio-Energy Capacity: 500 kg"
                : isFull
                ? "<span style='color:#dc2626;font-weight:700'>FRIDGE FULL (0 kg free)</span>"
                : `Available Fridge: <strong>${node.available_fridge_kg} / ${node.max_fridge_kg} kg</strong>`)
          )
          .addTo(group);
      });

      // Active & Superseded Cold-Chain Route Polylines
      allocations.forEach((leg) => {
        const isSuperseded = leg.status === "SUPERSEDED";
        const color = isSuperseded
          ? "#dc2626"
          : leg.tier === 1
          ? "#059669"
          : leg.tier === 2
          ? "#0284c7"
          : "#d97706";

        const coords: [number, number][] =
          leg.route_points && leg.route_points.length >= 2
            ? leg.route_points
            : [DONOR_COORDS, [leg.recipient_lat, leg.recipient_lng]];

        L.polyline(coords, {
          color,
          weight: isSuperseded ? 2 : 3.5,
          opacity: isSuperseded ? 0.45 : 0.92,
          dashArray: isSuperseded ? "4 6" : undefined,
        })
          .bindTooltip(
            isSuperseded
              ? `${leg.recipient_name}: SUPERSEDED (Fridge Full)`
              : `Tier ${leg.tier} • ${leg.allocated_kg} kg • ${leg.distance_km} km • Live ETA ${leg.courier_eta_mins}m`,
            { sticky: true }
          )
          .addTo(group);
      });
    }

    initMap();
    return () => {
      cancelled = true;
    };
  }, []);

  // Re-draw markers & routes when recipients or allocations change
  useEffect(() => {
    async function refresh() {
      if (!layerGroupRef.current) return;
      const L = (await import("leaflet")).default;
      const group = layerGroupRef.current;
      group.clearLayers();

      L.circleMarker(DONOR_COORDS, {
        radius: 9,
        color: "#7c3aed",
        fillColor: "#8b5cf6",
        fillOpacity: 0.9,
        weight: 2.5,
      })
        .bindPopup("<strong>Jumeirah Creekside Hotel</strong><br/>Commercial Donor Kitchen")
        .addTo(group);

      recipients.forEach((node) => {
        const isFull = node.available_fridge_kg <= 0 && node.tier !== 3;
        const color = isFull
          ? "#dc2626"
          : node.tier === 1
          ? "#059669"
          : node.tier === 2
          ? "#0284c7"
          : "#d97706";

        L.circleMarker([node.lat, node.lng], {
          radius: 7.5,
          color,
          fillColor: color,
          fillOpacity: 0.85,
          weight: 2,
        })
          .bindPopup(
            `<strong>${node.name}</strong><br/>Tier ${node.tier} • ${node.area}<br/>` +
              (node.tier === 3
                ? "Organic Bio-Energy Capacity: 500 kg"
                : isFull
                ? "<span style='color:#dc2626;font-weight:700'>FRIDGE FULL (0 kg free)</span>"
                : `Available Fridge: <strong>${node.available_fridge_kg} / ${node.max_fridge_kg} kg</strong>`)
          )
          .addTo(group);
      });

      allocations.forEach((leg) => {
        const isSuperseded = leg.status === "SUPERSEDED";
        const color = isSuperseded
          ? "#dc2626"
          : leg.tier === 1
          ? "#059669"
          : leg.tier === 2
          ? "#0284c7"
          : "#d97706";

        const coords: [number, number][] =
          leg.route_points && leg.route_points.length >= 2
            ? leg.route_points
            : [DONOR_COORDS, [leg.recipient_lat, leg.recipient_lng]];

        L.polyline(coords, {
          color,
          weight: isSuperseded ? 2 : 3.5,
          opacity: isSuperseded ? 0.45 : 0.92,
          dashArray: isSuperseded ? "4 6" : undefined,
        })
          .bindTooltip(
            isSuperseded
              ? `${leg.recipient_name}: SUPERSEDED (Fridge Full)`
              : `Tier ${leg.tier} • ${leg.allocated_kg} kg • ${leg.distance_km} km • Live ETA ${leg.courier_eta_mins}m`,
            { sticky: true }
          )
          .addTo(group);
      });
    }
    refresh();
  }, [recipients, allocations]);

  useEffect(() => {
    return () => {
      mapRef.current?.remove();
      mapRef.current = null;
    };
  }, []);

  return (
    <div
      ref={containerRef}
      className={`w-full overflow-hidden rounded-xl border border-[var(--border-hairline)] ${heightClass}`}
      aria-label="Interactive Dubai cold-chain rescue routing map"
    />
  );
}
