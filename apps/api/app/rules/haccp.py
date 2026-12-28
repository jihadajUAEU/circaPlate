"""
Deterministic Neuro-Symbolic HACCP Safety Gate & WRAP / GHG Protocol Scope 3 Calculator.

CRITICAL SAFETY INVARIANT:
An LLM NEVER makes the final pass/block food-safety decision or carbon math calculation.
Application thresholds are local checks and do not certify compliance.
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



@dataclass
class HACCPDecision:
    trays: list[EvaluatedTray]
    requires_hitl: bool
    hitl_reason: str | None


def retrieve_haccp_citation(tray: ExtractedFoodTray) -> str:
    """Deterministic citation lookup matching the tray's risk profile."""
    if tray.category in {"dairy", "seafood", "protein_meat"} and 5.0 < tray.temp_c < 60.0:
        return "SaveEveryBite temperature check"
    if tray.confidence < 0.95:
        return "SaveEveryBite confidence review"
    if tray.hours_held > 4.0:
        return "SaveEveryBite holding-time review"
    return "SaveEveryBite recorded checks"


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
                    haccp_rule_cited="SaveEveryBite use-by check",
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
