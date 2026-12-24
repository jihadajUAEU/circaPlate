"""Fixed Azure Maps operations. Never expose a key or forward arbitrary parameters."""
import html
import os
import re

import httpx
from fastapi import APIRouter, Response
from pydantic import BaseModel, Field

from app.ledger import ledger

router = APIRouter(prefix="/api/maps")
DAILY = {"tile": 1500, "attribution": 35, "route": 20}
ROAD = {"api-version": "2024-04-01", "tilesetId": "microsoft.base.road"}


async def reserve(meter):
    # One committed upsert shared by every replica and workspace. No retries or refunds.
    if not ledger.pool:
        return False
    return await ledger.pool.fetchval("""
        INSERT INTO maps_usage(day, meter, used)
        VALUES ((now() AT TIME ZONE 'UTC')::date, $1, 1)
        ON CONFLICT(day, meter) DO UPDATE SET used = maps_usage.used + 1
        WHERE maps_usage.used < $2 RETURNING used
    """, meter, DAILY[meter])


async def azure(meter, path, params, body=None):
    key = os.getenv("AZURE_MAPS_KEY")
    if not key or (meter == "route" and os.getenv("AZURE_MAPS_ROUTING") != "enabled"):
        return None
    try:
        if not await reserve(meter):
            return None
    except Exception:
        # A failed/ambiguous database reservation must never result in Azure traffic.
        return None
    try:
        async with httpx.AsyncClient(timeout=5) as client:
            response = await client.request("POST" if body else "GET", "https://atlas.microsoft.com/" + path,
                                            headers={"subscription-key": key}, params=params, json=body)
            if response.status_code == 200:
                return response.content if meter == "tile" else response.json()
    except (httpx.HTTPError, ValueError):
        pass
    return None


@router.get("/tile/{z}/{x}/{y}")
async def tile(z: int, x: int, y: int):
    if 0 <= z <= 19 and 0 <= x < 2**z and 0 <= y < 2**z:
        data = await azure("tile", "map/tile", dict(ROAD, zoom=z, x=x, y=y, tileSize=256))
        if data and data.startswith(b"\x89PNG"):
            return Response(data, media_type="image/png")
    return Response(status_code=204)


@router.get("/credits")
async def credits(z: int, west: float, south: float, east: float, north: float):
    if 0 <= z <= 19 and -180 <= west < east <= 180 and -90 <= south < north <= 90:
        bounds = f"{west},{south},{east},{north}"
        result = await azure("attribution", "map/attribution", dict(ROAD, zoom=z, bounds=bounds))
        if result and result.get("copyrights"):
            return {"credit": html.unescape(re.sub("<[^>]+>", "", " · ".join(result["copyrights"])))}
    return {"credit": None}


class Point(BaseModel):
    lat: float = Field(ge=-90, le=90)
    lng: float = Field(ge=-180, le=180)


@router.post("/drive")
async def drive(origin: Point, destination: Point):
    points = [{"type": "Feature", "geometry": {"type": "Point", "coordinates": [p.lng, p.lat]},
               "properties": {"pointType": "waypoint"}} for p in (origin, destination)]
    result = await azure("route", "route/directions", {"api-version": "2025-01-01"},
                         dict(type="FeatureCollection", features=points,
                              optimizeRoute="fastestWithTraffic", travelMode="driving"))
    for route in (result or {}).get("features", []):
        for part in route.get("features", []):
            p = part.get("properties", {})
            if p.get("type") == "RoutePath" and p.get("durationTrafficInSeconds") is not None:
                return {"meters": p["distanceInMeters"], "seconds": p["durationTrafficInSeconds"]}
    return {"seconds": None}
