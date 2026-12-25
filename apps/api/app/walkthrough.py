"""Shared scenarios for the player and interactive dashboard. Only available in disposable demo workspaces."""
from app.agents.workflow import Offer, new_batch, check, fresh, metrics, releaseable
from app.agents.orchestration import transition


def advance(w, step, now, batch_id=None):
    check(w["demo"], "Simulation only")

    def run(b, action, **data):
        transition(w, b, action, data, now, "Simulated " + action)

    def submit(name, grams, sauce=False, produce=False):
        lots = [dict(name=name, grams=grams, temp=67, hours=1, expired=False,
                     packaging="sealed", halal=True, vegetarian=True, checked=True, resale=True)]
        if sauce:
            lots.append(dict(name="Dairy sauce", grams=4000, category="dairy", allergens=["milk"]))
        if produce:
            if not sauce:
                lots.clear()
            lots.append(dict(name="Segregated produce", grams=8000, category="produce", temp=4,
                             hours=1, packaging="sealed", expired=False, checked=True, vegetarian=True))
        offer = Offer(site="Creekside banquet kitchen", lat=25.2425, lng=55.3412,
                      minutes=60, budget=18000 if produce else 15000, lots=lots)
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

    if step in ("practice", "intake", "circular", "farm_start"):
        check(not w["batches"] and not w["version"], "Start in an empty simulation")
        w.update(fresh(True, now))
        if step == "practice":
            from app.seed.rescues import add_history
            add_history(w, now)
            for i, name in enumerate(["Vegetable stew", "Flatbread"], start=1):
                b = submit(name, 4000)
                run(b, "review", decisions=["release"], note="Simulation")
                for action in ("accept", "book", "pickup", "receive")[:4-i*2]:
                    handoff(b, action)
        produce = step in ("circular","farm_start")
        b = submit("Vegetable rice", 38000, step != "farm_start", produce)
        if produce:
            w["partners"]["demo-farm"] = dict(id="demo-farm", name="Desert Grove Farm", tier=3,
                kind="farm", species="Cattle (simulation)", address="Al Khawaneej, Dubai", lat=25.23, lng=55.48,
                origin=b["site"], price=2000, eta=24, free=45000, state="available", until=now+3600,
                phone="", excludes=[], halal=False, vegetarian=False,
                approval=dict(id="DEMO-SITE-001", reference="DEMO-SITE-001", actor="Simulated reviewer", at=now))
            w["tour_type"] = step
            if step=="farm_start":
                w["produce_case"] = b["id"]
        if step != "practice":
            w["scenario"] = b["id"]
    else:
        check(w.get("scenario") in w["batches"], "Start a simulation first")
        b = w["batches"][w["scenario"]]
        if step == "safety":
            if w.get("tour_type")=="circular" and len(b["lots"])==3:
                run(b, "request_checks", index=2, fields=["checked"], separate=True,
                    note="Separate produce for independent farm review")
                w["produce_case"] = b["separated"][-1]
                produce = w["batches"][w["produce_case"]]
                b["budget"] -= 2500
                produce["budget"] = 2500
            check(len(b["lots"]) == 2, "Already checked")
            run(b, "request_checks", index=1, fields=["temp","hours","packaging","expired","checked"],
                separate=True, note="Confirm dairy safety before release")
        elif step in ("feed_approve","feed_decline","feed_receive","feed_alternative"):
            produce = w["batches"].get(w.get("produce_case"))
            check(produce and (produce is b or b["status"]=="completed") and produce["deadline"]>now,
                  "Complete the food receipts before farm review")
            if step in ("feed_approve","feed_decline"):
                check(not w.get("feed_choice"), "Feed decision already recorded")
                if produce is not b:
                    check(produce.get("parent")==b["id"] and produce.get("kitchen_request"), "Missing checks")
                    run(produce, "answer_checks", question=produce["kitchen_request"]["id"], answers={"checked":True})
                check(produce["status"]=="review", "Review the produce first")
                if step=="feed_decline":
                    run(produce, "pause", note="Feed declined. Hold for separate processing review.")
                else:
                    run(produce, "review", decisions=["feed"], farm="demo-farm", feed_verified=True,
                        feed_reference="DEMO-FEED-001", note="Simulated independent lot and species review")
                    check(produce["status"]=="awaiting_recipient" and all(l.get("feed") for l in produce["legs"]),
                          "Farm unavailable")
                w["feed_choice"]=step
            elif step=="feed_alternative":
                check(w.get("feed_choice")=="feed_decline" and produce["status"]=="paused","Hold required")
                run(produce, "resume", note="Simulated separate processor review")
                run(produce, "review", decisions=["recycle"], note="Simulated authorization for compost only")
                check(produce["status"]=="awaiting_recipient" and all(l["partner"]=="compost-1" for l in produce["legs"]),
                      "No processor available")
                w["feed_choice"]=step
            else:
                check(w.get("feed_choice") in ("feed_approve","feed_alternative")
                      and produce["status"]=="awaiting_recipient","Approval required")
                for action in ("accept","book","pickup","receive"):
                    handoff(produce, action)
                check(produce["status"]=="completed","Missing produce receipt")
        elif step == "match":
            check(w.get("tour_type")!="farm_start","Use the feed review")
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
            check(b["status"] == "completed" and b.get("separated"), "Complete the rice delivery first")
            if w.get("tour_type")=="circular":
                check(w["batches"][w["produce_case"]]["status"]=="completed","Finish produce review first")
            held = w["batches"][b["separated"][-1]]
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
