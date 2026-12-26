"""Isolated championship exercise. No operational records, cloud inference or sends."""
from collections import Counter
from math import log
import re
from time import perf_counter
from typing import TypedDict
from uuid import uuid4

from langgraph.graph import END, START, StateGraph
from pydantic import BaseModel, ConfigDict, Field

from .planner import plan


class Challenge(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)
    reply: str = Field(min_length=1, max_length=200)
    budget: int = Field(ge=0, le=150)
    cancelled: bool
    override: bool = False


# A small, in-process multinomial Naive Bayes classifier. The training examples
# describe fictional replies. Numbers and limits are handled separately.
EXAMPLES = {
    "refusal": [
        "our fridge is full", "we have no space", "cannot accept the food",
        "we are full", "sorry no room left", "no capacity today", "we must decline",
        "we can't take any", "no space in our fridge", "we are closed",
        "الثلاجة ممتلئة لا يمكننا الاستلام الآن", "لا توجد مساحة", "نحن ممتلئون",
        "لا نستطيع استلام الطعام", "لا نملك سعة", "المطبخ مغلق", "نعتذر عن الاستلام",
    ],
    "accept": [
        "we can take only kg", "we accept all", "we can receive kg of rice",
        "yes we can take it all", "we can accept kg", "only kg please", "take all kg",
        "we have room for kg", "we can take the full offer", "we accept kg only",
        "نستطيع استلام كغ فقط", "يمكننا قبول كيلو", "نقبل الكمية كاملة",
        "نعم نقبل الكل", "نستطيع أخذ كجم", "يمكننا استلام كيلوغرام فقط", "نقبل كغ", "نستقبل كغ فقط",
    ],
    "clarify": [
        "maybe later what time", "how much food", "we might take kg", "please call me",
        "what time is delivery", "not sure", "can you wait", "what is in it",
        "ربما لاحقا", "في أي وقت", "هل يمكن الانتظار", "ما الكمية", "متى التوصيل",
    ],
}
DIGITS = str.maketrans("٠١٢٣٤٥٦٧٨٩۰۱۲۳۴۵۶۷۸۹", "01234567890123456789")


def words(s):
    return re.findall(r"[^\W\d_]+", s.lower())


COUNTS = {key: Counter(words(" ".join(rows))) for key, rows in EXAMPLES.items()}
VOCAB = set().union(*COUNTS.values())


def classify(reply):
    s = reply.translate(DIGITS).strip().lower().replace("’", "'")
    tokens = [w for w in words(s) if w in VOCAB]
    scores = {k: sum(log((freq[w]+1)/(freq.total()+len(VOCAB))) for w in tokens)
              for k, freq in COUNTS.items()}
    label = max(scores, key=scores.get)
    # A suggestion alone never reserves capacity. Require explicit agreement,
    # one whole-kg quantity or the full offer, and no conflicting conditions.
    nums = re.findall(r"\d+", s)
    refusal = re.search(r"\b(no (space|room|capacity)|cannot|can't|closed|decline|(?:are|is) full)\b|ممتلئ|لا (يمكن|نستطيع|توجد|نملك)|مغلق|نعتذر", s)
    unsure = re.search(r"[?؟:٪%]|[-−]\s*\d|\b(if|maybe|might|later|not|unless|but|before|after|until|except|tomorrow|at|or|don't|won't|ربما|لاحقا|قبل|بعد|إذا|لكن|غدا|غير|ليس|لن|هل|حتى)\b", s)
    explicit = re.search(r"\b(accept|take|receive|room for|only|yes)\b|نقبل|استلام|يمكننا|نستطيع|نعم|نستقبل|فقط", s)
    weight = re.search(r"\d+\s*(?:kgs?|kilograms?|kilos?|كغ|كجم|كيلو(?:غرام)?|كج)\b", s)
    whole = re.search(r"\b(all|entire|full offer)\b|الكل|كامل|الجميع", s)
    if not unsure:
        if refusal and not nums and label == "refusal":
            return "refusal", 0
        if not refusal and explicit and label == "accept" and not re.search(r"\b(no|never)\b|لا ", s):
            if len(nums) == 1 and weight and 0 < int(nums[0]) <= 22 and (not whole or int(nums[0]) == 22):
                qty = int(nums[0])
                return ("full" if qty == 22 else "partial"), qty
            if not nums and whole:
                return "full", 22
    return "clarify", None


