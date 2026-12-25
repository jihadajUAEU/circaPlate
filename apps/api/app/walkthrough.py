"""Simulated inputs, real ledger transitions. Only available in disposable demo workspaces."""
from app.agents.workflow import Offer, new_batch, check, fresh, metrics, releaseable
from app.agents.orchestration import transition


def advance(w, step, now, batch_id=None):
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
            if leg["status"] != "cancelled" and not (action == "accept" and leg["status"] == "accepted"):
                run(b, action, leg=leg["id"], grams=sum(leg["split"].values()), note="Demo "+leg["id"])

    if step == "deliver_reviewed":
        check(isinstance(batch_id, str) and batch_id in w["batches"], "Choose a rescue")
        b = w["batches"][batch_id]
        check(b["id"] != w.get("scenario") and b["status"] == "awaiting_recipient"
              and b["legs"] and all(l["status"] == "offered" for l in b["legs"])
              and not any(l["left"] for l in b["lots"]), "Review and fully allocate the rescue first")
        for action in ("accept", "book", "pickup", "receive"):
            handoff(b, action)
        check(b["status"] == "completed", "Delivery incomplete")
        return b["id"]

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
        if step == "intake":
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
        elif step in ("reroute", "take_all", "take_ten"):
            leg = next((l for l in b["legs"] if l["partner"] == "shelter-a" and l["status"] == "offered"), None)
            check(leg, "No open offer at Shelter A")
            if step == "reroute":
                run(b, "full", leg=leg["id"])
            else:
                amount = 10000 if step == "take_ten" else sum(leg["split"].values())
                run(b, "accept", leg=leg["id"], grams=amount, note="Simulated shelter response")
        elif step in ("processor", "recover"):
            check(b["status"] == "completed" and len(b.get("separated", [])) == 1, "Complete the rice delivery first")
            held = w["batches"][b["separated"][0]]
            check(held.get("parent") == b["id"] and held["deadline"] > now, "Restart this scenario")
            if step == "processor":
                check(held["status"] == "correction" and held.get("kitchen_request"), "Already reviewed")
                run(held, "answer_checks", question=held["kitchen_request"]["id"],
                    answers=dict(temp=12, hours=4, packaging="sealed", expired=True, checked=True))
                check(not releaseable(held["lots"][0]), "Review the updated reading")
                # Reassign unused simulated transport funds, never duplicate the budget.
                transfer = b["budget"] - metrics(b)["cost"]
                b["budget"] -= transfer
                held["budget"] += transfer
                run(held, "review", decisions=["recycle"], note="Simulated reviewer: processing only")
                check(held["legs"] and all(l["tier"] == 3 for l in held["legs"]), "Processor unavailable")
            else:
                check(held["status"] == "awaiting_recipient" and all(l["tier"] == 3 for l in held["legs"]),
                      "Processor approval required")
                for action in ("accept", "book", "pickup", "receive"):
                    handoff(held, action)
                check(held["status"] == "completed", "Processor receipt missing")
        elif step in ("accept", "book"):
            handoff(b, step)
        else:
            check(False, "Unknown simulation step")
    return b["id"]
