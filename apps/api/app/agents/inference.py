"""Transient model graph. Media and prompts stay out of durable checkpoints."""
from contextvars import ContextVar
from dataclasses import dataclass, field
from typing import TypedDict

from langgraph.graph import START, END, StateGraph
from langgraph.runtime import Runtime


@dataclass
class Request:
    calls: dict
    outputs: dict = field(default_factory=dict)
    usage: list = field(default_factory=list)


class Step(TypedDict):
    first: str


_meter = ContextVar("inference_costs", default=None)


def meter(completion, deployment):
    """Capture returned usage. Rates in USD per million tokens for the pilot."""
    rates = {"gpt-4o": (2.50, 1.25, 10.00), "gpt-4o-mini": (0.15, 0.075, 0.60),
             "gpt-4.1-mini": (0.40, 0.10, 1.60), "text-embedding-3-small": (0.02, 0, 0)}
    rows = _meter.get()
    usage = getattr(completion, "usage", None)
    if rows is None or not usage:
        return
    prompt = usage.prompt_tokens
    cached = getattr(getattr(usage, "prompt_tokens_details", None), "cached_tokens", 0) or 0
    output = getattr(usage, "completion_tokens", 0) or 0
    cost = None
    if deployment in rates:
        inp, cache, out = rates[deployment]
        cost = ((prompt - cached) * inp + cached * cache + output * out) / 1e6
    rows.append(dict(model=deployment, input_tokens=prompt, cached_tokens=cached,
                     output_tokens=output, usd=cost))


def meter_voice(deployment, duration):
    rows = _meter.get()
    # Sweden Central regional Whisper meter, USD 0.4356/hour.
    cost = duration * 0.4356 / 3600 if duration and deployment == "whisper" else None
    if rows is not None:
        rows.append(dict(model=deployment, seconds=duration, usd=cost))
    return cost


def agent(name):
    async def run(state: Step, runtime: Runtime[Request]):
        ctx = runtime.context
        token = _meter.set(ctx.usage)
        try:
            ctx.outputs[name] = await ctx.calls[name](ctx.outputs)
        finally:
            _meter.reset(token)
        return {}
    return run


def build():
    graph = StateGraph(Step, context_schema=Request)
    names = ["voice", "vision", "haccp", "dispatch", "negotiation"]
    for name in names:
        graph.add_node(name, agent(name))
        graph.add_edge(name, "vision" if name == "voice" else END)
    graph.add_conditional_edges(START, lambda state: state["first"], names)
    return graph.compile()


_models = build()


async def infer(first, **calls):
    ctx = Request(calls)
    await _models.ainvoke({"first": first}, context=ctx)
    known = ctx.usage and all(row["usd"] is not None for row in ctx.usage)
    cost = round(sum(row["usd"] for row in ctx.usage), 9) if known else None
    return ctx.outputs, cost, ctx.usage
