"""SaveEveryBite operations API. Demo sessions never write to a live ledger."""
import copy
import json
import os
import re
import time
from contextlib import asynccontextmanager
from io import BytesIO

from fastapi import FastAPI, Request, HTTPException, Response, UploadFile, Form
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from pydantic import BaseModel, ValidationError
from app.agents.workflow import (RECEIPT_LABELS, without_receipt, Offer, Partner, Kitchen, WorkspaceSettings, fresh, ensure_defaults,
                                 dispatch_options, check, uid, new_batch, intake_groups, metrics, releaseable, safety_issues,
                                 can_agent_release, CLOSED, planning_nodes, remaining_budget)
from app.agents.orchestration import transition, record
from app.agents.inference import infer
from app.agents.matching import assess, explain
from app.agents.dietary import assess_diet
from app.agents.rescue_game import Challenge, evaluate
from app.agents.llm_agents import advise_haccp_case, advise_dispatch_case, negotiate_partner_reply
from app.knowledge import panel
from app.ledger import ledger
from app import facilities, prototype as proto
from app.maps import router as maps_router
from app.config import get_settings
from app.security import (
    SESSION_COOKIE,
    SecurityMiddleware,
    allowed_origins,
    authenticate_request,
    create_session_token,
    is_pin_required,
    configured_pins,
    match_pin,
    session_ttl_seconds,
)
from app.adapters.ai_client import transcribe_voice_note, analyze_surplus_multimodal, strip_exif_and_encode
from app.adapters.blob_storage import upload_rescue_photo


@asynccontextmanager
async def lifespan(app):
    await ledger.start()
    yield
    if ledger.pool:
        await ledger.pool.close()


_pin_mode = is_pin_required()
app = FastAPI(
    lifespan=lifespan,
    title="SaveEveryBite operations",
    version="2.0",
    docs_url=None if _pin_mode else "/docs",
    redoc_url=None if _pin_mode else "/redoc",
    openapi_url=None if _pin_mode else "/openapi.json",
)
# Middleware executes in reverse registration order:
# CORSMiddleware runs outermost so even 401/429 responses carry proper CORS headers.
app.add_middleware(SecurityMiddleware)
app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins(),
    allow_credentials=True,
    allow_methods=["GET", "POST", "OPTIONS"],
    allow_headers=[
        "Content-Type",
        "Authorization",
        "X-Demo",
        "X-Demo-Role",
        "X-Demo-Kitchen",
        "X-Demo-Partner",
        "X-Access-Pin",
    ],
)
app.include_router(maps_router)


class PinSubmission(BaseModel):
    pin: str


@app.get("/api/auth/status")
async def auth_status(request: Request, response: Response):
    response.headers["Cache-Control"] = "no-store"
    required = is_pin_required()
    label = authenticate_request(request)
    return {"required": required, "available": bool(configured_pins()),
            "authenticated": bool(label), "label": label,
            "daily_limit": daily_limit(label), "pin_limit": daily_limit(True)}


@app.post("/api/auth/pin")
async def auth_pin(body: PinSubmission, request: Request, response: Response):
    response.headers["Cache-Control"] = "no-store"
    if not configured_pins():
        raise HTTPException(403, "PIN access unavailable")
    label = match_pin(body.pin)
    if not label:
        raise HTTPException(401, "Invalid PIN")
    token = create_session_token(label)
    secure_cookie = (
        request.url.scheme == "https"
        or request.headers.get("x-forwarded-proto", "").lower() == "https"
        or get_settings().public_app_url.startswith("https://")
    )
    response.set_cookie(
        key=SESSION_COOKIE,
        value=token,
        max_age=session_ttl_seconds(),
        httponly=True,
        secure=secure_cookie,
        samesite="lax",
        path="/",
    )
    return {"authenticated": True, "label": label}


@app.post("/api/auth/logout")
async def auth_logout(response: Response):
    response.headers["Cache-Control"] = "no-store"
    response.delete_cookie(key=SESSION_COOKIE, path="/")
    return {"authenticated": False}


@app.get("/api/safety/evidence")
def safety_evidence(response: Response, topics: str = "", city: str = ""):
    """Public references only. No lot details, identity, provider or ledger access."""
    response.headers["Cache-Control"] = "public, max-age=300"
    return panel(topics[:240].split(","), city[:40])


@app.post("/api/game/plan")
def game_plan(data: Challenge, response: Response):
    """Stateless simulation. No identity, ledger, partner or Azure model access."""
    response.headers["Cache-Control"] = "no-store"
    return evaluate(data)


ACCESS = {
    "chef": {"answer_checks", "submit", "correct"},
    "supervisor": {"farm_review", "split_review", "request_checks", "review", "agent_review", "reject", "return", "resume", "recall", "resolve", "pause", "close_balance"},
    "operations": {"facility", "assign_driver", "hold_balance", "partner", "kitchen", "replan", "cancel", "pause", "delay", "driver_cancel", "book", "notify"},
    "courier": {"pickup", "driver_cancel", "delay", "pause"},
    "recipient": {"capacity", "accept", "decline", "full", "receive", "pause"},
    "analyst": set(),
}
VALID_ROLES = {"admin", *ACCESS}
DEMO_NAMES = {
    "demo": "demo",
    "admin": "Operations Admin (Demo)",
    "chef": "Banquet Chef (Demo)",
    "supervisor": "Food Safety Supervisor (Demo)",
    "operations": "Dispatch Coordinator (Demo)",
    "recipient": "Recipient Partner (Demo)",
    "courier": "Fleet Courier (Demo)",
    "analyst": "ESG Analyst (Demo)",
}


PROTOTYPE = proto.KEY


