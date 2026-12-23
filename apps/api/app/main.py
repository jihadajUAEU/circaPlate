"""CircaPlate operations API. Demo sessions never write to a live ledger."""
import json
import os
import re
import time
from contextlib import asynccontextmanager
from io import BytesIO

from fastapi import FastAPI, Request, HTTPException, Response, UploadFile, Form
from fastapi.responses import JSONResponse
from pydantic import ValidationError
from app.agents.workflow import (Offer, Partner, fresh, check, uid, command, new_batch, metrics,
                                 releaseable, CLOSED, log)
from app.ledger import ledger
from app.config import get_settings
from app.adapters.ai_client import transcribe_voice_note, analyze_surplus_multimodal


@asynccontextmanager
async def lifespan(app):
    await ledger.start()
    yield
    if ledger.pool:
        await ledger.pool.close()


app = FastAPI(lifespan=lifespan, title="CircaPlate operations", version="2.0")
ACCESS = {
    "chef": {"submit", "correct"},
    "supervisor": {"review", "reject", "return", "resume", "recall", "resolve", "pause", "close_balance"},
    "operations": {"partner", "replan", "cancel", "pause", "delay", "driver_cancel", "book", "notify"},
    "courier": {"pickup", "driver_cancel", "delay", "pause"},
    "recipient": {"accept", "decline", "full", "receive", "pause"},
    "analyst": set(),
}


def identity(req):
    key = req.headers.get("authorization", "").removeprefix("Bearer ")
    if key:
        profile = json.loads(os.getenv("OPERATIONS_KEYS", "{}")).get(key)
        if not profile:
            raise HTTPException(403, "Invalid workspace key")
        return "org:"+profile["org"], profile["role"], profile.get("partner"), profile["name"]
    demo = req.headers.get("x-demo", "")
    if not re.fullmatch(r"[a-f0-9-]{32,40}", demo):
        raise HTTPException(401, "Choose a workspace")
    return "demo:"+demo, "demo", None, "demo"


def permit(role, action):
    if role not in ("demo", "admin") and action not in ACCESS.get(role, set()):
        raise HTTPException(403, "Action unavailable for this role")


@app.exception_handler(ValueError)
async def invalid(req, exc):
    if isinstance(exc, ValidationError):
        e = exc.errors()[0]
        message = ".".join(map(str, e["loc"]))+" · "+e["msg"]
    else:
        message = str(exc)
    return JSONResponse({"detail": message}, status_code=422)


@app.get("/api/health")
async def health():
    if ledger.pool:
        await ledger.pool.fetchval("SELECT 1")
    s = get_settings()
    return dict(version=2, database="PostgreSQL" if ledger.pool else "SQLite",
                extraction=s.has_azure_openai, messaging=s.whatsapp_provider)


def snapshot(w, role, partner, now):
    limited = role in ("courier", "recipient")
    cases = []
    for b in reversed(list(w["batches"].values())):
        legs = [l.copy() for l in b["legs"] if not limited or l["partner"] == partner]
        if limited and not legs:
            continue
        for l in legs:
            if role not in ("demo", "operations", "admin"):
                l.pop("pickup")
                l.pop("dropoff")
        row = dict(b, legs=legs, metrics=metrics(b), eligible=[releaseable(t) for t in b["lots"]])
        if limited:
            indexes = sorted({int(i) for l in legs for i,g in l["split"].items() if g})
            own = [dict(b["lots"][i], grams=sum(l["split"].get(str(i),0) for l in legs)) for i in indexes]
            for l in legs:
                l["split"] = {str(j): l["split"].get(str(i), 0) for j,i in enumerate(indexes)}
            row.update(events=[], reasons=[], alternatives=[], lots=own, eligible=[releaseable(t) for t in own],
                       budget=0, remaining=0, excluded=[])
            row["metrics"] = metrics(row)
            row["budget"] = row["metrics"]["cost"]
        cases.append(row)
    nodes = [dict(n, state="unconfirmed") if n["until"] <= now else n.copy()
             for n in w["partners"].values() if not limited or n["id"] == partner]
    for n in nodes:
        if role not in ("admin", "operations"):
            n.pop("phone", None)
    return dict(demo=w["demo"], role=role, batches=cases, partners=nodes,
                messages=[m for m in w["messages"] if not limited or m["partner"] == partner],
                version=w["version"], now=now, permissions=sorted(ACCESS.get(role, set())))


@app.get("/api/workspace")
async def workspace(request: Request, response: Response):
    key, role, partner, _ = identity(request)
    now = int(time.time())
    if role not in {"admin", "demo", *ACCESS}:
        raise HTTPException(403)
    response.headers["Cache-Control"] = "private, no-store"
    async with ledger.lock(key, now) as w:
        return snapshot(w, role, partner, now)


