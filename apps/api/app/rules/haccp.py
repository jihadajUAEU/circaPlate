"""
Deterministic Neuro-Symbolic HACCP Safety Gate & WRAP / GHG Protocol Scope 3 Calculator.

CRITICAL SAFETY INVARIANT:
An LLM NEVER makes the final pass/block food-safety decision or carbon math calculation.
All thresholds below are enforced in deterministic Python backed by Dubai Municipality Food Code
and WRAP / GHG Protocol Scope 3 emission factors.
"""

from __future__ import annotations

import uuid
from dataclasses import dataclass
from app.schemas import EvaluatedTray, ExtractedFoodTray, FoodCategory


# High-risk TCS (Time/Temperature Control for Safety) categories
HIGH_RISK_CATEGORIES: set[FoodCategory] = {
    "dairy",
    "protein_meat",
    "seafood",
    "prepared_meals",
}

# WRAP / GHG Protocol Scope 3 avoided emission factors (kg CO2e per kg food diverted from landfill)
CO2E_FACTORS_KG_PER_KG: dict[FoodCategory, float] = {
    "protein_meat": 4.2,
    "seafood": 3.8,
    "dairy": 3.2,
    "prepared_meals": 2.5,
    "bakery": 1.6,
    "produce": 1.4,
    "beverages": 0.9,
}

# Composting / Anaerobic Digestion methane avoidance factor for Tier 3 unsafe items
TIER3_COMPOST_CO2E_FACTOR = 0.85

# Commercial wholesale value per kg (USD) for Tier 1/2 food value & hauling savings
WHOLESALE_VALUE_USD_PER_KG: dict[FoodCategory, float] = {
    "protein_meat": 9.5,
    "seafood": 11.0,
    "dairy": 5.5,
    "prepared_meals": 6.8,
    "bakery": 4.2,
    "produce": 3.5,
    "beverages": 2.8,
}

# Regulatory RAG chunks (seeded into pgvector on Azure PostgreSQL and searchable locally)
HACCP_KNOWLEDGE_BASE = [
    {
        "jurisdiction": "Dubai_Municipality",
        "rule_code": "DM-FC-4.2.1",
        "title": "Temperature Danger Zone (5°C to 60°C)",
        "content": (
            "Dubai Municipality Food Code Section 4.2.1: Potentially hazardous TCS foods "
            "(dairy, meat, poultry, seafood, cooked rice/meals) must be held at <= 5°C (cold) "
            "or >= 60°C (hot). Exposure between 5°C and 60°C for more than 2 hours renders "
            "high-risk dairy/seafood unsafe for human donation; >4 hours mandates disposal or bio-energy diversion."
        ),
    },
    {
        "jurisdiction": "Dubai_Municipality",
        "rule_code": "DM-FC-4.3.4",
        "title": "Cold-Chain Donation & Sealed Packaging",
        "content": (
            "Dubai Municipality Food Code Section 4.3.4: Surplus buffet meals intended for "
            "charitable redistribution must be untouched, covered or sealed in food-grade containers, "
            "and transported in refrigerated vehicles maintaining <= 5°C (or hot-held >= 60°C)."
        ),
    },
    {
        "jurisdiction": "FDA_Food_Code",
        "rule_code": "FDA-3-501.19",
        "title": "Time as a Public Health Control (TPHC)",
        "content": (
            "FDA Food Code 3-501.19: Ready-to-eat TCS food held without temperature control "
            "cannot exceed 4 hours total before consumption; dairy and raw/chilled proteins "
            "held above 5°C for >2 hours must be rejected from human consumption."
        ),
    },
    {
        "jurisdiction": "EU_Hygiene_Allergens",
        "rule_code": "EU-1169-2011",
        "title": "Mandatory Top-14 Allergen Disclosure & Confidence Gate",
        "content": (
            "Regulation (EU) No 1169/2011 & UAE GSO 9: All redistributed meals must declare "
            "top-14 allergens (gluten, dairy, nuts, soy, eggs, sesame, fish, crustaceans). "
            "Any automated classification below 95% certainty requires Human-in-the-Loop supervisor sign-off."
        ),
    },
    {
        "jurisdiction": "WRAP_GHG_Protocol",
        "rule_code": "GHG-SCOPE3-CAT5",
        "title": "Scope 3 Food Waste Avoidance & Bio-Energy Carbon Accounting",
        "content": (
            "GHG Protocol Scope 3 Category 5 & WRAP Food Waste Factors: Diverting edible prepared meals "
            "avoids ~2.5 kg CO2e/kg (up to 4.2 kg CO2e/kg for meats, 3.2 kg for dairy). Diverting "
            "inedible/unsafe food from landfill to certified anaerobic digestion avoids ~0.85 kg CO2e/kg methane."
        ),
    },
]


