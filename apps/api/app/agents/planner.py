"""Bounded fixed-price route search. Weights in grams, costs in fils."""
from collections import deque
from itertools import combinations


def eligible(lot, node):
    if node.get("kind") == "farm":
        return (lot["decision"] == "feed" and node["id"] == lot.get("feed_farm")
                and bool(node.get("approval")) and node["approval"]["id"] == lot.get("feed_approval"))
    if node.get("kind") == "compost":
        return (lot["decision"] == "recycle" and bool(node.get("approval"))
                and lot.get("category") in node.get("materials", []))
    if lot.get("destination") == "compost":
        return False
    if node["tier"] == 3:
        return lot["decision"] == "recycle"
    return (
        lot["decision"] == "release"
        and (node["tier"] == 1 or lot["resale"])
        and (not node["halal"] or lot["halal"])
        and (not node["vegetarian"] or lot["vegetarian"])
        and not set(lot["allergens"]).intersection(node["excludes"])
    )


def assign(lots, nodes):
    """Augmenting paths let a restricted lot displace a more flexible one."""
    graph = {"+": {}, "-": {}}

    def edge(a, b, weight):
        graph.setdefault(a, {})[b] = weight
        graph.setdefault(b, {})[a] = 0

    for i, lot in enumerate(lots):
        edge("+", i, lot["left"])
        for n in nodes:
            if eligible(lot, n):
                edge(i, n["id"], lot["left"])
    for n in nodes:
        edge(n["id"], "-", n["free"])
    while True:
        parent = {"+": None}
        queue = deque(["+"])
        while queue and "-" not in parent:
            a = queue.popleft()
            for b, cap in graph[a].items():
                if cap and b not in parent:
                    parent[b] = a
                    queue.append(b)
        if "-" not in parent:
            break
        path, b = [], "-"
        while b != "+":
            a = parent[b]
            path.append((a, b))
            b = a
        amount = min(graph[a][b] for a, b in path)
        for a, b in path:
            graph[a][b] -= amount
            graph[b][a] += amount
    return {n["id"]: {str(i): g for i, g in graph[n["id"]].items()
                      if isinstance(i, int) and g} for n in nodes}


def plan(lots, nodes, budget, minutes, excluded):
    valid, reasons = [], []
    for n in sorted(nodes, key=lambda n: (n["tier"], n["id"])):
        reason = None
        if n["id"] in excluded:
            reason = "declined"
        elif n["state"] != "available":
            reason = n["state"]
        elif n["free"] <= 0:
            reason = "full"
        elif n["eta"] > minutes:
            reason = "late"
        elif n["price"] > budget:
            reason = "over_budget"
        elif not any(l["left"] and eligible(l, n) for l in lots):
            reason = "incompatible"
        if reason:
            reasons.append([n["name"], reason])
        else:
            valid.append(n)
    if len(valid) > 10:
        raise ValueError("Limit this dispatch area to ten active partners")
    best, result = (0, 0, 0, 0, 0), []
    for count in range(1, len(valid) + 1):
        for group in combinations(valid, count):
            price = sum(n["price"] for n in group)
            if price > budget:
                continue
            split = assign(lots, group)
            if not all(split.values()):
                continue
            totals = [sum(sum(split[n["id"]].values()) for n in group
                          if n["tier"] == t) for t in (1, 2, 3)]
            score = (*totals, -price, -max(n["eta"] for n in group))
            if score > best:
                best = score
                result = [(n, split[n["id"]]) for n in group]
    return result, reasons
