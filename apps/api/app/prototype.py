"""Shared prototype roles are simulated responsibilities, not authenticated identities."""
from fastapi import HTTPException

KEY = "demo:shared-prototype"
DRIVERS = {"driver-1": "Courier 1", "driver-2": "Courier 2", "driver-3": "Courier 3"}
CONTROL = {"kitchen", "partner", "facility", "pause"}
DISPATCH = {"request_rematch", "assign_driver", "hold_balance", "replan", "cancel", "pause", "delay", "driver_cancel"}
TERMINAL = {"completed","cancelled","recalled","rejected"}


def require(condition):
    if not condition:
        raise HTTPException(403, "Unavailable for this role or assignment")


def kitchen(w, scope):
    site = w["kitchens"].get(scope)
    require(site is not None)
    return site


def owns(w, batch, scope):
    return batch.get("kitchen_id", scope) == scope and batch["site"] == kitchen(w, scope)["name"]


def tasks(b):
    """A rescue may have several independent destinations at different stages."""
    status = b["status"]
    if status in TERMINAL:
        return []
    if status in ("review","paused","discrepancy"):
        return [("supervisor", None)]
    if status == "correction":
        return [("chef", b.get("kitchen_id"))]
    work = []
    if status in ("partial","unplaced"):
        work.append(("operations", None))
    for leg in b["legs"]:
        state = leg["status"]
        if state in ("offered","picked"):
            work.append(("recipient", leg["partner"]))
        elif state == "accepted" or (state == "booked" and not leg.get("driver")):
            work.append(("operations", None))
        elif state == "booked":
            work.append(("courier", leg["driver"]))
    return list(dict.fromkeys(work))


def project(w, payload, role, scope):
    sites = w["kitchens"]
    payload["shared"] = True
    payload.pop("members", None)
    payload["settings"] = dict(payload["settings"])
    counts = dict.fromkeys(("control","operations","supervisor","analyst","recipient","courier","chef"),0)
    queues = {}
    for batch in w["batches"].values():
        work = tasks(batch)
        for owner in set(r for r,_ in work):
            counts[owner] += 1
        if batch["status"] in ("partial","unplaced","paused","discrepancy"):
            counts["control"] += 1
        for owner, target in work:
            if owner == "chef" and not target:
                target = next((k for k,v in sites.items() if v["name"] == batch["site"]), None)
            if target:
                queues[target] = queues.get(target,0)+1
    pending = [n["kind"] for n in w["partners"].values() if n.get("kind") in ("farm","compost")
               and not n.get("approval") and n.get("review_status","pending")=="pending"]
    counts["supervisor"] += len(pending)
    if role in ("supervisor","control"):
        payload["pending_sites"] = {kind:pending.count(kind) for kind in ("farm","compost")}
    payload["counts"] = counts
    payload["scope_counts"] = queues
    payload["site_choices"] = [dict(id=k,name=v["name"]) for k,v in sites.items()]
    payload["drivers"] = [dict(id=k,name=v) for k,v in DRIVERS.items()]
    if role == "chef":
        payload["kitchens"] = [kitchen(w, scope)]
        payload["settings"]["auto_approve_eligible"] = False
    elif role != "control":
        payload["kitchens"] = []
    if role in ("analyst","chef","courier"):
        payload["partners"] = []
    elif role=="operations":
        payload["partners"] = [{k:v for k,v in n.items() if k in
            ("id","name","tier","kind","lat","lng","state","free","eta","price","origin","address","until")}
            for n in payload["partners"]]
    if role=="analyst":
        for field in ("site_choices","drivers","demo_partners","scope_counts"):
            payload.pop(field,None)
        payload["batches"] = [
            dict(id=b["id"],intake_group=b.get("intake_group"),site=b["site"],status=b["status"],metrics=b["metrics"],created=b["created"],
                 without_receipt=b.get("without_receipt",{}),
                 legs=[dict(name=l["name"],delivered=l.get("delivered")) for l in b["legs"]],
                 lots=[dict(name=l["name"], destination=l.get("destination","auto")) for l in b["lots"]])
            for b in payload["batches"]]
    return payload


def audit(w,role,action,actor,now,target):
    history=w.setdefault("role_history",[])
    history.append(dict(role=role,actor=actor,action=action,at=now,target=target,version=w["version"]+1))
    del history[:-150]