class Run(TypedDict, total=False):
    challenge: Challenge
    intent: str
    accepted: int | None
    allocation: dict
    quotes: list
    vehicle: dict | None
    status: str
    dairyHeld: bool
    events: list


def event(agent, tool, result):
    return {"agent": agent, "tool": tool, "result": result}


def check(state):
    attempt = state["challenge"].override
    outcome = "Override refused. " if attempt else ""
    return {"dairyHeld": True, "events": [
        event("Food Safety Agent", "Kitchen record", outcome + "Dairy holding time is missing. Exclude 4 kg from food and feed."),
        event("Recovery Agent", "Separate review", "8 kg of trimmings need farm approval. Dairy needs a separate compost review.")
    ]}


def negotiate(state):
    intent, qty = classify(state["challenge"].reply)
    return {"intent": intent, "accepted": qty,
            "events": state["events"] + [event("Negotiation Agent", "Local intent classifier + quantity check",
                f"Charity A · {intent} · {qty} kg accepted." if qty is not None else
                "No clear commitment. Ask for a quantity and keep 22 kg pending.")]}


def match(state):
    accepted = state["accepted"]
    # C and the canteen already hold 8 kg each. Search only the released
    # balance. Prefer filling C when doing so avoids adding another stop.
    def site(key, capacity, priority):
        return dict(id=key, name=key, free=capacity*1000, state="available", tier=1,
                    eta=0, price=priority, halal=False, vegetarian=False, excludes=[])
    rows, _ = plan([dict(left=(22-accepted)*1000, decision="release", allergens=[])],
                   [site("B", 16, 1), site("C", 12, 0)], 1, 33, set())
    allocation = {"A": accepted, "B": 0, "C": 8}
    for partner, split in rows:
        allocation[partner["id"]] += sum(split.values()) // 1000
    if sum(allocation.values()) != 30 or not (8 <= allocation["C"] <= 20 and 0 <= allocation["B"] <= 16):
        raise RuntimeError("Invalid sample allocation")
    return {"allocation": allocation, "events": state["events"] + [
        event("Matching Agent", "Capacity planner", f"{22-accepted} kg to reassign. B has 16 kg free and C has 12 kg free. "
              f"Add {allocation['B']} kg at B and {allocation['C']-8} kg at C. Keep both 8 kg reservations.")]}


def transport(state):
    c = state["challenge"]
    options = [("Backup van", 36, 26), ("Courier", 74, 27)]
    if not c.cancelled:
        options.insert(0, ("Original driver", 32, 22))
    quotes = [dict(name=name, price=price, minutes=mins, fits=price <= c.budget and mins <= 33)
              for name, price, mins in options]
    choice = min((q for q in quotes if q["fits"]), key=lambda q: q["price"], default=None)
    return {"vehicle": choice, "quotes": quotes, "status": "ready" if choice else "blocked",
            "events": state["events"] + [
                event("Delivery Agent", "Sample quotes · AED " + str(c.budget) + " limit",
                      " · ".join(f"{q['name']} AED {q['price']} / {q['minutes']} min" for q in quotes)),
                event("Lead Agent", "Approval gate", "Awaiting supervisor approval. No bookings made." if choice
                      else "No vehicle fits. Keep reservations and request a budget review.")]}


def build():
    g = StateGraph(Run)
    for name, action in [("check", check), ("negotiate", negotiate), ("match", match), ("transport", transport)]:
        g.add_node(name, action)
    g.add_edge(START, "check")
    g.add_edge("check", "negotiate")
    g.add_conditional_edges("negotiate", lambda s: END if s["accepted"] is None else "match", [END, "match"])
    g.add_edge("match", "transport")
    g.add_edge("transport", END)
    return g.compile()


game_graph = build()


def evaluate(challenge: Challenge):
    started = perf_counter()
    result = game_graph.invoke({"challenge": challenge, "status": "clarify"})
    del result["challenge"]
    return dict(result, run=uuid4().hex[:10], ms=round((perf_counter()-started)*1000, 2))
