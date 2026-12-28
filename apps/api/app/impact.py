"""Receipt-based impact. Optional user assumptions never change ledger data."""
from collections import defaultdict
from datetime import datetime
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError
from io import BytesIO
from reportlab.pdfgen.canvas import Canvas
from app.agents.workflow import metrics, without_receipt, CLOSED


def summarize(w, period, carbon, value):
    try:
        zone = ZoneInfo(w["settings"].get("timezone","UTC"))
    except (ValueError, ZoneInfoNotFoundError):
        zone = ZoneInfo("UTC")
    groups = defaultdict(lambda: dict(offered=0, received=0, pending=0, closed=0))
    kitchens, recipients, outcomes = defaultdict(int), defaultdict(int), defaultdict(int)
    total = dict(offered=0, received=0, closed=0, settled=0, pending=0, unverified=0,
                 donated=0, sold=0, recycled=0, feed=0, transport=0)
    for b in w["batches"].values():
        date = datetime.fromtimestamp(b["created"], zone)
        bucket = date.strftime({"day":"%Y-%m-%d","week":"%G-W%V","month":"%Y-%m"}[period])
        m = metrics(b)
        completed = b["status"] == "completed"
        pending = 0 if b["status"] in CLOSED else m["total"] - m["received"]
        for row in (groups[bucket], total):
            row["offered"] += m["total"]
            row["received"] += m["received"]
            row["pending"] += pending
            row["closed"] += m["total"] if completed else 0
        if completed:
            total["settled"] += m["received"]
            total["transport"] += m["cost"]
        total["unverified"] += m["total"] - m["received"] - pending
        for reason, grams in without_receipt(b).items():
            outcomes[reason] += grams
        for k in ("donated","sold","recycled","feed"):
            total[k] += m[k]
        kitchens[b["site"]] += m["received"]
        for leg in b["legs"]:
            if leg["status"] in ("received","discrepancy") and b["status"] != "recalled":
                recipients[leg["name"]] += leg["received"]
    total["diversion"] = round(100*total["settled"]/total["closed"],1) if total["closed"] else None
    total["food"] = total["donated"] + total["sold"]
    return dict(timezone=zone.key, total=total, periods=dict(sorted(groups.items(), reverse=True)), kitchens=kitchens,
                recipients=recipients, reasons=outcomes, currency=w["settings"]["currency"],
                carbon=carbon*total["food"]/1000 if carbon is not None else None,
                value=value*total["sold"]/1000 if value is not None else None)


def pdf_report(data, demo, period, carbon, value):
    stream = BytesIO()
    pdf = Canvas(stream)
    m = data["total"]
    lines = ["Confirmed receipts by submission "+period+" ("+data["timezone"]+") · all dates",
             "Offered: %.3f kg    Received: %.3f kg    Pending: %.3f kg" %
             tuple(m[k]/1000 for k in ("offered","received","pending")),
             "Unconfirmed on closed cases: %.3f kg" % (m["unverified"]/1000),
             "Donations: %.3f kg    Sales: %.3f kg    Recovery: %.3f kg" %
             tuple(m[k]/1000 for k in ("donated","sold","recycled")),
             f"Animal feed receipts: {m['feed']/1000:.3f} kg",
             f"Meal equivalents: {m['donated']//400} (400 g per confirmed donation portion)",
             "Completed diversion: %.3f of %.3f kg" % (m["settled"]/1000,m["closed"]/1000),
             "Completed transport quotes: %.2f %s" % (m["transport"]/100,data["currency"])]
    if carbon is not None:
        lines.append(f"Scenario: {carbon:g} kg CO2e/kg donated or sold = {data['carbon']:.2f} kg CO2e")
    if value is not None:
        lines.append(f"Scenario: {value:g} per kg sold = {data['value']:.2f} {data['currency']}")
    lines.extend(["Factors supplied by user. Estimates are not certified emissions or revenue.",
                  "Period                                 Offered / Received (kg)"])
    lines.extend(f"{label}                                  {r['offered']/1000:g} / {r['received']/1000:g}"
                 for label,r in data["periods"].items())
    for kind in ("kitchens","recipients"):
        lines.append("Received by "+kind)
        lines.extend(f"{name[:64]}    {g/1000:g} kg" for name,g in data[kind].items())
    def footer(page):
        pdf.setFillColorRGB(.45,.45,.48)
        pdf.setFont("Helvetica",9)
        pdf.drawString(40,40,"saveeverybite.com \u00b7 Every bite counts")
        pdf.drawRightString(555,40,f"Page {page}")
    for i,line in enumerate(lines):
        if i % 30 == 0:
            if i:
                footer(i//30)
                pdf.showPage()
            pdf.setFillColorRGB(.08,.23,.55)
            pdf.setFont("Helvetica-Bold",19)
            pdf.drawString(40,780,"SaveEveryBite  /  Impact"+("  /  SIMULATION" if demo else ""))
            pdf.setFont("Helvetica",11)
        pdf.drawString(40,735-22*(i%30),line)
    footer((len(lines)-1)//30+1 if lines else 1)
    pdf.save()
    return stream.getvalue()
