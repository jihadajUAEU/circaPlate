"""Explain matches from the live directory without reserving capacity or calling a model."""

from collections import Counter
from .planner import eligible
from .dietary import dietary_block
from .workflow import planning_nodes, remaining_budget


def assess(lot, nodes, budget, minutes, excluded=()):
    route = lot["decision"]
    if route == "feed":
        candidates = [
            n
            for n in nodes
            if n.get("kind") == "farm"
            and (not lot.get("feed_farm") or n["id"] == lot["feed_farm"])
        ]
        missing = "no_farm"
    elif route == "recycle":
        candidates = [
            n
            for n in nodes
            if n["tier"] == 3
            and n.get("kind") != "farm"
            and (lot.get("destination") != "compost" or n.get("kind") == "compost")
        ]
        missing = "no_compost"
    else:
        candidates = [
            n for n in nodes if n["tier"] == 1 or (lot.get("resale") and n["tier"] == 2)
        ]
        missing = "no_recipient"
    counts = Counter()
    capacity = 0
    for n in candidates:
        if n["id"] in excluded:
            code = "declined"
        elif n["state"] == "full" or n["free"] <= 0:
            code = "full"
        elif n["state"] != "available":
            code = "unavailable"
        elif n["eta"] > minutes:
            code = "late"
        elif n["price"] > budget:
            code = "over_budget"
        elif route == "feed" and not lot.get("feed_farm"):
            code = "farm_review"
        elif eligible(lot, n):
            code = "available"
            capacity += n["free"]
        elif route == "recycle":
            code = "material"
        elif route == "feed":
            code = "farm_review"
        elif set(lot["allergens"]).intersection(n["excludes"]):
            code = "allergen_conflict"
        else:
            code = dietary_block(lot,n) or "unavailable"
        counts[code] += 1
    if minutes < 0:
        reason = "expired_window"
    elif lot.get("contamination") in ("unknown", "yes"):
        reason = "contamination"
    elif counts["available"]:
        reason = "capacity" if capacity < lot["left"] else "available"
    elif counts["preparation"]:
        reason = "preparation"
    elif counts["halal"] or counts["vegetarian"]:
        reason = "halal" if counts["halal"] else "vegetarian"
    else:
        reason = counts.most_common(1)[0][0] if counts else missing
    return dict(reason=reason, counts=dict(counts), capacity=capacity)


def explain(w, batch, now):
    nodes = planning_nodes(w, batch, now)
    budget = remaining_budget(w, batch)
    minutes = (batch["deadline"] - now) // 60
    rows = []
    for lot in batch["lots"]:
        if not lot["left"] or lot["decision"] == "reject":
            continue
        result = assess(lot, nodes, budget, minutes, batch["excluded"])
        if lot["decision"] == "release" and result["reason"] != "available":
            for key, decision in [("compost", "recycle"), ("feed", "feed")]:
                if key == "feed" and (lot["category"] != "produce" or lot["allergens"]):
                    continue
                other = assess(
                    dict(lot, destination=key, decision=decision),
                    nodes,
                    budget,
                    minutes,
                    batch["excluded"],
                )
                if other["reason"] in ("available", "capacity", "farm_review"):
                    result.setdefault("alternatives", []).append(key)
        rows.append(dict(name=lot["name"], grams=lot["left"], **result))
    return rows
