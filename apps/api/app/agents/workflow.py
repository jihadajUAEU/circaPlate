"""One transaction per command. Only independently recorded receipts count."""
import secrets
from typing import Literal
from pydantic import BaseModel, Field, ConfigDict, field_validator
from app.agents.planner import plan
from app.agents.dietary import assess_diet, policy
from app.seed.facilities import add_facilities
from app.seed.hotels import HOTELS, add_directory
from app.seed.dubai_network import DEFAULT_DUBAI_RECIPIENTS, haversine_km


def uid():
    return secrets.token_hex(8)


class Input(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True, allow_inf_nan=False)

    @field_validator("allergens", "excludes", check_fields=False)
    @classmethod
    def normalize(cls, value):
        return sorted({v.strip().casefold() for v in value if v.strip()})


class Lot(Input):
    preparation: Literal["plain","added","unsure"] | None = None
    destination: Literal["auto", "donation", "feed", "compost"] = "auto"
    contamination: Literal["none", "yes", "unknown"] | None = None
    name: str = Field(min_length=1, max_length=100)
    category: Literal["prepared_meals","protein_meat","seafood","dairy","produce","bakery","beverages"] = "prepared_meals"
    grams: int = Field(gt=0, le=10000000)
    temp: float | None = Field(None, ge=-80, le=150)
    hours: float | None = Field(None, ge=0, le=10000)
    packaging: Literal["sealed", "covered", "open", "unknown"] = "unknown"
    expired: bool | None = None
    allergens: list[str] = []
    allergen_status: Literal["listed", "none", "unknown"] | None = None
    checked: bool = False
    halal: bool = False
    vegetarian: bool = False
    resale: bool = False


class Offer(Input):
    site: str = Field(min_length=1, max_length=120)
    lat: float = Field(ge=-90, le=90)
    lng: float = Field(ge=-180, le=180)
    minutes: int = Field(gt=0, le=1440)
    budget: int = Field(ge=0, le=10000000)
    lots: list[Lot] = Field(min_length=1, max_length=30)
    photo_urls: list[str] = Field(default_factory=list, max_length=5)

    @field_validator("photo_urls")
    @classmethod
    def validate_photos(cls, urls):
        if any(len(u)>1200 or (u and not u.startswith("https://")) for u in urls):
            raise ValueError("Invalid photo URL")
        return urls

    photo_url: str = Field(default="", max_length=1200)
    analysis_summary: str = Field(default="", max_length=1000)


class Kitchen(Input):
    name: str = Field(min_length=1, max_length=120)
    address: str = Field(default="", max_length=200)
    lat: float = Field(ge=-90, le=90)
    lng: float = Field(ge=-180, le=180)
    budget: int = Field(default=6500, ge=0, le=10000000)
    minutes: int = Field(default=45, gt=0, le=1440)
    halal_default: bool = False
    resale_default: bool = False


class WorkspaceSettings(Input):
    city: str = Field(min_length=1, max_length=80)
    currency: str = Field(min_length=3, max_length=6)
    timezone: str = Field(min_length=2, max_length=64)
    lat: float = Field(ge=-90, le=90)
    lng: float = Field(ge=-180, le=180)
    auto_approve_eligible: bool = True


class Partner(Input):
    diet_policy: Literal["standard","compatible","verified"] | None = None
    kind: Literal["standard", "hotel", "farm"] = "standard"
    species: str = Field(default="", max_length=80)
    address: str = Field(default="", max_length=200)
    name: str = Field(min_length=1, max_length=90)
    tier: Literal[1, 2, 3]
    state: Literal["available", "closed", "full", "suspended", "unconfirmed"]
    free: int = Field(ge=0, le=100000000)
    price: int = Field(ge=0, le=10000000)
    eta: int = Field(gt=0, le=1440)
    lat: float = Field(ge=-90, le=90)
    lng: float = Field(ge=-180, le=180)
    excludes: list[str] = []
    vegetarian: bool = False
    halal: bool = False
    origin: str = Field(default="", max_length=120)
    phone: str = Field("", pattern=r"^(?:\+[1-9][0-9]{6,14})?$")


