"""Read-only bilingual retrieval. No embeddings service or database writes."""
import json
from .build import SOURCE, INDEX, vector

DATA = json.loads(SOURCE.read_text(encoding="utf8"))
SEARCH = json.loads(INDEX.read_text(encoding="utf8"))
AREAS = {"dubai": "Dubai", "دبي": "Dubai", "abu dhabi": "Abu Dhabi",
         "أبوظبي": "Abu Dhabi", "أبو ظبي": "Abu Dhabi"}


def evidence(topics=(), city="", query="", limit=8):
    area = AREAS.get(city.strip().lower())
    scope = {"CircaPlate", "International", "UAE", area}
    words = vector(query[:3000], SEARCH["idf"])
    wanted = set(topics)
    matches = []
    for row in DATA["records"]:
        if row["jurisdiction"] not in scope:
            continue
        exact = wanted.intersection(row["topics"])
        doc = SEARCH["vectors"][row["rule_code"]]
        score = sum(v * doc.get(k, 0) for k, v in words.items())
        if exact or score >= 0.12:
            matches.append((2 * len(exact) + score, row))
    matches.sort(key=lambda pair: -pair[0])
    return [r for _, r in matches[:limit]]


def panel(topics, city):
    rows = evidence(topics, city)
    return dict(version=DATA["version"], checked=DATA["checked"], review=DATA["review"],
                records=[{k: v for k, v in row.items() if k not in ("topics", "keywords")} for row in rows])
