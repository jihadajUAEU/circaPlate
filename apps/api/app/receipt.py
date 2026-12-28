"""Reconcile the original split scenario without counting unreceived lots."""
from io import BytesIO
from reportlab.pdfgen.canvas import Canvas
from app.agents.workflow import metrics, check


def summary(w, b):
    cases = [b]
    if w["demo"] and w.get("scenario") == b["id"]:
        for ref in b.get("separated", []):
            child = w["batches"].get(ref)
            check(child and child.get("parent") == b["id"], "Missing linked rescue")
            cases.append(child)
    rows = [metrics(case) for case in cases]
    result = {key:sum(m[key] for m in rows) for key in ("total","donated","sold","recycled","feed","received")}
    result.update(meals=result["donated"]//400, original=b["id"], links=[c["id"] for c in cases],
                  farm_only=w.get("tour_type")=="farm_start", approved=rows[0]["total"], delivered=rows[0]["received"],
                  pending=result["total"]-result["received"],
                  confirmed=round(100*result["received"]/result["total"],1),
                  receipts=[dict(ref=c["id"], name=l["name"], tier=l["tier"], grams=l["received"])
                            for c in cases if c["status"]!="recalled" for l in c["legs"] if l["status"]=="received"])
    return result


def render(s):
    stream = BytesIO()
    pdf = Canvas(stream, pagesize=(595,842))
    pdf.setTitle("SaveEveryBite | Simulation | "+s["original"])
    def label(x,y,msg,size=11,color="#142748",bold=False):
        pdf.setFillColor(color)
        pdf.setFont("Helvetica-Bold" if bold else "Helvetica",size)
        pdf.drawString(x,y,str(msg))
    def box(x,y,width,height,color):
        pdf.setFillColor(color)
        pdf.roundRect(x,y,width,height,10,fill=1,stroke=0)
    def kg(g):
        return f"{g/1000:g} kg"
    box(28,693,539,120,"#102447")
    label(48,784,"SaveEveryBite    /    SIMULATED RESCUE",11,"#ffbd52",True)
    label(48,742,"Rescue impact report",27,"#ffffff",True)
    label(48,714,"Original and linked records    "+"   /   ".join(s["links"]),10,"#d7e4fa")
    for i,(name,value) in enumerate([("Original surplus",kg(s["total"])),("Confirmed receipts",kg(s["received"])),("Meal equivalents",s["meals"])]):
        x=28+i*182
        box(x,598,174,78,"#eef4ff")
        label(x+14,652,name,10)
        label(x+14,615,value,23,"#1655ca",True)
    label(38,565,"Reconciliation",16,bold=True)
    rows=[("Tier 1   /   Donated",kg(s["donated"])),("Tier 2   /   Commercial redistribution",kg(s["sold"])),
          ("Animal feed   /   Reviewed separately",kg(s["feed"])),("Compost   /   Organic recovery",kg(s["recycled"])),("Awaiting confirmation",kg(s["pending"])),
          ("Confirmed diversion of original surplus",f"{s['confirmed']:.1f}%"),
          ("Produce delivered" if s["farm_only"] else "Approved food delivered",f"{kg(s['delivered'])} of {kg(s['approved'])}  ({100*s['delivered']/s['approved']:.1f}%)")]
    for i,(name,value) in enumerate(rows):
        y=531-i*27
        label(38,y,name)
        label(398,y,value,11,"#1655ca",True)
        pdf.setStrokeColor("#dce3ea")
        pdf.line(38,y-10,555,y-10)
    label(38,328,"Receipt trail",16,bold=True)
    for i,r in enumerate(s["receipts"]):
        y=300-i*26
        label(38,y,r["ref"],10)
        label(178,y,r["name"][:35],10)
        label(460,y,kg(r["grams"]),10,bold=True)
    box(28,44,539,114,"#eef4ff")
    label(42,133,"How to read this report",11,bold=True)
    label(42,111,"One meal equivalent = 400 g of donated food. Sales, feed and compost add no meals.",10)
    label(42,91,"Only receipts count. Feed requires simulated farm and lot reviews. No real feed authorization.",10)
    label(42,71,"Simulated handoffs only. No certified emissions, waste reduction or real-world deliveries.",10)
    label(38,26,"saveeverybite.com \u00b7 Every bite counts",9,"#71717a")
    label(520,26,"Page 1",9,"#71717a")
    pdf.save()
    return stream.getvalue()