async def identity(req):
    shared = os.getenv("SHARED_PROTOTYPE") == "1"
    key = req.headers.get("authorization", "").removeprefix("Bearer ").strip()
    if key:
        if shared:
            raise HTTPException(403, "Use the shared prototype")
        profile = json.loads(os.getenv("OPERATIONS_KEYS", "{}")).get(key)
        if not profile:
            profile = await ledger.lookup_key(key)
        if not profile:
            raise HTTPException(403, "Invalid workspace key")
        org = profile["org"]
        workspace_key = org if re.fullmatch(r"demo:[a-f0-9-]{32,40}", org) else "org:"+org
        return workspace_key, profile["role"], profile.get("partner"), profile["name"]
    demo = req.headers.get("x-demo", "")
    if not re.fullmatch(r"[a-f0-9-]{32,40}", demo):
        raise HTTPException(401, "Choose a workspace")
    demo_role = req.headers.get("x-demo-role", "").strip().lower()
    workspace_id = "demo:"+demo
    if shared:
        # Explicit playback never shares a ledger with the seven working roles.
        if demo_role == "demo":
            return "demo:play:"+demo, "demo", None, "Playback"
        role = demo_role or "control"
        proto.require(role in ACCESS or role=="control")
        scope = None
        if role=="chef":
            scope = req.headers.get("x-demo-kitchen") or "kitchen-creekside"
        elif role=="recipient":
            scope = req.headers.get("x-demo-partner") or "shelter-a"
        elif role=="courier":
            scope = req.headers.get("x-demo-partner") or "driver-1"
            proto.require(scope in proto.DRIVERS)
        actor = "Operations (Demo)" if role=="control" else DEMO_NAMES[role]
        return PROTOTYPE, role, scope, actor + (" · "+scope if scope else "")
    if demo_role and demo_role in VALID_ROLES:
        partner = req.headers.get("x-demo-partner", "").strip() or None
        if demo_role == "recipient" and not partner:
            partner = "shelter-a"
        return workspace_id, demo_role, partner if demo_role in ("recipient", "courier") else None, DEMO_NAMES[demo_role]
    return workspace_id, "demo", None, "demo"


def shared_permissions(role):
    if role=="control":
        return proto.CONTROL
    if role=="operations":
        return proto.DISPATCH | {"book"}
    return ACCESS[role]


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
    return dict(version=2, release=os.getenv("RELEASE_SHA", "local"), database="PostgreSQL" if ledger.pool else "SQLite",
                extraction=s.has_azure_openai, messaging=s.whatsapp_provider)


def daily_limit(label):
    public = int(os.getenv("DEMO_AI_DAILY_REQUESTS", "20"))
    if public <= 0 or not label:
        return max(0, public)
    return max(0, int(os.getenv("PIN_AI_DAILY_REQUESTS", "100")))


