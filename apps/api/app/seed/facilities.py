"""Illustrative UAE facilities. No real contacts or regulatory approvals."""
from app.seed.hotels import HOTELS

SITES = [
    ("Sidr Grove Farm", "Dune Loop Organics", "Al Khawaneej", "Dubai", 25.229, 55.517, "Goats", 95, 320),
    ("Palm Ridge Farm", "Sandstone Compost Works", "Al Ain", "Abu Dhabi", 24.185, 55.715, "Cattle", 180, 650),
    ("Wadi Honey Farm", "Hatta Soil Works", "Hatta", "Dubai", 24.796, 56.124, "Sheep", 80, 290),
    ("Falaj Courtyard Farm", "Oasis Humus Centre", "Al Dhaid", "Sharjah", 25.288, 55.881, "Goats", 120, 480),
    ("Ghaf Shade Farm", "Green Basin Compost", "Al Zubair", "Sharjah", 25.434, 55.675, "Cattle", 210, 730),
    ("Bay Leaf Farm", "Creekside Soil Works", "Al Manama", "Ajman", 25.328, 56.022, "Poultry", 60, 280),
    ("Rimal Pastures", "Dune Garden Organics", "Falaj Al Mualla", "Umm Al Quwain", 25.352, 55.865, "Sheep", 135, 420),
    ("Copper Hill Farm", "Foothill Compost Works", "Digdaga", "Ras Al Khaimah", 25.620, 55.972, "Cattle", 160, 540),
    ("Citrus Valley Farm", "Mountain Soil Centre", "Masafi", "Fujairah", 25.307, 56.165, "Goats", 75, 310),
    ("Sunrise Orchard Farm", "Desert Bloom Compost", "Al Wathba", "Abu Dhabi", 24.244, 54.712, "Sheep", 105, 500),
]


def add_facilities(w, now):
    if not w.get("demo"):
        return
    origins = ["Creekside banquet kitchen", "Marina Grand Kitchen"] + [r[0]+" kitchen" for r in HOTELS[:8]]
    for i, (farm, plant, area, emirate, lat, lng, herd, feed, compost) in enumerate(SITES):
        for kind, name, kg in [("farm", farm, feed), ("compost", plant, compost)]:
            pid = f"sim-{kind}-{i+1:02}"
            if pid not in w["partners"]:
                is_farm = kind == "farm"
                reference = pid.upper()
                w["partners"][pid] = dict(
                    id=pid, name=name, kind=kind, tier=3, origin=origins[i],
                    address=f"{area}, {emirate}", emirate=emirate, contact="Demo coordinator",
                    lat=lat if is_farm else round(lat+.009, 4), lng=lng, phone="",
                    registration=reference, species=herd if is_farm else "",
                    materials=["produce"] if is_farm else ["produce", "bakery"],
                    free=kg*1000, capacity=kg*1000, state="available", until=now+86400,
                    price=(26+i*3)*100, eta=30+i*6, excludes=[], vegetarian=False, halal=False,
                    simulation=True, review_status="approved",
                    approval=dict(id=pid, at=now, actor="Simulation", reference=reference))
            n = w["partners"][pid]
            if n.get("simulation") and not n.get("manual_capacity") and n.get("approval") and n["state"] == "available" and n["until"] <= now:
                n["until"] = now+86400
