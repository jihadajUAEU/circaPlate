"""Fictional hotel kitchens and staff dining sites for disposable demo workspaces."""

# Paired hotels in nearby districts quote for one another's kitchens.
HOTELS = [
    ("Pearl Lantern Hotel", "Deira", 25.2638, 55.3226, 26, 18, 14),
    ("Creek Loom Suites", "Al Rigga", 25.2630, 55.3285, 18, 20, 16),
    ("Saffron Quay Hotel", "Al Seef", 25.2621, 55.3030, 32, 24, 18),
    ("Courtyard of Palms Inn", "Bur Dubai", 25.2540, 55.2964, 21, 22, 15),
    ("Cobalt Wharf Hotel", "Dubai Marina", 25.0821, 55.1408, 48, 32, 24),
    ("Marina Loom Suites", "JBR", 25.0795, 55.1355, 30, 28, 21),
    ("Dune Gallery Hotel", "Al Barsha", 25.1082, 55.1934, 29, 23, 19),
    ("Copper Arch Residence", "Barsha Heights", 25.0981, 55.1756, 16, 22, 20),
    ("Canal Finch Hotel", "Business Bay", 25.1840, 55.2650, 55, 35, 26),
    ("Amber Spire Suites", "Downtown Dubai", 25.1945, 55.2805, 42, 30, 22),
    ("Desert Fig Hotel", "Trade Centre", 25.2232, 55.2843, 36, 26, 18),
    ("Glass Palm Residence", "DIFC", 25.2122, 55.2800, 22, 24, 17),
    ("Lagoon Thread Resort", "Palm Jumeirah", 25.1125, 55.1393, 64, 44, 35),
    ("Coral Vale Hotel", "Dubai Harbour", 25.0940, 55.1460, 39, 38, 32),
    ("Date Grove Suites", "Al Garhoud", 25.2423, 55.3490, 28, 25, 18),
    ("Creek Sunbird Hotel", "Festival City", 25.2212, 55.3528, 51, 31, 23),
    ("Sandglass Court Hotel", "JLT", 25.0692, 55.1434, 24, 24, 17),
    ("Acacia Steps Inn", "The Greens", 25.0902, 55.1740, 14, 25, 22),
    ("Sky Lantern Suites", "Al Jaddaf", 25.2226, 55.3324, 33, 27, 19),
    ("Wadi Lace Hotel", "Oud Metha", 25.2382, 55.3131, 25, 24, 21),
    ("Indigo Kite Hotel", "Jumeirah", 25.2083, 55.2510, 27, 26, 18),
    ("Palm Weave Inn", "Al Wasl", 25.1994, 55.2519, 19, 21, 16),
    ("Sunset Reed Suites", "Al Sufouh", 25.1129, 55.1721, 30, 24, 19),
    ("Seabird Terrace Resort", "Umm Suqeim", 25.1420, 55.1947, 46, 33, 25),
]


def add_directory(w, now):
    if not w["demo"] or w.get("hotel_directory"):
        return
    for i, (hotel, area, lat, lng, kg, quote, eta) in enumerate(HOTELS):
        kid, pid = f"hotel-kitchen-{i+1:02}", f"hotel-dining-{i+1:02}"
        address = f"{area}, Dubai"
        w["kitchens"].setdefault(kid, dict(id=kid, name=hotel+" kitchen", address=address,
            lat=lat, lng=lng, budget=quote*300, minutes=60, halal_default=True, resale_default=True))
        w["partners"].setdefault(pid, dict(id=pid, kind="hotel", name=hotel+" · Staff dining",
            address=address, origin=HOTELS[i ^ 1][0]+" kitchen", tier=2, lat=lat, lng=lng,
            state="available", free=kg*1000, price=quote*100, eta=eta, until=now+3600,
            excludes=["nuts"] if i%5==0 else [], vegetarian=i%7==1, halal=True, phone=""))
    w["hotel_directory"] = 1