def default_kitchens(demo):
    if not demo:
        return {}
    return {
        "kitchen-creekside": dict(
            id="kitchen-creekside",
            name="Creekside banquet kitchen",
            address="Main Banquet Hall, Wing A",
            lat=25.2425,
            lng=55.3412,
            budget=6500,
            minutes=40,
            halal_default=True,
            resale_default=False,
        ),
        "kitchen-marina": dict(
            id="kitchen-marina",
            name="Marina Grand Kitchen",
            address="Conference Tower Level 2",
            lat=25.0805,
            lng=55.1403,
            budget=8000,
            minutes=60,
            halal_default=True,
            resale_default=True,
        ),
    }


def default_settings(demo):
    if demo:
        return dict(city="Dubai", currency="AED", timezone="Asia/Dubai", lat=25.2425, lng=55.3412, auto_approve_eligible=True)
    return dict(city="Operations Hub", currency="USD", timezone="UTC", lat=25.2425, lng=55.3412, auto_approve_eligible=True)


def refresh_demo_directory(w, now):
    """Renew only built-in fictional sites. Never restore spent capacity."""
    if not w.get("demo"):
        return
    names = {n.id: n.short_label for n in DEFAULT_DUBAI_RECIPIENTS}
    names.update({f"hotel-dining-{i:02}": row[0]+" · Staff dining"
                  for i, row in enumerate(HOTELS, 1)})
    for pid, node in w["partners"].items():
        if node.get("manual_capacity") or node["state"] != "available" or not node["free"] or node["until"] > now:
            continue
        # User-edited directory entries carry the complete Partner model.
        if "species" in node and node.get("kind") != "farm":
            continue
        if node.get("kind") == "farm":
            approval = node.get("approval") or {}
            if pid not in {"history-farm-16", "history-farm-17", "history-farm-18", "history-farm-19"} or approval.get("id") != pid:
                continue
        elif names.get(pid) != node["name"]:
            continue
        node["until"] = now + 3600


def ensure_defaults(w, now=None):
    if "kitchens" not in w or not isinstance(w["kitchens"], dict):
        w["kitchens"] = default_kitchens(w.get("demo", False))
    if "settings" not in w or not isinstance(w["settings"], dict):
        w["settings"] = default_settings(w.get("demo", False))
    else:
        w["settings"].setdefault("auto_approve_eligible", True)
    if now is not None:
        add_directory(w, now)
        add_facilities(w, now)
        refresh_demo_directory(w, now)
    return w


def fresh(demo, now):
    partners = {}
    if demo:
        for n, price, eta in zip(DEFAULT_DUBAI_RECIPIENTS, [25, 20, 40, 35, 15], [18, 22, 31, 29, 35]):
            partners[n.id] = dict(id=n.id, name=n.short_label, tier=n.tier, state="available",
                                  free=int(n.available_fridge_kg*1000), price=price*100, eta=eta,
                                  lat=n.lat, lng=n.lng, excludes=n.excluded_allergens,
                                  vegetarian=n.vegetarian_only, halal=n.halal_required,
                                  phone="", until=now+3600)
    w = dict(demo=demo, partners=partners, kitchens=default_kitchens(demo),
                settings=default_settings(demo), batches={}, requests={}, messages=[], version=0)
    add_directory(w, now)
    add_facilities(w, now)
    return w


def check(condition, message):
    if not condition:
        raise ValueError(message)


def log(b, now, action, note="", actor="system"):
    b["events"].append(dict(at=now, action=action, note=note, actor=actor))


def intake_groups(offer):
    """Keep one review per route and one independent authorization per farm lot."""
    groups = {}
    for index, lot in enumerate(offer.lots):
        route = lot.destination
        if route in ("feed", "compost"):
            check(lot.contamination is not None, "Declare contamination for farm or compost review")
        if route == "feed":
            check(lot.category == "produce", "Farm review requires separate produce")
            check(lot.allergen_status is not None, "Declare allergens for farm review")
        if route == "compost":
            # Never infer human-food checks from the short material form.
            lot = Lot(name=lot.name, category=lot.category, grams=lot.grams,
                      destination=route, contamination=lot.contamination)
        groups.setdefault((route, index if route == "feed" else None), []).append(lot)
    return [offer.model_copy(update={"lots": lots}) for lots in groups.values()]


