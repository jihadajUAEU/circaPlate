"""Run one authorized ledger transition, pausing at the next external event.

Only small routing values enter LangGraph channels. The transaction owns the
workspace, evidence, credentials and inputs. Never issue network calls here.
"""
from time import perf_counter
from typing import TypedDict

from langgraph.checkpoint.memory import InMemorySaver
from langgraph.graph import END, START, StateGraph
from langgraph.types import Command, Interrupt, interrupt

from . import workflow as rules


class Cursor(TypedDict, total=False):
    status: str
    route: str


def record(batch, node, detail, now, elapsed_ms, cost=None):
    rows = batch.setdefault("activity", [])
    rows.append(dict(node=node, detail=detail, at=now, ms=round(elapsed_ms, 2), usd=cost))
    del rows[:-40]


def restore(saver, config, saved):
    # Rehydrate only the latest interrupted superstep, never deserialize Python objects.
    checkpoint = saved["checkpoint"]
    cfg = saver.put(config, checkpoint, saved["metadata"], checkpoint["channel_versions"])
    for task, channel, values in saved["interrupts"]:
        saver.put_writes(cfg, [(channel, tuple(Interrupt(**v) for v in values))], task)


def save(saver, config):
    item = saver.get_tuple(config)
    return dict(checkpoint=item.checkpoint, metadata=item.metadata,
                interrupts=[[task, channel, [dict(id=v.id, value=v.value) for v in values]]
                            for task, channel, values in item.pending_writes if channel == "__interrupt__"])


def expired(w, b, now):
    # This transition is internal. No HTTP action can request a timer event.
    transition(w, b, "expired", {}, now, "system", timer=True)


def transition(w, b, action, data, now, actor, *, timer=False):
    saver = InMemorySaver()
    config = {"configurable": {"thread_id": b["id"], "checkpoint_ns": ""}}
    saved = b.get("_graph")
    if saved:
        restore(saver, config, saved)

    def wait(state):
        # Resume carries no decisions. Only the authenticated server event can act.
        interrupt({"awaiting": state["status"]})
        return {"status": b["status"]}

    def route(state):
        if action in ("submit", "agent_review"):
            return "safety"
        if action in ("review", "return", "reject", "resume", "correct", "request_checks", "answer_checks"):
            return "supervision"
        if action in ("full", "decline", "accept"):
            return "recipient"
        if action in ("receive", "resolve", "close_balance"):
            return "receipt"
        return "dispatch"

    def apply(state):
        start = perf_counter()
        needs_plan = False

        def defer(*_):
            nonlocal needs_plan
            needs_plan = True

        if timer:
            needs_plan = b["status"] != "paused"
        else:
            rules.command(w, b, action, data, now, actor, plan_routes=defer)
        record(b, route(state), action, now, (perf_counter()-start)*1000)
        if action == "correct":
            return {"route": "safety"}
        return {"route": "allocation" if needs_plan else "settle"}

    def safety(state):
        start = perf_counter()
        enabled = w["settings"].get("auto_approve_eligible", True)
        requested = action == "agent_review" or data.get("auto_release")
        if action == "agent_review":
            rules.check(enabled, "Safety Agent auto-release is disabled in settings.")
        ok, reason = rules.can_agent_release(b)
        if now >= b["deadline"]:
            ok, reason = False, "Pickup window closed. Return for correction."
        if action == "agent_review" or (requested and enabled and ok):
            rules.run_safety_agent(w, b, now, plan_routes=lambda *_: None)
            target = "allocation"
        else:
            target = "settle"
            if requested and enabled:
                rules.log(b, now, "safety_agent_hold", reason, actor="Food Safety Agent")
            elif ok:
                reason = "Awaiting supervisor decision."
        record(b, "safety", reason, now, (perf_counter()-start)*1000)
        return {"route": target}

    def allocation(state):
        start = perf_counter()
        rules.allocate(w, b, now, data.get("target") if action == "replan" else None)
        detail = f'{b["remaining"]/1000:g} kg unplaced'
        record(b, "allocation" if action in ("submit","review","agent_review","correct") else "replan",
               detail, now, (perf_counter()-start)*1000)
        return {"status": b["status"]}

    def settle(state):
        return {"status": b["status"]}

    graph = StateGraph(Cursor)
    graph.add_node("wait", wait)
    graph.add_node("safety", safety)
    graph.add_node("allocation", allocation)
    graph.add_node("settle", settle)
    for name in ("supervision", "recipient", "dispatch", "receipt"):
        graph.add_node(name, apply)
        graph.add_conditional_edges(name, lambda s: s["route"], ["safety", "allocation", "settle"])
    for source in (START, "wait"):
        graph.add_conditional_edges(source, route, ["safety", "supervision", "recipient", "dispatch", "receipt"])
    graph.add_conditional_edges("safety", lambda s: s["route"], ["allocation", "settle"])
    graph.add_edge("allocation", "settle")
    graph.add_conditional_edges("settle", lambda s: END if s["status"] in rules.CLOSED else "wait", [END, "wait"])
    runner = graph.compile(checkpointer=saver)
    result = runner.invoke(Command(resume=True) if saved else {"status": b["status"]}, config)
    if b["status"] not in rules.CLOSED:
        if not result.get("__interrupt__"):
            raise RuntimeError("Workflow failed to pause")
        b["_graph"] = save(saver, config)
    else:
        b.pop("_graph", None)