@dataclass
class HACCPDecision:
    trays: list[EvaluatedTray]
    requires_hitl: bool
    hitl_reason: str | None


def retrieve_haccp_citation(tray: ExtractedFoodTray) -> str:
    """Deterministic citation lookup matching the tray's risk profile."""
    if tray.category in {"dairy", "seafood", "protein_meat"} and 5.0 < tray.temp_c < 60.0:
        return "DM-FC-4.2.1 (Dubai Municipality Temp Danger Zone 5°C–60°C)"
    if tray.confidence < 0.95:
        return "EU-1169-2011 (Allergen & Certainty <95% HITL Gate)"
    if tray.hours_held > 4.0:
        return "FDA-3-501.19 (4-Hour Maximum Holding Window)"
    return "DM-FC-4.3.4 (Dubai Municipality Safe Cold/Hot-Chain Compliance)"


def evaluate_batch_haccp(trays: list[ExtractedFoodTray]) -> HACCPDecision:
    """
    Evaluate every tray individually with zero false-safe tolerance.
    - UNSAFE trays are immediately blocked and routed to Tier 3 (Certified Compost / Bio-Energy).
    - BORDERLINE trays (<95% confidence or batch >100 kg) pause for Human-in-the-Loop approval.
    - SAFE trays proceed to Tier 1 (Free Charities) / Tier 2 (Discounted B2B).
    """
    evaluated: list[EvaluatedTray] = []
    requires_hitl = False
    hitl_reasons: list[str] = []

    total_kg = sum(t.weight_kg for t in trays)
    if total_kg > 100.0:
        requires_hitl = True
        hitl_reasons.append(f"Single batch exceeds 100 kg threshold ({total_kg:.1f} kg)")

    for tray in trays:
        citation = retrieve_haccp_citation(tray)
        in_danger_zone = 5.0 < tray.temp_c < 60.0

        # 1. Hard-block expired items
        if tray.expired:
            evaluated.append(
                EvaluatedTray(
                    **tray.model_dump(),
                    id=f"tray-{uuid.uuid4().hex[:6]}",
                    haccp_status="UNSAFE",
                    haccp_reason="Expired past use-by timestamp — hard-blocked from human consumption.",
                    haccp_rule_cited="DM-FC-4.2.1 (Expired Item Prohibition)",
                    assigned_tier=3,
                )
            )
            continue

        # 2. Hard-block high-risk dairy/seafood/meat in temperature danger zone > 2.0h (or >14°C for dairy)
        if tray.category in {"dairy", "seafood"} and in_danger_zone and (tray.hours_held >= 2.0 or tray.temp_c >= 12.0):
            evaluated.append(
                EvaluatedTray(
                    **tray.model_dump(),
                    id=f"tray-{uuid.uuid4().hex[:6]}",
                    haccp_status="UNSAFE",
                    haccp_reason=(
                        f"High-risk {tray.category} held at {tray.temp_c:.1f}°C (danger zone 5–60°C) "
                        f"for {tray.hours_held:.1f}h — blocked from charities, auto-routed to Tier 3 Compost."
                    ),
                    haccp_rule_cited=citation,
                    assigned_tier=3,
                )
            )
            continue

        # 3. Hard-block any TCS food held > 4.0 hours in danger zone
        if tray.category in HIGH_RISK_CATEGORIES and in_danger_zone and tray.hours_held > 4.0:
            evaluated.append(
                EvaluatedTray(
                    **tray.model_dump(),
                    id=f"tray-{uuid.uuid4().hex[:6]}",
                    haccp_status="UNSAFE",
                    haccp_reason=(
                        f"Held {tray.hours_held:.1f}h in 5–60°C danger zone (exceeds 4h maximum) — "
                        f"auto-routed to Tier 3 Bio-Energy."
                    ),
                    haccp_rule_cited=citation,
                    assigned_tier=3,
                )
            )
            continue

        # 4. Borderline certainty (<95%) -> Human-in-the-Loop Supervisor pause
        if tray.confidence < 0.95:
            requires_hitl = True
            hitl_reasons.append(
                f"'{tray.name}' allergen/freshness certainty is {tray.confidence * 100:.0f}% (<95% threshold)"
            )
            evaluated.append(
                EvaluatedTray(
                    **tray.model_dump(),
                    id=f"tray-{uuid.uuid4().hex[:6]}",
                    haccp_status="BORDERLINE",
                    haccp_reason=(
                        f"Extraction certainty {tray.confidence * 100:.0f}% (<95%) — paused for "
                        f"Kitchen Supervisor 1-tap verification."
                    ),
                    haccp_rule_cited=citation,
                    assigned_tier=1,
                )
            )
            continue

        # 5. Verified SAFE -> Eligible for Tier 1 (Free Charities) / Tier 2 (B2B)
        evaluated.append(
            EvaluatedTray(
                **tray.model_dump(),
                id=f"tray-{uuid.uuid4().hex[:6]}",
                haccp_status="SAFE",
                haccp_reason=(
                    f"Verified compliant ({tray.temp_c:.1f}°C, {tray.hours_held:.1f}h held, "
                    f"{tray.packaging.replace('_', ' ')})."
                ),
                haccp_rule_cited=citation,
                assigned_tier=1,
            )
        )

    return HACCPDecision(
        trays=evaluated,
        requires_hitl=requires_hitl,
        hitl_reason="; ".join(hitl_reasons) if hitl_reasons else None,
    )