def assess_batch(b, now):
    for lot in b["lots"]:
        result = assess_diet(lot)
        lot["dietary"] = result
        if result["kind"] != "other":
            log(b, now, "dietary_assessment",
                f'{lot["name"]} · {result["kind"]} · {lot.get("preparation") or "no preparation declaration"} · '
                f'{"plain produce" if result["compatible"] else "manual review"} · {result["version"]}',
                "Food Safety Agent")


def new_batch(w, offer, now, actor):
    b = offer.model_dump()
    for lot in b["lots"]:
        lot.update(decision="pending", left=lot["grams"])
    b.update(id="CP-"+uid()[:10].upper(), created=now, deadline=now+offer.minutes*60,
             status="review", legs=[], events=[], excluded=[], reasons=[], remaining=0)
    w["batches"][b["id"]] = b
    log(b, now, "submitted", actor=actor)
    assess_batch(b, now)
    return b


def safety_issues(lot):
    issues = []
    if lot.get("contamination") in ("yes", "unknown"):
        return [dict(code="contamination", rule="CP-REVIEW", message="Contamination unresolved. Hold for review.")]
    if lot.get("destination") == "compost":
        return [dict(code="compost_only", rule="CP-REVIEW", message="Compost only. Check material acceptance.")]
    if lot["temp"] is None:
        issues.append(dict(code="missing_temp", rule="CP-RECORD",
                           message="Missing measured temperature (°C)."))
    if lot["hours"] is None:
        issues.append(dict(code="missing_hours", rule="CP-RECORD",
                           message="Missing holding time (hours)."))
    if (lot["category"] in ("prepared_meals", "protein_meat", "seafood", "dairy")
            and lot["temp"] is not None and 5 < lot["temp"] < 60):
        cat = lot["category"].replace("_", " ")
        issues.append(dict(code="danger_zone", rule="CP-REVIEW",
                           message=f"Temperature {lot['temp']:g} °C is in the 5–60 °C danger zone for {cat}."))
    if lot["packaging"] not in ("sealed", "covered"):
        issues.append(dict(code="packaging", rule="CP-REVIEW",
                           message=f"Packaging is {lot['packaging']} — must be covered or sealed for donation."))
    if lot["expired"] is True:
        issues.append(dict(code="expired", rule="CP-DATE",
                           message="Marked expired — exclude from distribution and request supervisor review."))
    elif lot["expired"] is None:
        issues.append(dict(code="expiry_unknown", rule="CP-DATE",
                           message="Use-by check is unknown — confirm item is in date."))
    # Older records only have the kitchen verification flag. New submissions
    # distinguish an explicit negative declaration from an unanswered question.
    declaration = lot.get("allergen_status")
    if declaration == "unknown" or (declaration and (declaration == "listed") != bool(lot["allergens"])):
        issues.append(dict(code="allergens", rule="CP-REVIEW",
                           message="Confirm the allergen declaration before release."))
    if not lot["checked"]:
        issues.append(dict(code="unchecked", rule="CP-RECORD",
                           message="Kitchen temperature, packaging & allergen check not confirmed."))
    return issues


AUTO_RELEASE_MAX_GRAMS = 100_000


def releaseable(lot):
    return not safety_issues(lot)


def can_agent_release(b):
    if any(l.get("destination") in ("feed", "compost") for l in b["lots"]):
        return False, "Separate destination review required."
    if b["status"] != "review":
        return False, "Batch is not awaiting review."
    total_grams = sum(l["grams"] for l in b["lots"])
    if total_grams > AUTO_RELEASE_MAX_GRAMS:
        return False, f"Batch exceeds 100 kg ({total_grams/1000:g} kg) — human supervisor approval required."
    for lot in b["lots"]:
        issues = safety_issues(lot)
        if issues:
            return False, f"{lot['name']}: {issues[0]['message']}"
    return True, "Recorded checks complete (≤100 kg)."


