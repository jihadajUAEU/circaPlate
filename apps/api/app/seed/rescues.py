"""Completed, fictional shifts. Never share historical capacity with today's offers."""
from copy import deepcopy
from functools import lru_cache
import secrets

from app.agents.orchestration import transition
from app.agents.workflow import Offer, check, fresh, new_batch, uid
from app.seed.hotels import HOTELS

# Image position, implicitly by order, corresponds to the demo food contact sheet.
# Name, kg, category, intake temperature, declared allergens, route scenario.
ITEMS = [
    ("Vegetable biryani", 18, "prepared_meals", 68, [], "donate"),
    ("Yellow lentil soup", 12, "prepared_meals", 72, [], "donate"),
    ("Arabic pita bread", 9, "bakery", 22, ["wheat"], "sell"),
    ("Tomato penne", 14, "prepared_meals", 66, ["wheat"], "donate"),
    ("Hummus", 6, "prepared_meals", 4, ["sesame"], "donate"),
    ("Roast potato wedges", 15, "prepared_meals", 69, [], "sell"),
    ("Tabbouleh", 8, "prepared_meals", 3, ["wheat"], "donate"),
    ("Butter croissants", 7, "bakery", 21, ["milk", "wheat", "egg"], "sell"),
    ("Chicken kabsa", 21, "protein_meat", 71, ["nuts"], "donate"),
    ("Chickpea curry", 13, "prepared_meals", 68, [], "donate"),
    ("Steamed rice", 16, "prepared_meals", 70, [], "donate"),
    ("Grilled vegetable skewers", 11, "prepared_meals", 67, [], "sell"),
    ("Dates", 8, "produce", 4, [], "donate"),
    ("Falafel", 12, "prepared_meals", 65, [], "donate"),
    ("Mixed melon cubes", 9, "produce", 3, [], "donate"),
    ("Bread rolls", 10, "bakery", 23, ["wheat"], "sell"),
    ("Segregated carrots", 17, "produce", 4, [], "feed"),
    ("Segregated cucumbers", 14, "produce", 4, [], "feed"),
    ("Segregated apples", 19, "produce", 3, [], "feed"),
    ("Segregated cabbage", 11, "produce", 4, [], "feed"),
    ("Vegetable peelings", 12, "produce", 19, [], "compost"),
    ("Orange peels", 8, "produce", 21, [], "compost"),
    ("Watermelon rinds", 15, "produce", 20, [], "compost"),
    ("Pineapple trimmings", 10, "produce", 19, [], "compost"),
]


def add_history(w, now):
    check(w["demo"] and not w["batches"], "Use an empty practice workspace")
    midnight = (now + 14400) // 86400 * 86400 - 14400
    batches, messages, farms = deepcopy(_completed_shifts(midnight))
    # Past deliveries belong to a different shift. Give each reviewed demo
    # farm a new simulated quote without changing any completed receipt.
    for farm in farms.values():
        farm.update(free=30000, until=now+3600)
    w["partners"].update(farms)
    for b, msg in zip(batches, messages, strict=True):
        # Allocate identifiers and handoff codes per workspace, even for closed examples.
        leg = b["legs"][0]
        b["id"] = "CP-" + uid()[:10].upper()
        leg.update(id=uid(), pickup=secrets.token_urlsafe(24), dropoff=secrets.token_urlsafe(24))
        msg.update(batch=b["id"], leg=leg["id"], body=f'{b["id"]} {leg["id"]} • {leg["received"]/1000:g} kg')
        w["batches"][b["id"]] = b
        w["messages"].append(msg)


@lru_cache(maxsize=1)
def _completed_shifts(midnight):
    batches, messages, farms = [], [], {}
    # One completed shift per previous Dubai calendar day. Interleave destinations.
    order = [6, 8, 9, 10, 12, 13, 14, 15, 20, 16, 2, 0, 21, 17, 5, 1, 22, 18, 7, 3, 23, 19, 11, 4]
    for day, i in enumerate(order):
        name, kg, category, temp, allergens, route = ITEMS[i]
        start = midnight - (len(order)-day)*86400 + (9, 14, 20)[i % 3]*3600 + (i*7 % 40)*60
        shift = fresh(True, start)
        hotel, _, lat, lng, *_ = HOTELS[i]
        site = hotel + " kitchen"
        compost = route == "compost"
        lot = dict(name=name, grams=kg*1000, category=category, temp=temp, hours=0.5,
                   packaging="sealed", checked=True, expired=False, halal=True,
                   vegetarian=category != "protein_meat", resale=route == "sell", allergens=allergens)
        offer = Offer(site=site, lat=lat, lng=lng, minutes=90, budget=9000, lots=[lot])
        b = new_batch(shift, offer, start, "Demo kitchen")
        b["illustration"] = i
        transition(shift, b, "submit", {}, start, "Demo kitchen")
        decision = dict(decisions=["release"], note="Demo supervisor verified kitchen log and allergens")
        if route == "sell":
            for node in shift["partners"].values():
                if node["tier"] == 1:
                    node.update(state="full", free=0)
            decision["note"] = "Demo checks complete. Charity capacity full. Resale permitted."
        elif route == "feed":
            pid = f"history-farm-{i}"
            farm = dict(id=pid, name=["Sundial", "Dune Leaf", "Pearl Orchard", "Palm Ridge"][i-16]+" Farm",
                        tier=3, kind="farm", species="Cattle (simulation)", address="Al Khawaneej, Dubai",
                        lat=25.23, lng=55.48, origin=site, price=2800, eta=36, free=30000,
                        state="available", until=start+3600, phone="", excludes=[], halal=False, vegetarian=False,
                        approval=dict(id=pid, reference=f"SIM-SITE-{i}", actor="Demo site reviewer", at=start-86400))
            shift["partners"][pid] = farm
            decision.update(decisions=["feed"], farm=pid, feed_verified=True, feed_reference=f"SIM-LOT-{i}",
                            note=f"Simulated cattle feed review: SIM-SITE-{i} and SIM-LOT-{i}")
        elif compost:
            decision.update(decisions=["recycle"], note="Preparation scraps. Compost only.")
        transition(shift, b, "review", decision, start+180, "Demo supervisor")
        check(len(b["legs"]) == 1, "Expected a single collection")
        leg = b["legs"][0]
        data = dict(leg=leg["id"], grams=kg*1000)
        transition(shift, b, "accept", dict(data, note=leg["name"]), start+300, "Demo recipient")
        transition(shift, b, "book", dict(data, note=f"SIM-DXB-{i+101}"), start+480, "Demo dispatch")
        transition(shift, b, "pickup", dict(data, temperature=temp-1 if temp>60 else temp),
                   start+900, "Demo courier")
        transition(shift, b, "receive", dict(data, signature="SIM · "+leg["name"]),
                   start+900+leg["eta"]*60, "Demo receiver")
        check(b["status"]=="completed", "Missing demo receipt")
        if route == "feed":
            farms[pid] = farm
        batches.append(b)
        messages.extend(shift["messages"])
    return batches, messages, farms