async def reserve_demo_ai(key, units=1, request: Request | None = None):
    # Authentication and burst limits must not bypass the daily spending guard.
    if not key.startswith("demo:"):
        return
    now = int(time.time())
    label = getattr(request.state, "pin_label", None) if request else None
    limit = daily_limit(label)
    # Share one daily allowance across all PIN sessions, independent of workspace role.
    bucket = "limits:demo-ai:pin" if label else "limits:demo-ai"
    async with ledger.lock(bucket, now) as limits:
        if limits.get("day") != now // 86400:
            limits.update(day=now // 86400, used=0)
        if limits["used"] + units > limit:
            raise HTTPException(429, "Daily demo AI limit reached. Use guided simulation or manual entry.")
        limits["used"] += units


def assigned(leg, role, partner):
    if role=="courier" and partner:
        return leg.get("driver")==partner
    if role == "courier" and not partner:
        return leg["status"] in ("booked", "picked")
    owner = leg.get("driver") if role == "courier" else None
    return bool(partner) and (owner or leg["partner"]) == partner


def snapshot(w, role, partner, actor, now, members=None, shared=False):
    ensure_defaults(w, now)
    if shared and role=="chef":
        proto.kitchen(w,partner)
    if shared and role=="recipient":
        node=w["partners"].get(partner)
        proto.require(node and (node.get("kind") not in ("farm","compost") or node.get("approval")))
    limited = role in ("courier", "recipient")
    cases = []
    for b in reversed(list(w["batches"].values())):
        if shared and role=="chef" and not proto.owns(w,b,partner):
            continue
        legs = [l.copy() for l in b["legs"] if not limited or assigned(l, role, partner)]
        if limited and not legs:
            continue
        for l in legs:
            if role not in ("demo", "operations", "admin"):
                l.pop("pickup", None)
                l.pop("dropoff", None)
        agent_ok, agent_msg = can_agent_release(b)
        row = dict(b, legs=legs, metrics=metrics(b),
                   eligible=[releaseable(t) for t in b["lots"]],
                   lot_issues=[safety_issues(t) for t in b["lots"]],
                   agent_eligible=agent_ok and bool(w["settings"].get("auto_approve_eligible", True)),
                   agent_reason=agent_msg if w["settings"].get("auto_approve_eligible", True) else "Auto-release disabled in workspace settings.")
        row.pop("_graph", None)
        if shared and role in ("control","chef","supervisor","operations") and b["status"] in ("unplaced","partial"):
            row["matching"] = explain(w, b, now)
        if role == "demo" and w["demo"] and w.get("scenario") == b["id"] and b["status"] == "completed":
            from app.receipt import summary
            row["consolidated"] = summary(w,b)
        if role in ("demo", "admin", "operations"):
            row["dispatch_options"] = dispatch_options(w, b, now)
        if role not in ("demo", "admin", "chef", "supervisor"):
            for private in ("kitchen_request", "answered_checks", "parent", "separated"):
                row.pop(private, None)
        if limited:
            row.pop("intake_group", None)
            row.pop("activity", None)
            for field in ("photo_url", "photo_urls", "illustration", "analysis_summary", "agent_reason"):
                row.pop(field, None)
            for leg in legs:
                if role == "recipient":
                    leg.pop("driver", None)
                    leg.pop("booking", None)
                if role == "courier":
                    dest = w["partners"].get(leg["partner"], {})
                    leg["destination"] = [dest.get("lat"), dest.get("lng")]
                    leg["address"] = dest.get("address", "")
                    row["address"] = next((k.get("address", "") for k in w["kitchens"].values()
                                           if k["name"] == b["site"]), "")
        if not limited:
            row["without_receipt"] = without_receipt(b)
        if limited:
            row.pop("balance_reason", None)
            for leg in legs:
                leg.pop("shortage_reason", None)
                leg.pop("resolution", None)
            indexes = sorted({int(i) for l in legs for i, g in l["split"].items() if g})
            own = [dict(b["lots"][i], grams=sum(l["split"].get(str(i), 0) for l in legs)) for i in indexes]
            for l in legs:
                l["split"] = {str(j): l["split"].get(str(i), 0) for j, i in enumerate(indexes)}
            row.update(events=[], reasons=[], alternatives=[], lots=own,
                       eligible=[releaseable(t) for t in own],
                       lot_issues=[safety_issues(t) for t in own],
                       budget=0, remaining=0, excluded=[])
            row["metrics"] = metrics(row)
            row["budget"] = row["metrics"]["cost"]
        if shared:
            if role in ("control","operations"):
                for field in ("photo_url","photo_urls","analysis_summary"):
                    row.pop(field,None)
            if role in ("control","supervisor","operations","chef"):
                row["next_roles"] = proto.tasks(b)
                if not b.get("kitchen_id"):
                    row["kitchen_id"] = next((k for k,n in w["kitchens"].items() if n["name"]==b["site"]),None)
        cases.append(row)
    nodes = [dict(n, state="unconfirmed") if n["until"] <= now else n.copy()
             for n in w["partners"].values() if not limited or n["id"] == partner]
    for n in nodes:
        n.pop("manual_capacity", None)
        if role not in ("admin","demo","control","operations","supervisor"):
            for field in ("contact","registration","review_note","reviewer","applicant","has_document"):
                n.pop(field, None)
        if n["state"]=="available" and not n["free"]:
            n["state"]="full"
        if role not in ("demo","admin","supervisor","operations","control") and n.get("approval"):
            n["approval"] = True
        if role not in ("admin", "operations","control") and not (role in ("supervisor","demo") and n.get("registration")):
            n.pop("phone", None)
    all_perms = sorted({a for perms in ACCESS.values() for a in perms} | {"settings", "member", "kitchen"})
    perms = all_perms if role in ("demo", "admin") else sorted(ACCESS.get(role, set()))
    payload = dict(
        demo=w["demo"], role=role, actor=actor, partner=partner,
        driving=bool(ledger.pool and os.getenv("AZURE_MAPS_KEY") and os.getenv("AZURE_MAPS_ROUTING") == "enabled"),
        batches=cases, partners=nodes,
        kitchens=list(w["kitchens"].values()) if not limited else [],
        settings=w["settings"],
        messages=[m for m in w["messages"] if role in ("admin", "operations", "demo") or
                  (role == "recipient" and m["partner"] == partner)],
        version=w["version"], now=now, permissions=perms,
    )
    if w["demo"] and role == "demo" and w.get("exercise"):
        payload["exercise"] = dict(id=w["exercise"], response=w.get("response"), feed=w.get("feed_choice"),
                                   produce=w.get("produce_case"), scenario=w.get("tour_type","intake"))
    if w["demo"]:
        payload["demo_partners"] = [dict(id=p["id"], name=p["name"], tier=p["tier"]) for p in w["partners"].values() if p.get("kind") not in ("farm","compost") or p.get("approval")]
    if role in ("demo","admin","operations"):
        payload["drivers"] = [dict(id=m["partner"], name=m["name"]) for m in members or []
                              if m["active"] and m["role"] == "courier" and (m["partner"] or "").startswith("driver-")]
    if members is not None and role in ("admin","demo"):
        payload["members"] = members
    if shared:
        payload["permissions"]=sorted(shared_permissions(role))
        if role=="control":
            payload["role_history"]=w.get("role_history",[])[-25:]
        return proto.project(w,payload,role,partner)
    return payload


@app.get("/api/workspace")
async def workspace(request: Request, response: Response):
    key, role, partner, actor = await identity(request)
    now = int(time.time())
    if role not in {"control","admin", "demo", *ACCESS}:
        raise HTTPException(403)
    response.headers["Cache-Control"] = "private, no-store"
    members = None
    if role in ("admin", "demo", "operations"):
        org_id = key.removeprefix("org:")
        members = await ledger.list_members(org_id)
    async with ledger.lock(key, now) as w:
        return snapshot(w, role, partner, actor, now, members=members, shared=key==PROTOTYPE)


@app.post("/api/matching-preview")
async def matching_preview(request: Request, data: dict):
    key, role, partner, _ = await identity(request)
    proto.require(key == PROTOTYPE and role == "chef")
    now = int(time.time())
    async with ledger.lock(key, now) as w:
        kitchen = proto.kitchen(w, partner)
        bid = data.pop("batch", None)
        offer = Offer.model_validate(data)
        proto.require(offer.site == kitchen["name"])
        minutes, budget, excluded = offer.minutes, kitchen["budget"], []
        if bid:
            b = w["batches"].get(bid) if isinstance(bid,str) else None
            proto.require(b and proto.owns(w,b,partner))
            if b.get("rematch"):
                minutes = min(minutes, (b["deadline"]-now)//60)
                budget, excluded = remaining_budget(w,b), b["excluded"]
        nodes = planning_nodes(w, {"site":offer.site}, now)
        rows = []
        for item in offer.lots:
            route = {"compost":"recycle","feed":"feed"}.get(item.destination, "release")
            lot = dict(item.model_dump(), decision=route, left=item.grams)
            # Preview assumes the final kitchen check. It does not alter stored declarations.
            lot["checked"] = True
            lot["dietary"] = assess_diet(lot)
            rows.append(dict(assess(lot, nodes, budget, minutes, excluded), dietary=lot["dietary"]))
        return rows


def edit_partner(w, data, now):
    node = Partner.model_validate(data.get("partner", {})).model_dump()
    if node["diet_policy"]:
        node["halal"] = node["diet_policy"] != "standard"
    check(w["demo"] or node["origin"], "Specify which kitchen this quote covers")
    pid = data.get("id") or uid()
    old = w["partners"].get(pid)
    check(old or len(w["partners"]) < 100, "Maximum 100 directory entries")
    check((old and old["tier"] == 3) or node["tier"] != 3 or node["kind"] == "farm", "Use facility registration for compost plants")
    check(not old or not old.get("registration"), "Use facility registration to edit this site")
    kind = node["kind"]
    check(not old or old.get("kind","standard")==kind, "Register a separate site to change its purpose")
    if kind in ("farm","hotel"):
        check(node["origin"] and node["address"], "Kitchen and receiving address required")
        check(node["tier"] == (3 if kind=="farm" else 2), "Invalid site tier")
    if kind=="farm":
        check(w["demo"] and node["species"], "Animal-feed registration requires a demo and animal type")
        if old and old.get("approval") and all(node[k]==old[k] for k in
                ("species","name","address","lat","lng","origin","phone")):
            node["approval"] = old["approval"]
        else:
            node["state"]="unconfirmed"
    # Keep the exact route search bounded per source even in a large directory.
    peers=[n for n in w["partners"].values() if n["id"]!=pid and n.get("kind")!="farm"]
    if kind!="farm":
        def scope(n):
            return "" if w["demo"] and n.get("kind") not in ("hotel","compost") else n["origin"].casefold()
        scopes=[scope(n) for n in peers+[node]]
        check(scopes.count("")+max((scopes.count(k) for k in set(scopes) if k),default=0)<=10,
              "Limit each kitchen to ten delivery partners")
    if old:
        check(not any(l["partner"] == pid and l["status"] not in ("received", "cancelled")
                      for b in w["batches"].values() for l in b["legs"]),
              "Resolve active reservations before editing the partner")
    check(not node["phone"] or all(p["id"] == pid or p["phone"] != node["phone"]
                                   for p in w["partners"].values()), "Phone already registered")
    w["partners"][pid] = dict(node, id=pid, until=now+3600)
    if w["demo"]:
        w["partners"][pid]["manual_capacity"] = True


def edit_kitchen(w, data):
    ensure_defaults(w)
    if data.get("delete") and data.get("id"):
        w["kitchens"].pop(data["id"], None)
        return
    k = Kitchen.model_validate(data.get("kitchen", {})).model_dump()
    kid = data.get("id") or ("kitchen-" + uid()[:8])
    check(kid in w["kitchens"] or len(w["kitchens"]) < 100, "Maximum 100 saved kitchens")
    w["kitchens"][kid] = dict(k, id=kid)

@app.get("/api/facilities/{pid}/document")
async def facility_document(pid: str, request: Request):
    import base64
    key, role, _, _ = await identity(request)
    if key==PROTOTYPE:
        proto.require(role in ("control","supervisor"))
    if role not in ("demo","admin","control","operations","supervisor"):
        raise HTTPException(403)
    async with ledger.lock(key, int(time.time())) as w:
        raw = w.get("facility_docs",{}).get(pid)
        if not raw:
            raise HTTPException(404)
        return Response(base64.b64decode(raw), media_type="image/jpeg",
                        headers={"Cache-Control":"private, no-store"})



@app.post("/api/actions")
async def actions(request: Request, data: dict):
    key, role, partner, actor = await identity(request)
    action, rid = data.get("action"), data.get("request")
    check(isinstance(action, str) and isinstance(rid, str) and 8 <= len(rid) <= 100, "Missing request ID")
    if action == "walkthrough" and (key == PROTOTYPE or role != "demo" or not key.startswith("demo:")):
        raise HTTPException(403, "Demo only")
    if action == "reset" and (role != "admin" or not request.headers.get("authorization", "").removeprefix("Bearer ").strip()):
        raise HTTPException(403, "Signed-in demo administrator required")
    if os.getenv("SHARED_PROTOTYPE") == "1" and action in {"member", "settings"}:
        raise HTTPException(403, "Unavailable in prototype")
    if action == "member":
        check(role in ("admin", "demo"), "Admin access required")
        org_id = key.removeprefix("org:")
        if data.get("revoke"):
            await ledger.revoke_member(org_id, str(data["revoke"]))
            return dict(ok=True)
        m_role = str(data.get("role", "")).strip().lower()
        m_name = str(data.get("name", "")).strip()[:80]
        m_partner = str(data.get("partner", "") or "").strip() or None
        if m_role == "courier" and not m_partner:
            m_partner = "driver-" + uid()
        check(m_role in VALID_ROLES and m_name, "Provide member name and valid role")
        check(m_role not in ("recipient", "courier") or m_partner, "Select a partner for recipient or courier roles")
        member, api_key = await ledger.create_member(org_id, m_name, m_role, m_partner)
        return dict(member=member, api_key=api_key)
    if action == "settings":
        check(role in ("admin", "demo"), "Admin access required")
    elif key==PROTOTYPE:
        proto.require(action in shared_permissions(role))
        if role=="chef":
            proto.require(not data.get("auto_release"))
    elif action != "reset":
        permit(role, action)
    if key==PROTOTYPE and action=="assign_driver":
        proto.require(data.get("driver") in proto.DRIVERS)
    elif action == "assign_driver" and data.get("driver"):
        members = await ledger.list_members(key.removeprefix("org:"))
        check(any(m["role"] == "courier" and m["partner"] == data["driver"] and m["active"]
                  and str(m["partner"]).startswith("driver-") for m in members), "Choose an active driver")
    now = int(time.time())
    async with ledger.lock(key, now) as w:
        ensure_defaults(w, now)
        if key==PROTOTYPE:
            rid = json.dumps([role,partner,rid])
            if role=="chef":
                site=proto.kitchen(w,partner)
                if action in ("submit","correct"):
                    submitted=data.get("offer",{})
                    proto.require(isinstance(submitted,dict) and submitted.get("site")==site["name"])
            if role=="recipient":
                node=w["partners"].get(partner)
                proto.require(node and (node.get("kind") not in ("farm","compost") or node.get("approval")))
        if rid in w["requests"]:
            return w["requests"][rid]
        if data.get("version") != w["version"]:
            raise HTTPException(409, "Updates available. Refresh before confirming.")
        bid = data.get("batch")
        if action == "reset":
            check(w["demo"] and role in ("demo", "admin"), "Reset is demo only")
            w.clear()
            w.update(fresh(True, now))
            w["version"] = data["version"]
        elif action == "walkthrough":
            from app.walkthrough import advance
            step = data.get("step")
            bid = advance(w, step, now, bid)
            if step in ("circular","intake","farm_start") and data.get("interactive") is True:
                w["exercise"] = bid
            if step in ("take_all","take_ten","reroute") and w.get("exercise") == bid:
                w["response"] = step
        elif action == "capacity":
            check(role == "recipient" and partner in w["partners"], "Recipient required")
            node = w["partners"][partner]
            check(node["state"] in ("available","full"), "Contact dispatch to reopen this site")
            free = data.get("grams")
            check(type(free) is int and 0 <= free <= 100000000, "Enter remaining space")
            node.update(free=free, state="available" if free else "full")
            if w["demo"]:
                node["manual_capacity"] = True
        elif action == "facility":
            facility_id = facilities.register(w, data, now, actor)
        elif action == "farm_review":
            facilities.review(w, data, actor, now)
        elif action == "partner":
            edit_partner(w, data, now)
        elif action == "kitchen":
            if key==PROTOTYPE:
                old=w["kitchens"].get(data.get("id"))
                name=(data.get("kitchen") or {}).get("name","").strip()
                if old and (data.get("delete") or old["name"]!=name):
                    check(not any(b["site"]==old["name"] for b in w["batches"].values()),"Kitchen has rescue records")
                check(not any(k!=data.get("id") and n["name"].casefold()==name.casefold()
                              for k,n in w["kitchens"].items()),"Kitchen already registered")
            edit_kitchen(w, data)
        elif action == "settings":
            w["settings"] = WorkspaceSettings.model_validate(data.get("settings", {})).model_dump()
        elif action == "submit":
            offer = Offer.model_validate(data.get("offer", {}))
            parts = intake_groups(offer)
            for part in parts:
                for old in w["batches"].values():
                    if (old["site"] == part.site and old["status"] not in CLOSED and
                            [(t["name"].casefold(), t["grams"]) for t in old["lots"]] ==
                            [(t.name.casefold(), t.grams) for t in part.lots] and not data.get("distinct")):
                        raise HTTPException(409, "Possible duplicate · "+old["id"])
            records = [new_batch(w, part, now, actor) for part in parts]
            bid = records[0]["id"]
            for created in records:
                if key == PROTOTYPE:
                    created["kitchen_id"] = partner
                if len(records) > 1:
                    created["intake_group"] = bid
                transition(w, created, action, data, now, actor)
        else:
            b = w["batches"].get(bid)
            check(b, "Select an existing rescue")
            if key==PROTOTYPE and role=="chef":
                proto.require(proto.owns(w,b,partner))
            if role in ("recipient", "courier"):
                check(any(assigned(l, role, partner) and l["id"] == data.get("leg") for l in b["legs"]),
                      "Wrong assignment")
            if action == "assign_driver":
                leg = next((l for l in b["legs"] if l["id"] == data.get("leg")), None)
                check(leg and leg["status"] == "booked" and b["status"] not in CLOSED | {"paused"}, "Booking required")
                leg["driver"] = data.get("driver") or None
                b["events"].append(dict(at=now, action=action, actor=actor, note=leg["name"]))
            elif action == "split_review":
                blocked = [i for i, lot in enumerate(b["lots"]) if not releaseable(lot)]
                check(len(blocked) == 1 and len(b["lots"]) > 1 and now < b["deadline"], "Review individual lots")
                transition(w, b, "request_checks", dict(index=blocked[0], separate=True,
                           fields=["temp","hours","packaging","expired","allergens","checked"], note=data.get("note")), now, actor)
                transition(w, b, "review", dict(decisions=["release"]*len(b["lots"]), note=data.get("note")), now, actor)
            elif action == "notify":
                msg = next((m for m in w["messages"] if m["leg"] == data.get("leg") and m["batch"] == bid), None)
                check(msg and msg["status"] in ("pending", "failed") and not w["demo"], "Check notification status")
                check(b["status"] not in CLOSED | {"paused"}, "Case is on hold")
                check(any(l["id"] == msg["leg"] and l["status"] == "offered" for l in b["legs"]),
                      "Offer no longer active")
                phone = w["partners"][msg["partner"]]["phone"]
                check(phone, "Missing partner number")
                msg["status"] = "sending"
            else:
                transition(w, b, action, data, now, actor)
        if key==PROTOTYPE:
            target=facility_id if action=="facility" else bid or data.get("id") or partner or ""
            proto.audit(w,role,action,actor,now,target)
        w["version"] += 1
        result = dict(id=bid, version=w["version"])
        if action == "submit" and len(records) > 1:
            result["linked"] = [r["id"] for r in records]
        w["requests"][rid] = result
    if action == "notify":
        from app.adapters.whatsapp import dispatch_offer
        outcome = await dispatch_offer(phone, msg["body"])
        async with ledger.lock(key, int(time.time())) as w:
            next(m for m in w["messages"] if m["leg"] == msg["leg"])["status"] = outcome
            w["version"] += 1
    return result


@app.post("/api/check-reading")
async def check_reading(request: Request, audio: UploadFile):
    key, role, _, _ = await identity(request)
    permit(role, "submit")
    sound = await audio.read(2000001)
    check(0 < len(sound) <= 2000000, "Record a short measurement")
    await reserve_demo_ai(key, request=request)
    transcript, _, _, _ = await transcribe_voice_note(sound, "measurement.webm")
    return {"transcript": transcript[:250]}


@app.post("/api/extract")
async def extract(request: Request, note: str = Form(""), photo: list[UploadFile] | None = None,
                  audio: UploadFile | None = None, site: str = Form(""), preview: bool = Form(False),
                  language: str = Form("")):
    key, role, _, _ = await identity(request)
    permit(role, "submit")
    check(note.strip() or photo or audio, "Provide a note, photo or audio")
    check(language in ("", "en", "ar", "hi", "ml", "ur", "tl"), "Choose a supported voice language")
    check(len(photo or []) <= 5, "Choose up to five photos")
    sound = await audio.read(8000001) if audio else None
    check(len(sound or b"") <= 8000000 and len(note) <= 8000, "File or note too large")
    check(not audio or sound, "Empty recording. Record again.")
    t0 = time.perf_counter()
    images = []
    for upload in photo or []:
        raw = await upload.read(8000001)
        check(0 < len(raw) <= 8000000, "Choose a nonempty photo up to 8 MB")
        try:
            cleaned = strip_exif_and_encode(raw)
        except (OSError, ValueError) as exc:
            raise ValueError("Unreadable photo. Choose JPG, PNG or WebP.") from exc
        check(cleaned not in images, "Duplicate photo. Remove it and retry.")
        images.append(cleaned)
    clean_bytes, clean_b64 = images[0] if images else (None, None)
    # One low-detail multimodal call per batch. Budget an extra unit for
    # the longer structured response and another for optional transcription.
    await reserve_demo_ai(key, 1 + int(len(images)>1) + int(bool(sound)), request=request)
    outputs, cost, usage = await infer(
        "voice" if sound else "vision",
        voice=lambda _: transcribe_voice_note(sound, audio.filename or "voice.webm", language),
        vision=lambda results: analyze_surplus_multimodal(
            image_bytes=clean_bytes,
            transcript_or_text=(results["voice"][0] + " " + note).strip() if sound else note,
            donor_site_name=site[:120], clean_b64=clean_b64,
            **({"additional_images": [x[1] for x in images[1:]]} if len(images)>1 else {})),
    )
    draft = outputs["vision"]
    transcript = outputs["voice"][0] if sound else ""
    check(0 < len(draft.trays) <= 30, "Use fewer photos or enter dishes manually")
    urls = []
    if not preview:
        for data, _ in images:
            urls.append(await upload_rescue_photo(f"intake-{uid()[:10]}", data) or "")
    elapsed_ms = int((time.perf_counter() - t0) * 1000)
    return dict(
        **draft.model_dump(),
        photo_url=next(filter(bool, urls), ""), photo_urls=urls, photo_count=len(images),
        exif_stripped=bool(clean_bytes),
        transcript=transcript,
        estimated_usd=cost, model_usage=usage,
        elapsed_ms=elapsed_ms,
    )


async def advisory(key, bid, name, call, request: Request | None = None):
    await reserve_demo_ai(key, request=request)
    outputs, cost, usage = await infer(name, **{name: call})
    result, elapsed = outputs[name]
    now = int(time.time())
    async with ledger.lock(key, now) as w:
        if bid in w["batches"]:
            record(w["batches"][bid], name, "advisory", now, elapsed, cost)
    return dict(result, estimated_usd=cost, model_usage=usage)


@app.post("/api/agents/haccp-advise")
async def api_haccp_advise(request: Request, data: dict):
    key, role, _, _ = await identity(request)
    if key==PROTOTYPE:
        proto.require(role=="supervisor")
    if role not in ("demo", "admin", "supervisor", "chef", "operations"):
        raise HTTPException(403, "Action unavailable for this role")
    bid = str(data.get("batch", "")).strip()
    question = str(data.get("question", "") or "")
    async with ledger.lock(key, int(time.time())) as w:
        b = w["batches"].get(bid)
        check(b, "Select an existing rescue")
        b_copy = copy.deepcopy(b)
        b_copy["evidence_city"] = w["settings"].get("city", "")
    return await advisory(key, bid, "haccp", lambda _: advise_haccp_case(b_copy, question), request=request)


@app.post("/api/agents/dispatch-advise")
async def api_dispatch_advise(request: Request, data: dict):
    key, role, _, _ = await identity(request)
    if key==PROTOTYPE:
        proto.require(role=="operations")
    if role not in ("demo", "admin", "operations", "supervisor"):
        raise HTTPException(403, "Action unavailable for this role")
    bid = str(data.get("batch", "")).strip()
    question = str(data.get("question", "") or "")
    now = int(time.time())
    async with ledger.lock(key, now) as w:
        ensure_defaults(w)
        b = w["batches"].get(bid)
        check(b, "Select an existing rescue")
        w_copy = copy.deepcopy(w)
        b_copy = copy.deepcopy(b)
    return await advisory(key, bid, "dispatch", lambda _: advise_dispatch_case(w_copy, b_copy, now, question), request=request)


@app.post("/api/agents/negotiate")
async def api_negotiate(request: Request, data: dict):
    key, role, partner, actor = await identity(request)
    if key==PROTOTYPE:
        proto.require(role=="recipient")
    if role not in ("demo", "admin", "operations", "recipient"):
        raise HTTPException(403, "Action unavailable for this role")
    bid = str(data.get("batch", "")).strip()
    lid = str(data.get("leg", "")).strip()
    message = str(data.get("message", "") or "").strip()
    execute = data.get("execute", True) is not False
    check(bid and lid and message, "Provide batch, route leg, and partner message")

    now = int(time.time())
    async with ledger.lock(key, now) as w:
        b = w["batches"].get(bid)
        check(b, "Select an existing rescue")
        leg = next((l for l in b["legs"] if l["id"] == lid), None)
        check(leg and leg["status"] == "offered", "Route offer is no longer open")
        if role == "recipient":
            check(leg["partner"] == partner, "Wrong assignment")
        offered_grams = sum(leg["split"].values())
        lots_summary = ", ".join(
            f"{b['lots'][int(i)]['name']} ({g/1000:g} kg)" for i, g in leg["split"].items() if g
        )
        partner_name = leg["name"]
        partner_id = leg["partner"]

    await reserve_demo_ai(key, request=request)
    outputs, cost, usage = await infer("negotiation", negotiation=lambda _: negotiate_partner_reply(
        message=message,
        partner_name=partner_name,
        offered_grams=offered_grams,
        lots_summary=lots_summary,
        batch_id=bid,
        leg_id=lid,
    ))
    decision, elapsed_ms = outputs["negotiation"]

    executed = False
    executed_action = None
    now2 = int(time.time())
    async with ledger.lock(key, now2) as w:
        b = w["batches"].get(bid)
        leg = next((l for l in (b or {}).get("legs", []) if l["id"] == lid), None)
        if b:
            record(b, "negotiation", decision.intent, now2, elapsed_ms, cost)
        if execute and leg and leg["status"] == "offered" and decision.confidence >= 0.75 and decision.intent != "clarification":
            if decision.intent in ("accept", "partial_accept"):
                grams = offered_grams if decision.intent == "accept" else max(
                    1, min(offered_grams, int(round((decision.accepted_kg or 0) * 1000)))
                )
                transition(w, b, "accept", {"leg": lid, "grams": grams, "note": decision.reasoning}, now2, "Partner Negotiation Agent")
                executed_action = f"accept ({grams/1000:g} kg)"
            elif decision.intent in ("full", "decline"):
                transition(w, b, decision.intent, {"leg": lid, "note": decision.reasoning}, now2, "Partner Negotiation Agent")
                executed_action = decision.intent
            executed = True
            msg_status = "processed"
        else:
            msg_status = "clarification_required"
        w["messages"].append(dict(
            body=f'{partner_name}: "{message[:300]}" → {executed_action or "clarification"}',
            at=now2,
            status=msg_status,
            batch=bid,
            leg=lid,
            partner=partner_id,
        ))
        if key==PROTOTYPE:
            proto.audit(w,role,executed_action or "clarification",actor,now2,bid)
        w["version"] += 1

    return dict(
        **decision.model_dump(),
        estimated_usd=cost, model_usage=usage,
        executed=executed,
        executed_action=executed_action,
        elapsed_ms=elapsed_ms,
        model=get_settings().azure_openai_deployment_fast,
    )


@app.post("/api/webhooks/whatsapp/inbound")
async def reply(request: Request, data: dict):
    """Authenticated provider gateway normalizes messages. Supports exact commands + LLM NLP negotiation."""
    key, role, _, actor = await identity(request)
    if role != "gateway":
        raise HTTPException(403, "Provider gateway required")
    now = int(time.time())
    nlp_candidate = None
    async with ledger.lock(key, now) as w:
        rid = "inbound:"+str(data.get("message_id", ""))
        check(len(rid) > 8, "Message ID required")
        if rid in w["requests"]:
            return w["requests"][rid]
        text = str(data.get("body", "")).strip()
        phone = str(data.get("phone", "") or "").strip()
        fields = text.split()
        match = None
        bid = lid = ""
        if len(fields) == 3:
            verb, bid, lid = fields
            action = {"FULL":"full", "ACCEPT":"accept", "DECLINE":"decline",
                      "ممتلئة":"full", "قبول":"accept", "رفض":"decline"}.get(verb.upper())
            b = w["batches"].get(bid)
            if action and b and b["status"] not in CLOSED | {"paused", "review", "correction"}:
                match = next((l for l in b["legs"] if l["id"] == lid and l["status"] == "offered"
                              and phone and w["partners"][l["partner"]]["phone"] == phone), None)
        if match:
            transition(w, b, action, {"leg": lid}, now, actor)
            w["messages"].append(dict(body=text[:500], at=now, status="processed", batch=bid, leg=lid, partner=match["partner"]))
            w["version"] += 1
            w["requests"][rid] = dict(status="processed")
            return w["requests"][rid]
        # Check if free-text NLP negotiation can match an active offered leg for this phone
        if phone and text and get_settings().has_azure_openai:
            for cand_b in reversed(list(w["batches"].values())):
                if cand_b["status"] in CLOSED | {"paused", "review", "correction"}:
                    continue
                cand_leg = next((l for l in cand_b["legs"] if l["status"] == "offered"
                                 and w["partners"][l["partner"]]["phone"] == phone), None)
                if cand_leg:
                    nlp_candidate = dict(
                        bid=cand_b["id"], lid=cand_leg["id"], partner=cand_leg["partner"],
                        partner_name=cand_leg["name"], offered_grams=sum(cand_leg["split"].values()),
                        lots_summary=", ".join(f"{cand_b['lots'][int(i)]['name']} ({g/1000:g} kg)" for i, g in cand_leg["split"].items() if g),
                    )
                    break
        if not nlp_candidate:
            w["messages"].append(dict(body=text[:500], at=now, status="clarification_required", batch="", leg="", partner=""))
            w["version"] += 1
            w["requests"][rid] = dict(status="clarification_required")
            return w["requests"][rid]

    # Run Partner Negotiation Agent outside DB lock
    try:
        outputs, cost, usage = await infer("negotiation", negotiation=lambda _: negotiate_partner_reply(
            message=text,
            partner_name=nlp_candidate["partner_name"],
            offered_grams=nlp_candidate["offered_grams"],
            lots_summary=nlp_candidate["lots_summary"],
            batch_id=nlp_candidate["bid"],
            leg_id=nlp_candidate["lid"],
        ))
        decision, elapsed_ms = outputs["negotiation"]
    except Exception:
        decision = None

    now2 = int(time.time())
    async with ledger.lock(key, now2) as w:
        if rid in w["requests"]:
            return w["requests"][rid]
        status_out = "clarification_required"
        b = w["batches"].get(nlp_candidate["bid"])
        leg = next((l for l in (b or {}).get("legs", []) if l["id"] == nlp_candidate["lid"]), None)
        if decision and b:
            record(b, "negotiation", decision.intent, now2, elapsed_ms, cost)
        if decision and leg and leg["status"] == "offered" and decision.confidence >= 0.75 and decision.intent != "clarification":
            if decision.intent in ("accept", "partial_accept"):
                grams = nlp_candidate["offered_grams"] if decision.intent == "accept" else max(
                    1, min(nlp_candidate["offered_grams"], int(round((decision.accepted_kg or 0) * 1000)))
                )
                transition(w, b, "accept", {"leg": leg["id"], "grams": grams, "note": decision.reasoning}, now2, "Partner Negotiation Agent")
            elif decision.intent in ("full", "decline"):
                transition(w, b, decision.intent, {"leg": leg["id"], "note": decision.reasoning}, now2, "Partner Negotiation Agent")
            status_out = "processed"
        w["messages"].append(dict(
            body=text[:500], at=now2, status=status_out,
            batch=nlp_candidate["bid"] if status_out == "processed" else "",
            leg=nlp_candidate["lid"] if status_out == "processed" else "",
            partner=nlp_candidate["partner"],
        ))
        w["version"] += 1
        w["requests"][rid] = dict(status=status_out, reply=decision.reply_message if decision else "")
        return w["requests"][rid]


@app.get("/api/impact")
async def impact(request: Request, period: str = "month", carbon: float | None = None,
                 value: float | None = None, pdf: bool = False):
    from app.impact import summarize, pdf_report
    key, role, _, _ = await identity(request)
    if role not in ("demo","admin","supervisor","analyst","control"):
        raise HTTPException(403)
    check(period in ("day","week","month") and all(x is None or 0 <= x <= 1000000 for x in (carbon,value)),
          "Check period and factors")
    async with ledger.lock(key, int(time.time())) as w:
        data = summarize(w, period, carbon, value)
    if pdf:
        return Response(pdf_report(data, w["demo"], period, carbon, value),
                        media_type="application/pdf", headers={"Cache-Control":"private, no-store"})
    return JSONResponse(data, headers={"Cache-Control":"private, no-store"})


@app.get("/api/report/{bid}")
async def report(bid: str, request: Request):
    key, role, _, _ = await identity(request)
    if key==PROTOTYPE:
        proto.require(role in ("control","supervisor","analyst"))
    if role not in ("demo", "admin", "analyst", "operations", "supervisor","control"):
        raise HTTPException(403)
    async with ledger.lock(key, int(time.time())) as w:
        b = w["batches"].get(bid)
        check(b and b["status"] == "completed", "Reconcile outstanding lots first")
        if w["demo"] and w.get("scenario") == bid and (b.get("separated") or w.get("tour_type")=="farm_start"):
            from app.receipt import render, summary
            return Response(render(summary(w,b)),media_type="application/pdf",headers={"Cache-Control":"private, no-store"})
        m = metrics(b)
        from reportlab.pdfgen.canvas import Canvas
        stream = BytesIO()
        pdf = Canvas(stream)
        pdf.setFillColorRGB(.08, .23, .55)
        pdf.setFont("Helvetica-Bold", 21)
        pdf.drawString(48, 765, "SaveEveryBite   /   "+("SIMULATION" if w["demo"] else "Receipt report"))
        pdf.setFont("Helvetica", 13)
        lines = [bid, "Impact by tier / confirmed receipts only", "Reported, kg     "+str(m["total"]/1000),
                 "Tier 1 / Donation receipts, kg     "+str(m["donated"]/1000),
                 "Tier 2 / Sale receipts, kg     "+str(m["sold"]/1000),
                 "Tier 3 / Recycling receipts, kg     "+str(m["recycled"]/1000),
                 "Animal feed receipts, kg     "+str(m["feed"]/1000),
                 "Unconfirmed, kg     "+str((m["total"]-m["received"])/1000),
                 "Estimated meal equivalents (400 g)     "+str(m["meals"]),
                 "Confirmed diversion     %.1f%%"%(100*m["received"]/m["total"]),
                 "This report records receipts. It does not certify avoided emissions."]
        if w["demo"] and "illustration" in b and not (key==PROTOTYPE and role=="analyst"):
            from datetime import datetime, timezone
            leg = b["legs"][0]
            def stamp(ts):
                return datetime.fromtimestamp(ts, timezone.utc).strftime("%Y-%m-%d %H:%M UTC")
            lines.extend([
                "Simulated handoff history",
                b["site"]+" / "+b["lots"][0]["name"],
                "Submitted "+stamp(b["created"])+" / "+leg["booking"],
                "Pickup "+stamp(leg["collected"])+f' / {leg["pickup_temp"]:g} C',
                "Delivery "+stamp(leg["delivered"])+" / "+leg["name"],
                "Signed: "+leg["signature"],
            ])
        breakdown = without_receipt(b)
        if breakdown:
            lines.append("Without receipt, by reason")
            lines.extend(f"  {RECEIPT_LABELS[code]}: {grams/1000:g} kg" for code, grams in breakdown.items())
        for i, line in enumerate(lines):
            pdf.drawString(48, 700-32*i, line)
        pdf.save()
        return Response(stream.getvalue(), media_type="application/pdf")


@app.get("/api/qr/{bid}/{lid}/{phase}")
async def qr(bid: str, lid: str, phase: str, request: Request):
    key, role, _, _ = await identity(request)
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
    key, role, partner, actor = await identity(request)
    now = int(time.time())
    async with ledger.lock(key, now) as w:
        for b in w["batches"].values():
            for l in b["legs"]:
                if token not in (l["pickup"], l["dropoff"]):
                    continue
                action = "pickup" if token == l["pickup"] else "receive"
                permit(role, action)
                check(role in ("demo","admin") or assigned(l, role, partner), "Wrong assignment")
                check(l["status"] != "cancelled" and b["status"] not in ("recalled","cancelled"), "Handoff cancelled")
                info = dict(batch=b["id"], leg=l["id"], name=l["name"], action=action, grams=sum(l["split"].values()))
                if data.get("confirm") is True and token not in w["requests"]:
                    transition(w, b, action, dict(leg=l["id"], grams=data.get("grams"), temperature=data.get("temperature"), signature=data.get("signature")), now, actor)
                    if key==PROTOTYPE:
                        proto.audit(w,role,action,actor,now,b["id"])
                    w["requests"][token] = info
                    w["version"] += 1
                return dict(info, confirmed=token in w["requests"])
    raise HTTPException(404, "Unknown handoff")
