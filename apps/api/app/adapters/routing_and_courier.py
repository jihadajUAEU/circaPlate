"""
Real Dubai Road Routing (Azure Maps Gen2 Live Traffic) &
Plug-and-Play Cold-Chain Courier Adapter (Quiqup Dubai / Uber Direct / Built-in Engine).
"""

from __future__ import annotations

import uuid
from dataclasses import dataclass
from typing import Optional

import httpx

from app.config import get_settings
from app.seed.dubai_network import haversine_km


@dataclass
class RouteResult:
    distance_km: float
    eta_mins: int
    route_points: list[list[float]]  # [[lat, lng], ...]
    source: str  # "azure_maps" | "haversine"


@dataclass
class CourierBooking:
    provider_label: str
    vehicle: str
    external_booking_id: str
    mode: str  # "quiqup" | "uber_direct" | "simulator"


async def fetch_dubai_road_route(
    origin_lat: float,
    origin_lng: float,
    dest_lat: float,
    dest_lng: float,
) -> RouteResult:
    """
    Query Azure Maps Route Directions API (with live Dubai traffic=true) for real
    turn-by-turn street geometry, road distance, and traffic-aware cold-chain ETA.
    """
    settings = get_settings()
    if settings.azure_maps_key:
        try:
            url = "https://atlas.microsoft.com/route/directions/json"
            params = {
                "api-version": "1.0",
                "subscription-key": settings.azure_maps_key,
                "query": f"{origin_lat},{origin_lng}:{dest_lat},{dest_lng}",
                "traffic": "true",
                "travelMode": "car",
            }
            async with httpx.AsyncClient(timeout=8.0) as client:
                resp = await client.get(url, params=params)
                if resp.status_code == 200:
                    data = resp.json()
                    routes = data.get("routes") or []
                    if routes:
                        r0 = routes[0]
                        summary = r0.get("summary", {})
                        dist_km = round(summary.get("lengthInMeters", 5000) / 1000.0, 1)
                        eta_mins = max(8, int(round(summary.get("travelTimeInSeconds", 900) / 60.0)))
                        raw_pts = r0.get("legs", [{}])[0].get("points", [])
                        # Downsample slightly if huge so JSON stays fast & crisp
                        step = max(1, len(raw_pts) // 80)
                        pts = [[p["latitude"], p["longitude"]] for p in raw_pts[::step]]
                        if raw_pts and pts[-1] != [raw_pts[-1]["latitude"], raw_pts[-1]["longitude"]]:
                            pts.append([raw_pts[-1]["latitude"], raw_pts[-1]["longitude"]])
                        return RouteResult(
                            distance_km=dist_km,
                            eta_mins=eta_mins,
                            route_points=pts,
                            source="azure_maps",
                        )
        except Exception as exc:
            print(f"[Azure Maps routing fallback] {exc}")

    dist = haversine_km(origin_lat, origin_lng, dest_lat, dest_lng)
    return RouteResult(
        distance_km=dist,
        eta_mins=max(11, int(dist * 1.6)),
        route_points=[[origin_lat, origin_lng], [dest_lat, dest_lng]],
        source="haversine",
    )


async def book_cold_chain_courier(
    *,
    tier: int,
    donor_site: str,
    donor_lat: float,
    donor_lng: float,
    recipient_name: str,
    recipient_phone: str,
    recipient_lat: float,
    recipient_lng: float,
    weight_kg: float,
    idempotency_key: str,
) -> CourierBooking:
    """
    Plug-and-play Cold-Chain Courier Adapter:
    - Tier 3 routes to Dubai Bio-Waste Hauler
    - Tier 1/2 uses Quiqup Dubai Staging/Prod API when QUIQUP_API_TOKEN is set,
      or Uber Direct API when UBER_DIRECT_CLIENT_ID + SECRET + CUSTOMER_ID are set,
      falling back cleanly to the built-in Dubai Cold-Chain Dispatch Engine.
    """
    if tier == 3:
        return CourierBooking(
            provider_label="Dubai Bio-Waste Hauler",
            vehicle="Sealed Organic Bin Truck",
            external_booking_id=f"BIO-{uuid.uuid4().hex[:6].upper()}",
            mode="simulator",
        )

    settings = get_settings()

    # 1. Quiqup Dubai API (Staging / Prod)
    if settings.courier_provider == "quiqup" and settings.quiqup_api_token:
        try:
            async with httpx.AsyncClient(timeout=10.0) as client:
                resp = await client.post(
                    f"{settings.quiqup_base_url.rstrip('/')}/orders",
                    headers={
                        "Authorization": f"Bearer {settings.quiqup_api_token}",
                        "Idempotency-Key": idempotency_key,
                    },
                    json={
                        "kind": "partner_same_day",
                        "origin": {
                            "contact_name": donor_site,
                            "coords": [donor_lat, donor_lng],
                        },
                        "destination": {
                            "contact_name": recipient_name,
                            "contact_phone": recipient_phone,
                            "coords": [recipient_lat, recipient_lng],
                        },
                        "items": [{"name": "Chilled Surplus Food Trays (<=5C)", "weight_kg": weight_kg}],
                    },
                )
                if resp.status_code in (200, 201):
                    data = resp.json()
                    order_id = str(data.get("id") or data.get("order", {}).get("id") or idempotency_key)
                    return CourierBooking(
                        provider_label="Quiqup Cold-Chain (Live API)",
                        vehicle="Chilled Van (3.5°C)",
                        external_booking_id=order_id,
                        mode="quiqup",
                    )
        except Exception as exc:
            print(f"[Quiqup API fallback] {exc}")

    # 2. Uber Direct API (OAuth2 Client Credentials)
    if (
        settings.courier_provider == "uber_direct"
        and settings.uber_direct_client_id
        and settings.uber_direct_client_secret
        and settings.uber_direct_customer_id
    ):
        try:
            async with httpx.AsyncClient(timeout=10.0) as client:
                tok_res = await client.post(
                    "https://auth.uber.com/oauth/v2/token",
                    data={
                        "client_id": settings.uber_direct_client_id,
                        "client_secret": settings.uber_direct_client_secret,
                        "grant_type": "client_credentials",
                        "scope": "eats.deliveries",
                    },
                )
                if tok_res.status_code == 200:
                    access_token = tok_res.json().get("access_token")
                    deliv_res = await client.post(
                        f"https://api.uber.com/v1/customers/{settings.uber_direct_customer_id}/deliveries",
                        headers={
                            "Authorization": f"Bearer {access_token}",
                            "Idempotency-Key": idempotency_key,
                        },
                        json={
                            "pickup_name": donor_site,
                            "pickup_latitude": donor_lat,
                            "pickup_longitude": donor_lng,
                            "dropoff_name": recipient_name,
                            "dropoff_phone_number": recipient_phone,
                            "dropoff_latitude": recipient_lat,
                            "dropoff_longitude": recipient_lng,
                            "manifest_items": [
                                {"name": "Chilled Food Surplus Trays", "quantity": 1, "size": "large"}
                            ],
                        },
                    )
                    if deliv_res.status_code in (200, 201):
                        d_id = str(deliv_res.json().get("id") or idempotency_key)
                        return CourierBooking(
                            provider_label="Uber Direct Chilled (Live API)",
                            vehicle="Insulated Cargo Van (4°C)",
                            external_booking_id=d_id,
                            mode="uber_direct",
                        )
        except Exception as exc:
            print(f"[Uber Direct API fallback] {exc}")

    # 3. Default Built-in Dubai Cold-Chain Dispatch Engine
    if tier == 1:
        return CourierBooking(
            provider_label="Quiqup Cold-Chain Van",
            vehicle="Chilled Van (3.5°C)",
            external_booking_id=f"QP-{uuid.uuid4().hex[:6].upper()}",
            mode="simulator",
        )
    return CourierBooking(
        provider_label="Uber Direct Chilled",
        vehicle="Insulated Cargo Van (4°C)",
        external_booking_id=f"UD-{uuid.uuid4().hex[:6].upper()}",
        mode="simulator",
    )