def edit_partner(w, data, now):
    node = Partner.model_validate(data.get("partner", {})).model_dump()
    check(w["demo"] or node["origin"], "Specify which kitchen this quote covers")
    pid = data.get("id") or uid()
    old = w["partners"].get(pid)
    check(old or len(w["partners"]) < 10, "Maximum ten partners per area")
    if old:
        check(not any(l["partner"] == pid and l["status"] not in ("received", "cancelled")
                      for b in w["batches"].values() for l in b["legs"]),
              "Resolve active reservations before editing the partner")
    check(not node["phone"] or all(p["id"] == pid or p["phone"] != node["phone"]
                                   for p in w["partners"].values()), "Phone already registered")
    w["partners"][pid] = dict(node, id=pid, until=now+3600)


@app.post("/api/actions")
async def actions(request: Request, data: dict):
    key, role, partner, actor = identity(request)
    action, rid = data.get("action"), data.get("request")
    check(isinstance(action, str) and isinstance(rid, str) and 8 <= len(rid) <= 100, "Missing request ID")
    permit(role, action)
    now = int(time.time())
    async with ledger.lock(key, now) as w:
        if rid in w["requests"]:
            return w["requests"][rid]
        if data.get("version") != w["version"]:
            raise HTTPException(409, "Updates available. Refresh before confirming.")
        bid = data.get("batch")
        if action == "reset":
            check(w["demo"], "Reset is demo only")
            w.update(fresh(True, now))
            w["version"] = data["version"]
        elif action == "partner":
            edit_partner(w, data, now)
        elif action == "submit":
            offer = Offer.model_validate(data.get("offer", {}))
            for old in w["batches"].values():
                if (old["site"] == offer.site and old["status"] not in CLOSED and
                        [(t["name"].casefold(), t["grams"]) for t in old["lots"]] ==
                        [(t.name.casefold(), t.grams) for t in offer.lots] and not data.get("distinct")):
                    raise HTTPException(409, "Possible duplicate · "+old["id"])
            bid = new_batch(w, offer, now, actor)["id"]
        else:
            b = w["batches"].get(bid)
            check(b, "Select an existing rescue")
            if role in ("recipient", "courier"):
                check(any(l["partner"] == partner and l["id"] == data.get("leg") for l in b["legs"]),
                      "Wrong assignment")
            if action == "notify":
                msg = next((m for m in w["messages"] if m["leg"] == data.get("leg") and m["batch"] == bid), None)
                check(msg and msg["status"] in ("pending", "failed") and not w["demo"], "Check notification status")
                check(b["status"] not in CLOSED | {"paused"}, "Case is on hold")
                check(any(l["id"] == msg["leg"] and l["status"] == "offered" for l in b["legs"]),
                      "Offer no longer active")
                phone = w["partners"][msg["partner"]]["phone"]
                check(phone, "Missing partner number")
                msg["status"] = "sending"
            else:
                command(w, b, action, data, now, actor)
        w["version"] += 1
        result = dict(id=bid, version=w["version"])
        w["requests"][rid] = result
    if action == "notify":
        from app.adapters.whatsapp import dispatch_offer
        outcome = await dispatch_offer(phone, msg["body"])
        async with ledger.lock(key, int(time.time())) as w:
            next(m for m in w["messages"] if m["leg"] == msg["leg"])["status"] = outcome
            w["version"] += 1
    return result


@app.post("/api/extract")
async def extract(request: Request, note: str = Form(""), photo: UploadFile | None = None,
                  audio: UploadFile | None = None):
    _, role, _, _ = identity(request)
    permit(role, "submit")
    check(note.strip() or photo or audio, "Provide a note, photo or audio")
    image = await photo.read(8000001) if photo else None
    sound = await audio.read(8000001) if audio else None
    check(len(image or b"") <= 8000000 and len(sound or b"") <= 8000000 and len(note) <= 8000,
          "File or note too large")
    check(not audio or sound, "Empty recording. Record again.")
    check(not photo or image, "Empty photo. Retry.")
    if sound:
        words, _, _, _ = await transcribe_voice_note(sound, audio.filename or "voice.webm")
        note = words+" "+note
    return await analyze_surplus_multimodal(image, note)


