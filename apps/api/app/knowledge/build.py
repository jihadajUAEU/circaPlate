"""Rebuild offline after checking the source edition, translations and scope."""
from collections import Counter
import hashlib
import json
from math import log, sqrt
from pathlib import Path
import re
import sys
import unicodedata
from urllib.parse import urlparse

ROOT = Path(__file__).parent
SOURCE = ROOT / "sources.json"
INDEX = ROOT / "index.json"


def tokens(text):
    text = unicodedata.normalize("NFKC", text.lower())
    text = re.sub(r"[\u064b-\u065fـ]", "", text)
    return [s for s in re.findall(r"[^\W_]+", text, re.UNICODE)
            if len(s) > 1 and s not in {"and", "the", "for", "من", "في", "على"}]


def vector(text, idf):
    counts = Counter(tokens(text))
    weights = {k: (1 + log(v)) * idf[k] for k, v in counts.items() if k in idf}
    norm = sqrt(sum(v*v for v in weights.values())) or 1
    return {k: round(weights[k]/norm, 7) for k in sorted(weights)}


def compile_index():
    data = json.loads(SOURCE.read_text(encoding="utf8"))
    docs = {}
    for r in data["records"]:
        code = r["rule_code"]
        if code in docs or not all(r.get(k) for k in (
                "title", "content", "ar", "arabic", "edition", "topics", "jurisdiction")):
            raise ValueError(code)
        if r["jurisdiction"] != "CircaPlate":
            url = urlparse(r["url"])
            if url.scheme != "https" or url.hostname not in {
                    "www.dm.gov.ae", "dmpmedia.dm.gov.ae", "www.adafsa.gov.ae",
                    "uaelegislation.gov.ae", "www.uaelegislation.gov.ae", "codex.fao.org"}:
                raise ValueError(code)
        docs[code] = " ".join(r[k] for k in ("title", "ar", "content", "arabic", "keywords"))
    freq = Counter(t for doc in docs.values() for t in sorted(set(tokens(doc))))
    idf = {k: round(1 + log((len(docs)+1)/(v+1)), 7) for k, v in freq.items()}
    digest = hashlib.sha256(json.dumps(data, sort_keys=True).encode()).hexdigest()
    return dict(digest=digest, idf=idf, vectors={k: vector(v, idf) for k, v in docs.items()})


if __name__ == "__main__":
    result = compile_index()
    if "--check" in sys.argv:
        if result != json.loads(INDEX.read_text(encoding="utf8")):
            sys.exit("Stale evidence index")
    else:
        INDEX.write_text(json.dumps(result, ensure_ascii=False, sort_keys=True, indent=2) + "\n",
                         encoding="utf8", newline="\n")