def run_safety_agent(w, b, now, *, plan_routes=None):
    ok, reason = can_agent_release(b)
    check(ok, reason)
    check(now < b["deadline"], "Pickup window closed — return for correction.")
    for lot in b["lots"]:
        lot["decision"] = "release"
    log(b, now, "decisions_recorded",
        "Auto-released using SaveEveryBite recorded checks",
        actor="Food Safety Agent")
    (plan_routes or allocate)(w, b, now)


SHORTAGE_REASONS = {
    "spill": "Spillage in transit", "refusal": "Partially declined",
    "scale": "Scale difference", "damage": "Damaged packaging", "other": "Other shortage",
}
BALANCE_REASONS = {"retained": "Retained by kitchen", "disposed": "Disposed", "other_balance": "Other unplaced balance"}
RECEIPT_LABELS = {**SHORTAGE_REASONS, **BALANCE_REASONS, "excluded": "Excluded at review",
                  "unplaced": "Unplaced (reason not classified)", "shortage": "Shortage (reason not classified)"}


def outcome(payload, options, fallback):
    # Clients predating structured reasons only send a note.
    if "reason" not in payload:
        return fallback
    reason = payload["reason"]
    check(isinstance(reason, str) and reason in options, "Choose a valid reason")
    return reason


def without_receipt(b):
    """Disjoint weights in grams. Never infer a disposition from a legacy note."""
    if b["status"] != "completed":
        return {}
    parts = {"excluded": sum(l["grams"] for l in b["lots"] if l["decision"] == "reject"),
             b.get("balance_reason", "unplaced"): b["remaining"]}
    for leg in b["legs"]:
        if leg["status"] == "received":
            code = leg.get("shortage_reason", "shortage")
            parts[code] = parts.get(code, 0) + sum(leg["split"].values()) - leg["received"]
    return {key: value for key, value in parts.items() if value > 0}


def metrics(b):
    total = sum(l["grams"] for l in b["lots"])
    confirmed = [sum(l["received"] for l in b["legs"] if l["tier"] == t
                     and l["status"] in ("received", "discrepancy")) for t in (1, 2, 3)]
    if b["status"] == "recalled":
        confirmed = [0, 0, 0]
    feed = sum(l["received"] for l in b["legs"] if l.get("feed") and
               l["status"] in ("received", "discrepancy") and b["status"] != "recalled")
    return dict(total=total, donated=confirmed[0], sold=confirmed[1], recycled=confirmed[2]-feed, feed=feed,
                received=sum(confirmed), meals=confirmed[0]//400,
                cost=sum(l["price"] for l in b["legs"] if l["status"] != "cancelled"))


def refresh(b):
    if b["status"] in ("review", "rejected", "recalled", "paused", "cancelled", "correction"):
        return
    active = [l for l in b["legs"] if l["status"] != "cancelled"]
    states = {l["status"] for l in active}
    b["remaining"] = sum(l["left"] for l in b["lots"] if l["decision"] != "reject")
    if "discrepancy" in states:
        b["status"] = "discrepancy"
    elif b["remaining"]:
        b["status"] = "partial" if active else "unplaced"
    elif active and states == {"received"}:
        b["status"] = "completed"
    elif "picked" in states:
        b["status"] = "in_transit"
    elif "offered" in states:
        b["status"] = "awaiting_recipient"
    elif "accepted" in states:
        b["status"] = "booking_required"
    else:
        b["status"] = "booked" if active else "unplaced"


def cancel(w, b, leg, now, full=False):
    check(leg["status"] in ("offered", "accepted", "booked"), "Cannot cancel this route")
    node = w["partners"][leg["partner"]]
    node["free"] += sum(leg["split"].values())
    if full or node["state"] == "full":
        node.update(state="full", free=0)
    for i, grams in leg["split"].items():
        b["lots"][int(i)]["left"] += grams
    leg["status"] = "cancelled"
    log(b, now, "reservation_released", leg["name"])


def planning_nodes(w, b, now):
    nodes = [dict(n, state="unconfirmed") if now >= n["until"] else n
             for n in w["partners"].values()
             if n.get("kind") not in ("hotel", "farm", "compost") or n["origin"].casefold()==b["site"].casefold()]
    nodes = [n for n in nodes if n.get("kind") not in ("farm", "compost") or n.get("approval")]
    if not w["demo"]:
        nodes = [dict(n, state="different_origin") if n["origin"].casefold() != b["site"].casefold() else n
                 for n in nodes]
    return nodes