@app.post("/api/webhooks/whatsapp/inbound")
async def reply(request: Request, data: dict):
    """Authenticated provider gateway normalizes messages. Never use a latest-case shortcut."""
    key, role, _, actor = identity(request)
    if role != "gateway":
        raise HTTPException(403, "Provider gateway required")
    now = int(time.time())
    async with ledger.lock(key, now) as w:
        rid = "inbound:"+str(data.get("message_id", ""))
        check(len(rid) > 8, "Message ID required")
        if rid in w["requests"]:
            return w["requests"][rid]
        text = str(data.get("body", "")).strip()
        fields = text.split()
        match = None
        if len(fields) == 3:
            verb, bid, lid = fields
            action = {"FULL":"full", "ACCEPT":"accept", "DECLINE":"decline",
                      "ممتلئة":"full", "قبول":"accept", "رفض":"decline"}.get(verb.upper())
            b = w["batches"].get(bid)
            if action and b and b["status"] not in CLOSED | {"paused", "review", "correction"}:
                match = next((l for l in b["legs"] if l["id"] == lid and l["status"] == "offered"
                              and data.get("phone") and w["partners"][l["partner"]]["phone"] == data["phone"]), None)
        if match:
            command(w, b, action, {"leg":lid}, now, actor)
        status = "processed" if match else "clarification_required"
        w["messages"].append(dict(body=text[:500], at=now, status=status, batch=bid if match else "",
                                  leg=lid if match else "", partner=match["partner"] if match else ""))
        w["version"] += 1
        w["requests"][rid] = dict(status=status)
        return w["requests"][rid]


@app.get("/api/report/{bid}")
async def report(bid: str, request: Request):
    key, role, _, _ = identity(request)
    if role not in ("demo", "admin", "analyst", "operations", "supervisor"):
        raise HTTPException(403)
    async with ledger.lock(key, int(time.time())) as w:
        b = w["batches"].get(bid)
        check(b and b["status"] == "completed", "Reconcile outstanding lots first")
        m = metrics(b)
        from reportlab.pdfgen.canvas import Canvas
        stream = BytesIO()
        pdf = Canvas(stream)
        pdf.setFillColorRGB(.04, .25, .21)
        pdf.setFont("Helvetica-Bold", 21)
        pdf.drawString(48, 765, "CircaPlate   /   "+("SIMULATION" if w["demo"] else "Receipt report"))
        pdf.setFont("Helvetica", 13)
        lines = [bid, "Reported, kg     "+str(m["total"]/1000),
                 "Donation receipts, kg     "+str(m["donated"]/1000),
                 "Sale receipts, kg     "+str(m["sold"]/1000),
                 "Recycling receipts, kg     "+str(m["recycled"]/1000),
                 "Unconfirmed, kg     "+str((m["total"]-m["received"])/1000),
                 "Estimated meal equivalents (400 g)     "+str(m["meals"]),
                 "Confirmed diversion     %.1f%%"%(100*m["received"]/m["total"]),
                 "This report records receipts. It does not certify avoided emissions."]
        for i, line in enumerate(lines):
            pdf.drawString(48, 700-32*i, line)
        pdf.save()
        return Response(stream.getvalue(), media_type="application/pdf")


@app.get("/api/qr/{bid}/{lid}/{phase}")
async def qr(bid: str, lid: str, phase: str, request: Request):
    key, role, _, _ = identity(request)
    if role not in ("demo", "operations", "admin"):
        raise HTTPException(403)
    async with ledger.lock(key, int(time.time())) as w:
        leg = next((l for l in w["batches"].get(bid, {}).get("legs", []) if l["id"] == lid), None)
        check(leg and phase in ("pickup", "dropoff"), "Route not found")
        check(leg["status"] == ("booked" if phase == "pickup" else "picked"), "Unexpected phase")
        import qrcode
        url = get_settings().public_app_url.rstrip("/")+"/handoff/"+leg[phase]
        stream = BytesIO()
        qrcode.make(url).save(stream, format="PNG")
        return Response(stream.getvalue(), media_type="image/png", headers={"Cache-Control":"no-store"})


@app.post("/api/scan/{token}")
async def scan(token: str, request: Request, data: dict):
    key, role, partner, actor = identity(request)
    now = int(time.time())
    async with ledger.lock(key, now) as w:
        for b in w["batches"].values():
            for l in b["legs"]:
                if token not in (l["pickup"], l["dropoff"]):
                    continue
                action = "pickup" if token == l["pickup"] else "receive"
                permit(role, action)
                check(role in ("demo","admin") or partner == l["partner"], "Wrong assignment")
                check(l["status"] != "cancelled" and b["status"] not in ("recalled","cancelled"), "Handoff cancelled")
                info = dict(batch=b["id"], name=l["name"], action=action, grams=sum(l["split"].values()))
                if data.get("confirm") is True and token not in w["requests"]:
                    command(w, b, action, dict(leg=l["id"], grams=data.get("grams")), now, actor)
                    w["requests"][token] = info
                    w["version"] += 1
                return dict(info, confirmed=token in w["requests"])
    raise HTTPException(404, "Unknown handoff")
