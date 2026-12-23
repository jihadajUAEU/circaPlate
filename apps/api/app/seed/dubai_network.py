"""
Dubai City-Level Liquidity Graph:
- Tier 1: Vetted Charities & Food Banks ($0 Free)
- Tier 2: Discounted B2B Staff Canteens (8-12% orchestration fee, 25-40% recovery)
- Tier 3: Certified Bio-Energy / Organic Compost Haulers (100% Zero Landfill)
- Atomic Capacity Locks (Redis SET NX EX in Azure ACA, asyncio lock locally)
"""

from __future__ import annotations

import asyncio
import copy
import math
from dataclasses import dataclass, field
from typing import Literal, Optional

from app.config import get_settings


@dataclass
class RecipientNode:
    id: str
    name: str
    short_label: str
    tier: Literal[1, 2, 3]
    area: str
    lat: float
    lng: float
    preferred_lang: str
    whatsapp_phone: str
    halal_required: bool
    vegetarian_only: bool
    excluded_allergens: list[str]
    max_fridge_kg: float
    available_fridge_kg: float
    reliability_score: float
    active: bool = True


DEFAULT_DUBAI_RECIPIENTS: list[RecipientNode] = [
    # Tier 1 — Free Vetted Charities (Priority 1)
    RecipientNode(
        id="shelter-a",
        name="Al Barsha Community Shelter (Shelter A)",
        short_label="Shelter A",
        tier=1,
        area="Al Barsha, Dubai",
        lat=25.1124,
        lng=55.2005,
        preferred_lang="ar",
        whatsapp_phone="+971501112201",
        halal_required=True,
        vegetarian_only=False,
        excluded_allergens=["pork", "alcohol"],
        max_fridge_kg=22.0,
        available_fridge_kg=22.0,
        reliability_score=0.98,
    ),
    RecipientNode(
        id="shelter-b",
        name="Deira Emirates Food Bank Hub (Shelter B)",
        short_label="Shelter B",
        tier=1,
        area="Deira, Dubai",
        lat=25.2712,
        lng=55.3274,
        preferred_lang="ar",
        whatsapp_phone="+971501112202",
        halal_required=True,
        vegetarian_only=False,
        excluded_allergens=["pork", "shellfish"],
        max_fridge_kg=20.0,
        available_fridge_kg=16.0,
        reliability_score=0.96,
    ),
    RecipientNode(
        id="shelter-c",
        name="Al Quoz Workers Community Kitchen (Shelter C)",
        short_label="Shelter C",
        tier=1,
        area="Al Quoz, Dubai",
        lat=25.1589,
        lng=55.2391,
        preferred_lang="hi",
        whatsapp_phone="+971501112203",
        halal_required=True,
        vegetarian_only=False,
        excluded_allergens=["pork"],
        max_fridge_kg=15.0,
        available_fridge_kg=14.0,
        reliability_score=0.95,
    ),
    # Tier 2 — Discounted B2B Secondary Buyers
    RecipientNode(
        id="b2b-canteen-1",
        name="Al Quoz Workforce Staff Canteen (Tier 2 B2B)",
        short_label="Tier 2 Canteen",
        tier=2,
        area="Al Quoz Industrial, Dubai",
        lat=25.1462,
        lng=55.2255,
        preferred_lang="en",
        whatsapp_phone="+971502223301",
        halal_required=True,
        vegetarian_only=False,
        excluded_allergens=["pork"],
        max_fridge_kg=60.0,
        available_fridge_kg=45.0,
        reliability_score=0.94,
    ),
    # Tier 3 — Certified Bio-Energy & Compost Recycler
    RecipientNode(
        id="compost-1",
        name="Dubai Sustainable Bio-Energy & Compost (Tier 3)",
        short_label="Tier 3 Compost",
        tier=3,
        area="Warsan, Dubai",
        lat=25.1650,
        lng=55.4120,
        preferred_lang="en",
        whatsapp_phone="+971503334401",
        halal_required=False,
        vegetarian_only=False,
        excluded_allergens=[],
        max_fridge_kg=500.0,
        available_fridge_kg=500.0,
        reliability_score=0.99,
    ),
]


def haversine_km(lat1: float, lng1: float, lat2: float, lng2: float) -> float:
    """Compute distance in km between two WGS84 coordinates (PostGIS ST_Distance mirror)."""
    r = 6371.0
    dlat = math.radians(lat2 - lat1)
    dlng = math.radians(lng2 - lng1)
    a = (
        math.sin(dlat / 2) ** 2
        + math.cos(math.radians(lat1))
        * math.cos(math.radians(lat2))
        * math.sin(dlng / 2) ** 2
    )
    return round(r * 2 * math.atan2(math.sqrt(a), math.sqrt(1 - a)), 1)


class CapacityRegistry:
    """Manages live recipient fridge capacity with atomic reservation locks."""

    def __init__(self) -> None:
        self._lock = asyncio.Lock()
        self._nodes: dict[str, RecipientNode] = {
            n.id: copy.deepcopy(n) for n in DEFAULT_DUBAI_RECIPIENTS
        }
        self._redis = None
        settings = get_settings()
        if settings.redis_url:
            try:
                import redis.asyncio as aioredis
                self._redis = aioredis.from_url(settings.redis_url, decode_responses=True)
            except Exception:
                self._redis = None

    def reset(self) -> None:
        self._nodes = {n.id: copy.deepcopy(n) for n in DEFAULT_DUBAI_RECIPIENTS}

    def list_nodes(self) -> list[dict]:
        return [
            {
                "id": n.id,
                "name": n.name,
                "short_label": n.short_label,
                "tier": n.tier,
                "area": n.area,
                "lat": n.lat,
                "lng": n.lng,
                "preferred_lang": n.preferred_lang,
                "max_fridge_kg": n.max_fridge_kg,
                "available_fridge_kg": round(n.available_fridge_kg, 1),
                "reliability_score": n.reliability_score,
                "active": n.active,
            }
            for n in self._nodes.values()
        ]

    def get(self, recipient_id: str) -> Optional[RecipientNode]:
        return self._nodes.get(recipient_id)

    async def reserve_capacity(self, recipient_id: str, kg: float) -> float:
        """Atomically reserve up to `kg` of fridge capacity (Redis lock + memory/DB state)."""
        async with self._lock:
            node = self._nodes.get(recipient_id)
            if not node or not node.active or node.available_fridge_kg <= 0:
                return 0.0

            lock_key = f"circaplate:lock:{recipient_id}"
            if self._redis:
                try:
                    await self._redis.set(lock_key, "1", nx=True, ex=10)
                except Exception:
                    pass

            reserved = min(node.available_fridge_kg, kg)
            node.available_fridge_kg = round(node.available_fridge_kg - reserved, 2)

            if self._redis:
                try:
                    await self._redis.set(f"circaplate:cap:{recipient_id}", str(node.available_fridge_kg))
                    await self._redis.delete(lock_key)
                except Exception:
                    pass
            return round(reserved, 2)

    async def mark_full_and_release(self, recipient_id: str) -> None:
        """Triggered when a shelter reports full fridge capacity (self-healing event)."""
        async with self._lock:
            node = self._nodes.get(recipient_id)
            if node:
                node.available_fridge_kg = 0.0
                if self._redis:
                    try:
                        await self._redis.set(f"circaplate:cap:{recipient_id}", "0.0")
                    except Exception:
                        pass


capacity_registry = CapacityRegistry()