def remaining_budget(w, b):
    # Reservations and confirmed trips across a single submission consume one ceiling.
    group = b.get("intake_group")
    rows = (r for r in w["batches"].values() if r.get("intake_group") == group) if group else [b]
    return max(0, b["budget"] - sum(metrics(r)["cost"] for r in rows))


def dispatch_options(w, b, now):
    options = []
    if b["status"] not in ("partial", "unplaced") or now >= b["deadline"]:
        return options
    for n in planning_nodes(w, b, now):
        choices, _ = plan(b["lots"], [n], remaining_budget(w, b),
                          (b["deadline"]-now)//60, b["excluded"])
        if choices:
            options.append(dict(id=n["id"], grams=sum(choices[0][1].values())))
    return options


def allocate(w, b, now, target=None):
    nodes = planning_nodes(w, b, now)
    if target:
        nodes = [n for n in nodes if n["id"] == target]
    if b.get("balance_held"):
        nodes = []
    choices, b["reasons"] = plan(b["lots"], nodes, remaining_budget(w, b),
                                (b["deadline"]-now)//60, b["excluded"])
    if target:
        check(choices, "Recipient no longer available")
    for n, split in choices:
        w["partners"][n["id"]]["free"] -= sum(split.values())
        for i, g in split.items():
            b["lots"][int(i)]["left"] -= g
        leg = dict(id=uid(), partner=n["id"], name=n["name"], tier=n["tier"], split=split,
                   price=n["price"], eta=n["eta"], status="offered", received=0,
                   expires=min(now+600, b["deadline"]-n["eta"]*60+1, n["until"]),
                   pickup=secrets.token_urlsafe(24), dropoff=secrets.token_urlsafe(24))
        if n["tier"] in (1,2):
            leg["diet_policy"] = policy(n)
        if n.get("kind") == "farm":
            leg["feed"] = True
        leg["distance"] = haversine_km(b["lat"], b["lng"], n["lat"], n["lng"])
        b["legs"].append(leg)
        w["messages"].append(dict(batch=b["id"], leg=leg["id"], partner=n["id"], at=now,
                                  status="simulation" if w["demo"] else "pending",
                                  body=f'{b["id"]} {leg["id"]} • {sum(split.values())/1000:g} kg'))
    b["status"] = "planning"
    refresh(b)
    selected = {n["id"] for n, split in choices}
    omitted = {name for name, reason in b["reasons"]}
    b["alternatives"] = [dict(name=n["name"], price=n["price"], eta=n["eta"],
                              grams=n["free"]) for n in nodes
                         if n["id"] not in selected and n["name"] not in omitted]
    currency = w.get("settings", {}).get("currency", "AED")
    log(b, now, "plan_updated", f'{b["remaining"]/1000:g} kg · {currency} {metrics(b)["cost"]/100:g}')


CLOSED = {"recalled", "rejected", "cancelled", "completed"}
WAITING = {"review", "correction", "paused"}


def expire(w, now, *, on_expiry=None):
    for b in w["batches"].values():
        if b["status"] in CLOSED | WAITING:
            continue
        changed = False
        for leg in b["legs"]:
            if leg["status"] in ("offered", "accepted") and now >= leg["expires"]:
                cancel(w, b, leg, now)
                b["excluded"].append(leg["partner"])
                changed = True
            elif leg["status"] in ("booked", "picked") and now >= b["deadline"]:
                b["status"] = "paused"
                log(b, now, "deadline_elapsed")
        if changed or b["status"] == "paused":
            w["version"] += 1
            if on_expiry:
                on_expiry(w, b, now)
            elif b["status"] != "paused":
                allocate(w, b, now)


CHECK_FIELDS = ("temp", "hours", "packaging", "expired", "allergens", "checked")


def request_checks(w, b, p, note, now, actor):
    index, fields = p.get("index"), p.get("fields")
    check(b["status"] == "review" and note, "Review and a message are required")
    check(type(index) is int and 0 <= index < len(b["lots"]), "Choose a lot")
    check(isinstance(fields, list) and 0 < len(fields) <= len(CHECK_FIELDS)
          and all(f in CHECK_FIELDS for f in fields), "Select kitchen checks")
    if b["lots"][index].get("allergen_status") == "unknown" and "allergens" not in fields:
        fields = [*fields, "allergens"]
    held = b
    if p.get("separate"):
        check(len(b["lots"]) > 1, "Nothing to separate")
        # Move the original lot, never duplicate the offered mass or transport budget.
        lot = b["lots"].pop(index)
        held = dict(id="CP-"+uid()[:10].upper(), created=now, deadline=b["deadline"],
                    site=b["site"], lat=b["lat"], lng=b["lng"], minutes=b["minutes"],
                    budget=0, photo_url="", photo_urls=[], analysis_summary="",
                    lots=[lot], remaining=0, legs=[], events=[], excluded=[], reasons=[],
                    parent=b["id"])
        if index == 0 and b.get("photo_url") == "/demo-rice.jpg":
            held["photo_url"], b["photo_url"] = b["photo_url"], ""
        w["batches"][held["id"]] = held
        index = 0
        b.setdefault("separated", []).append(held["id"])
        log(b, now, "lot_separated", lot["name"]+" → "+held["id"], actor)
        log(held, now, "separated_from", b["id"], actor)
    held["status"] = "correction"
    held["kitchen_request"] = dict(id=uid(), index=index, fields=list(dict.fromkeys(fields)),
                                   message=note, actor=actor, at=now)
    if held is not b:
        log(held, now, "request_checks", note, actor)


def answer_checks(b, p, now, actor):
    req = b.get("kitchen_request")
    check(b["status"] == "correction" and req and req["id"] == p.get("question"),
          "Refresh the kitchen request")
    answers = p.get("answers")
    check(isinstance(answers, dict) and set(answers) == set(req["fields"]), "Answer the requested checks")
    check(all(v is not None and v != "unknown" for v in answers.values()), "Missing answer")
    for field in ("checked", "expired"):
        if field in answers:
            check(type(answers[field]) is bool, "Confirm check status")
    for field in ("hours", "temp"):
        if field in answers:
            check(type(answers[field]) in (int, float), "Enter a measured number")
    lot = b["lots"][req["index"]]
    values = {k: lot[k] for k in Lot.model_fields if k in lot}
    values.update(checked=False)
    values.update(answers)
    if "allergens" in answers:
        values["allergen_status"] = "listed" if answers["allergens"] else "none"
    lot.update(Lot.model_validate(values).model_dump())
    assess_batch(b, now)
    b.setdefault("answered_checks", []).append(dict(**req, answered=now, by=actor,
                                                    dish=lot["name"], answers=answers))
    del b["kitchen_request"]
    b["status"] = "review"


def command(w, b, action, p, now, actor, *, plan_routes=None):
    note = p.get("note", "")
    check(isinstance(note, str), "Record a valid reference")
    note = note.strip()[:500]
    status = b["status"]
    check(status not in CLOSED or (action == "recall" and status == "completed"), "Case closed")
    if action in ("cancel","recall"):
        b.pop("kitchen_request", None)
    if action == "request_rematch":
        check(status == "unplaced" and b["remaining"] and now < b["deadline"], "No open unassigned rescue")
        check(all(l["status"] == "cancelled" for l in b["legs"]) and
              all(t["left"] == t["grams"] and t["decision"] != "reject" for t in b["lots"]),
              "Preserve existing assignments and excluded lots")
        b["status"] = "correction"
        b["rematch"] = True
        b.pop("balance_held", None)
        note = "Verify recipient requirements or request another destination. Food Safety must review again."
    elif action == "close_balance":
        check(status in ("partial", "unplaced") and note, "Document the unresolved balance")
        check(all(l["status"] in ("received","cancelled") for l in b["legs"]), "Finish active routes first")
        b["balance_reason"] = outcome(p, BALANCE_REASONS, "unplaced")
        b["status"] = "completed" if metrics(b)["received"] else "cancelled"
    elif action in ("cancel", "recall", "pause"):
        check(note, "Record a reason")
        if action == "pause":
            check(status not in ("paused", "correction"), "Already on hold")
            b["prior_status"] = status
        if action == "cancel":
            check(all(l["status"] in ("offered", "accepted", "cancelled") for l in b["legs"]),
                  "Reconcile active bookings first")
        if action != "pause":
            for l in b["legs"]:
                if l["status"] in ("offered", "accepted", "booked"):
                    cancel(w, b, l, now)
        b["status"] = {"cancel":"cancelled", "recall":"recalled", "pause":"paused"}[action]
    elif action == "request_checks":
        request_checks(w, b, p, note, now, actor)
    elif action == "answer_checks":
        answer_checks(b, p, now, actor)
    elif action == "correct":
        check(not b.get("kitchen_request"), "Answer the pending kitchen checks first")
        check(status == "correction", "No correction requested")
        updated = Offer.model_validate(p["offer"])
        parts = intake_groups(updated)
        check(len(parts) == 1, "Submit different destinations separately when correcting")
        if b.get("intake_group"):
            parts[0].budget = b["budget"]
        tmp = new_batch(w, parts[0], now, actor)
        if b.get("rematch"):
            check([(l["name"],l["grams"]) for l in tmp["lots"]] ==
                  [(l["name"],l["grams"]) for l in b["lots"]], "Keep the original dishes and weights")
            tmp.update(deadline=b["deadline"], created=b["created"], budget=b["budget"],
                       excluded=b["excluded"], legs=b["legs"], rematch=False)
            tmp["deadline"] = min(tmp["deadline"], now + updated.minutes * 60)
        del w["batches"][tmp["id"]]
        tmp.update(id=b["id"], events=b["events"] + tmp["events"][1:])
        b.update(tmp)
        if b.get("parent"):
            b["budget"] = 0
    elif action in ("review", "return", "reject"):
        check(status == "review" and note, "Review and evidence reference required")
        if action in ("return", "reject"):
            b["status"] = "correction" if action == "return" else "rejected"
        else:
            check(now < b["deadline"], "Window closed. Return for correction")
            choices = p.get("decisions", [])
            check(isinstance(choices, list) and len(choices) == len(b["lots"]), "Review every lot")
            for lot, choice in zip(b["lots"], choices):
                check(choice in ("release", "reject", "recycle", "feed"), "Select a decision")
                route = lot.get("destination", "auto")
                if choice != "reject":
                    check(lot.get("contamination") not in ("yes", "unknown"), "Unresolved contamination")
                    if route != "auto":
                        check(choice == {"feed":"feed", "compost":"recycle", "donation":"release"}[route],
                              "Return to kitchen to change destination")
                if choice == "feed":
                    farm = next((n for n in planning_nodes(w,b,now) if n["id"] == p.get("farm")), None)
                    ref = p.get("feed_reference")
                    check(w["demo"] and farm and farm.get("kind")=="farm" and farm.get("approval")
                          and farm["state"]=="available", "Choose an approved demo farm for this kitchen")
                    check(len(b["lots"]) == 1 and lot["category"]=="produce" and releaseable(lot)
                          and not lot.get("allergens"), "Separate verified produce only")
                    check(isinstance(ref,str) and 4 <= len(ref.strip()) <= 100 and p.get("feed_verified") is True,
                          "Separate feed review and evidence required")
                    lot.update(feed_farm=farm["id"], feed_approval=farm["approval"]["id"],
                               feed_reference=ref.strip(), feed_reviewer=actor)
                if choice == "release":
                    issues = safety_issues(lot)
                    check(not issues, f"{lot['name']}: " + " ".join(i["message"] for i in issues))
                lot["decision"] = choice
            if p.get("manual_dispatch") is True:
                b["balance_held"] = True
            if all(c == "reject" for c in choices):
                b["status"] = "rejected"
            else:
                (plan_routes or allocate)(w, b, now)
    elif action == "resume":
        check(status == "paused" and note, "Supervisor review required")
        if now >= b["deadline"]:
            check(b.get("prior_status") == "review", "Deadline passed. Resolve the incident or recall.")
        if b.get("prior_status") == "review":
            b["status"] = "review"
        else:
            b["status"] = "planning"
            refresh(b)
            expire(w, now)
    else:
        check(status not in WAITING, "Resolve the hold first")
        if action == "hold_balance":
            check(status in ("partial", "unplaced") and b["remaining"], "No outstanding balance")
            b["balance_held"] = True
        elif action == "replan":
            if "target" in p:
                check(any(o["id"] == p["target"] and o["grams"] == p.get("grams")
                          for o in dispatch_options(w, b, now)), "Refresh recipient options")
                check("budget" not in p, "Review budget changes separately")
            b.pop("balance_held", None)
            check(b["remaining"] > 0 and now < b["deadline"], "No open planning window")
            limit = p.get("budget", b["budget"])
            check(type(limit) is int, "Enter the authorized budget")
            check(metrics(b)["cost"] <= limit <= 10000000, "Invalid budget")
            b["budget"] = limit
            if plan_routes:
                plan_routes(w, b, now)
            else:
                allocate(w, b, now, p.get("target"))
        else:
            leg = next((l for l in b["legs"] if l["id"] == p.get("leg")), None)
            check(leg and leg["status"] not in ("cancelled", "received"), "Inactive route")
            ls = leg["status"]
            n = w["partners"][leg["partner"]]
            amount = sum(leg["split"].values())
            if action in ("full", "decline", "driver_cancel", "delay"):
                if action == "driver_cancel":
                    check(ls in ("booked", "picked"), "No carrier booking to cancel")
                if ls == "picked":
                    b["status"] = "paused"
                else:
                    check(ls != "booked" or action == "driver_cancel", "Confirm booking cancellation first")
                    cancel(w, b, leg, now, action == "full")
                    if action != "driver_cancel":
                        b["excluded"].append(leg["partner"])
                    (plan_routes or allocate)(w, b, now)
            elif action == "accept":
                check(ls == "offered", "Offer no longer open")
                accepted = p.get("grams", amount)
                check(type(accepted) is int, "Enter a quantity")
                check(0 < accepted <= amount, "Invalid accepted quantity")
                leg["status"] = "accepted"
                if accepted < amount:
                    excess = amount-accepted
                    for i in list(leg["split"]):
                        back = min(excess, leg["split"][i])
                        b["lots"][int(i)]["left"] += back
                        leg["split"][i] -= back
                        excess -= back
                    n.update(free=0, state="full")
                    b["excluded"].append(leg["partner"])
                    (plan_routes or allocate)(w, b, now)
            elif action in ("book", "pickup"):
                check(now+leg["eta"]*60 <= b["deadline"], "Insufficient time. Escalate")
                if action == "book":
                    check(ls == "accepted" and note, "Enter confirmed carrier reference")
                    check(not any(l.get("booking") == note for case in w["batches"].values()
                                  for l in case["legs"]), "Booking reference already used")
                    leg.update(status="booked", booking=note)
                else:
                    check(ls == "booked", "Booking required before pickup")
                    reading = p.get("temperature")
                    if reading is not None:
                        check(type(reading) in (int, float) and -80 <= reading <= 150, "Check pickup temperature")
                        leg["pickup_temp"] = reading
                    leg.update(status="picked", collected=now)
            elif action == "receive":
                check(ls == "picked" and now < b["deadline"], "Confirm pickup and deadline first")
                g = p.get("grams")
                check(type(g) is int and 0 <= g <= amount, "Check delivered weight")
                if p.get("signature"):
                    check(isinstance(p["signature"], str) and 1 <= len(p["signature"].strip()) <= 80, "Check signature")
                    leg.update(signature=p["signature"].strip(), signed_by=actor)
                leg.update(received=g, delivered=now, status="received" if g == amount else "discrepancy")
            elif action == "resolve":
                check(ls == "discrepancy" and note, "Record the outcome")
                leg.update(status="received", resolution=note,
                           shortage_reason=outcome(p, SHORTAGE_REASONS, "shortage"))
            else:
                raise ValueError("Unknown action")
            refresh(b)
    log(b, now, "decisions_recorded" if action == "review" else action, note, actor)
