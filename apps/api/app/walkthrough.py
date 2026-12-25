"""Simulated inputs, real ledger transitions. Only available in disposable demo workspaces."""
from app.agents.workflow import Offer, new_batch, check, fresh
from app.agents.orchestration import transition


def advance(w, step, now):
    check(w["demo"], "Simulation only")

    def run(b, action, **data):
        transition(w, b, action, data, now, "Simulated " + action)

    def submit(name, grams, sauce=False):
        lots = [dict(name=name, grams=grams, temp=67, hours=1, expired=False,
                     packaging="sealed", halal=True, vegetarian=True, checked=True, resale=True)]
        if sauce:
            lots.append(dict(name="Dairy sauce", grams=4000, category="dairy", allergens=["milk"]))
        offer = Offer(site="Creekside banquet kitchen", lat=25.2425, lng=55.3412,
                      minutes=60, budget=15000, lots=lots)
        b = new_batch(w, offer, now, "Simulation")
        run(b, "submit")
        return b

    def handoff(b, action):
        for leg in b["legs"]:
            if leg["status"] != "cancelled":
                run(b, action, leg=leg["id"], grams=sum(leg["split"].values()), note="Demo "+leg["id"])

    if step in ("practice", "intake"):
        check(not w["batches"] and not w["version"], "Start in an empty simulation")
        w.update(fresh(True, now))
        if step == "practice":
            for i, name in enumerate(["Lentil soup", "Vegetable stew", "Flatbread"]):
                b = submit(name, 4000)
                run(b, "review", decisions=["release"], note="Simulation")
                for action in ("accept", "book", "pickup", "receive")[:4-i*2]:
                    handoff(b, action)
        b = submit("Vegetable rice", 38000, True)
        w["scenario"] = b["id"]
    else:
        check(w.get("scenario") in w["batches"], "Start a simulation first")
        b = w["batches"][w["scenario"]]
        if step == "safety":
            check(len(b["lots"]) == 2, "Already checked")
            run(b, "request_checks", index=1, fields=["temp","hours","packaging","expired","checked"],
                separate=True, note="Confirm dairy safety before release")
        elif step == "match":
            run(b, "review", decisions=["release"], note="Simulated supervisor verification")
        elif step == "reroute":
            leg = next((l for l in b["legs"] if l["partner"] == "shelter-a" and l["status"] == "offered"), None)
            check(leg, "No open offer at Shelter A")
            run(b, "full", leg=leg["id"])
        elif step in ("accept", "book"):
            handoff(b, step)
        else:
            check(False, "Unknown simulation step")
    return b["id"]
