"""Facility applications share the partner directory and its transaction lock."""
import base64
from typing import Literal
from io import BytesIO
from PIL import Image
from app.agents.workflow import Partner, check, uid


class Facility(Partner):
    kind: Literal["farm","compost"]
    emirate: str
    contact: str
    registration: str
    materials: list[str]


def document(raw):
    # Keep only a small re-encoded JPEG. Never serve arbitrary uploaded files.
    check(isinstance(raw, str) and len(raw) <= 350000, "Choose a smaller document image")
    try:
        with Image.open(BytesIO(base64.b64decode(raw, validate=True)), formats=["JPEG"]) as img:
            check(img.width*img.height <= 1600000, "Document image too large")
            img.thumbnail((1100, 1100))
            buf = BytesIO()
            img.convert("RGB").save(buf, format="JPEG", quality=80)
            check(buf.tell() <= 240000, "Choose a smaller document image")
            return base64.b64encode(buf.getvalue()).decode("ascii")
    except (OSError, Image.DecompressionBombError) as exc:
        raise ValueError("Unreadable document image") from exc


def register(w, data, now, actor):
    site = Facility.model_validate(data.get("partner", {})).model_dump()
    kind = site["kind"]
    check(kind in ("farm", "compost") and site["tier"] == 3, "Select a recovery facility")
    check(site["emirate"] in ("Dubai","Abu Dhabi","Sharjah","Ajman","Umm Al Quwain","Ras Al Khaimah","Fujairah"),
          "Select an emirate")
    check(site["origin"] in {k["name"] for k in w["kitchens"].values()}, "Select a saved kitchen")
    check(site["free"] > 0 and site["address"] and site["phone"] and 0 < len(site["contact"]) <= 90
          and 2 <= len(site["registration"]) <= 80, "Complete the facility details")
    check(site["materials"] and set(site["materials"]) <= {"produce", "bakery", "prepared_meals", "dairy", "beverages"},
          "Choose accepted materials")
    if kind == "farm":
        check(site["species"] and site["materials"] == ["produce"], "Specify species and produce only")
    pid = data.get("id") or uid()
    old = w["partners"].get(pid)
    check(not data.get("id") or old and old.get("kind") == kind, "Unknown facility")
    check(old or len(w["partners"]) < 100, "Directory full")
    others = [n for k, n in w["partners"].items() if k != pid]
    check(not any(n.get("phone") == site["phone"] or
                  n.get("registration","").casefold() == site["registration"].casefold() for n in others),
          "Phone or registration already in use")
    check(not any(l["partner"] == pid and l["status"] not in ("cancelled","received")
                  for b in w["batches"].values() for l in b["legs"]), "Resolve active reservations first")
    if kind == "compost":
        check(sum(n.get("kind") != "farm" and
                  (w["demo"] and n.get("kind") not in ("hotel","compost") or
                   n.get("origin","").casefold() == site["origin"].casefold()) for n in others) < 10,
              "Limit each kitchen to ten delivery partners")
    if data.get("document"):
        attachment = document(data["document"])
        docs = w.setdefault("facility_docs", {})
        check(sum(len(v) for k,v in docs.items() if k!=pid)+len(attachment) <= 4000000,
              "Document storage full")
        docs[pid] = attachment
    site.update(id=pid, state="unconfirmed", review_status="pending", capacity=site["free"],
                until=now, applied=now, applicant=actor, has_document=pid in w.get("facility_docs",{}))
    w["partners"][pid] = site
    return pid


def review(w, data, actor, now):
    site = w["partners"].get(str(data.get("id")))
    check(site and site.get("kind") in ("farm","compost") and not site.get("approval")
          and site.get("review_status","pending") == "pending", "Select a pending facility")
    decision = data.get("decision","approved")
    check(decision in ("approved", "changes", "rejected"), "Choose a review decision")
    note = data.get("reference")
    check(isinstance(note,str) and 4<=len(note.strip())<=100, "Enter a review reference or reason")
    site.update(review_status=decision, review_note=note.strip(), reviewer=actor, reviewed=now)
    if decision == "approved":
        site.update(approval=dict(id=uid(), actor=actor, at=now, reference=note.strip()),
                    state="available" if site["free"] else "full", until=now+86400)
    else:
        site["state"]="unconfirmed"