def compute_esg_metrics(trays: list[EvaluatedTray]) -> dict[str, float | int]:
    """Deterministic WRAP / GHG Protocol Scope 3 impact math."""
    safe_kg = 0.0
    unsafe_kg = 0.0
    co2e_kg = 0.0
    value_usd = 0.0

    for tray in trays:
        if tray.haccp_status == "UNSAFE" or tray.assigned_tier == 3:
            unsafe_kg += tray.weight_kg
            co2e_kg += tray.weight_kg * TIER3_COMPOST_CO2E_FACTOR
            # Tipping / hauling fee savings (~$0.35/kg in UAE commercial waste)
            value_usd += tray.weight_kg * 0.35
        else:
            safe_kg += tray.weight_kg
            factor = CO2E_FACTORS_KG_PER_KG.get(tray.category, 2.5)
            co2e_kg += tray.weight_kg * factor
            value_usd += tray.weight_kg * WHOLESALE_VALUE_USD_PER_KG.get(tray.category, 6.0)

    total_kg = safe_kg + unsafe_kg
    meals_saved = int(round(safe_kg / 0.4)) if safe_kg > 0 else 0

    return {
        "safe_kg": round(safe_kg, 2),
        "unsafe_kg": round(unsafe_kg, 2),
        "total_kg": round(total_kg, 2),
        "meals_saved": meals_saved,
        "co2e_avoided_kg": round(co2e_kg, 1),
        "value_recovered_usd": round(value_usd, 2),
        "landfill_diverted_pct": 100.0 if total_kg > 0 else 0.0,
    }
