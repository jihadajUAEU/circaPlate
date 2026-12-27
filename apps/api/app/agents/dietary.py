"""Local, conservative ingredient assessment. Never writes kitchen attestations."""

import re
import unicodedata
from functools import lru_cache

VERSION = "produce-1"
PRODUCE = frozenset(
    """
watermelon watermelons melon melons cantaloupe honeydew apples apple orange oranges
mandarin mandarins banana bananas grape grapes pineapple pineapples pear pears plum plums
kiwi mango mangoes peach peaches lemon lemons lime limes avocado avocados papaya
strawberry strawberries blueberry blueberries cherries raspberry raspberries pomegranate
dates figs guava grapefruit apricots carrot carrots tomato tomatoes cucumber cucumbers
potatoes potato onion onions lettuce spinach broccoli cauliflower cabbage zucchini
pumpkin peppers radish radishes eggplant eggplants beetroot celery beans peas corn
بطيخ شمام تفاح برتقال موز عنب أناناس كمثرى إجاص خوخ كيوي مانجو مانجا ليمون أفوكادو
فراولة توت رمان تمر تين جوافة مشمش جزر طماطم بندورة خيار بطاطس بطاطا بصل خس سبانخ
بروكلي قرنبيط ملفوف كوسا يقطين فلفل فجل باذنجان شمندر كرفس فاصوليا بازلاء ذرة
""".split()
)
WHOLE = set("whole fresh raw intact plain طازج طازجة كامل كاملة نيء نيئة".split())
CUT = set(
    "cut sliced chopped diced cubes chunks slices peeled wedges مكعبات شرائح قطع مقطع مقطعة مقشر مقشرة".split()
)
ANIMAL = set(
    "meat beef lamb pork chicken fish shrimp prawns seafood bacon gelatin gelatine لحم دجاج سمك روبيان جيلاتين خنزير".split()
)
FORBIDDEN = set("pork bacon ham wine beer alcohol خنزير كحول نبيذ".split())


@lru_cache(maxsize=512)
def classify(name, category):
    text = unicodedata.normalize("NFKC", name).casefold()
    words = re.sub(r"[ـً-ٰٟ]", "", text).replace("(", " ").replace(")", " ").split()
    words = [x[2:] if x.startswith("ال") else x for x in words]
    tokens = set(words)
    if tokens & FORBIDDEN:
        return "restricted"
    if tokens & ANIMAL or category in ("protein_meat", "seafood"):
        return "animal"
    if category != "produce":
        return "recipe"
    # Require the complete label to describe one known item, never a substring.
    if len(tokens & PRODUCE) != 1 or tokens - PRODUCE - WHOLE - CUT:
        return "recipe"
    return "cut" if tokens & CUT else "whole"


def assess_diet(lot):
    kind = classify(lot.get("name", ""), lot.get("category", ""))
    answer = lot.get("preparation")
    if lot.get("destination") in ("compost", "feed") or lot.get("decision") in (
        "feed",
        "recycle",
    ):
        kind = "other"
    plain = kind == "whole" or (kind == "cut" and answer == "plain")
    if (
        lot.get("allergens")
        or lot.get("allergen_status") in ("unknown", "listed")
        or answer in ("added", "unsure")
    ):
        plain = False
    return dict(kind=kind, compatible=plain, vegetarian=plain, version=VERSION)


def policy(node):
    return node.get("diet_policy") or ("verified" if node.get("halal") else "standard")


def dietary_block(lot, node):
    assessment = lot.get("dietary") or assess_diet(lot)
    rule = policy(node)
    if rule != "standard":
        if assessment["kind"] == "restricted":
            return "restricted"
        if not lot.get("halal") and not (
            rule == "compatible" and assessment["compatible"] and lot.get("checked")
        ):
            return (
                "preparation"
                if rule == "compatible"
                and assessment["kind"] == "cut"
                and not lot.get("preparation")
                else "halal"
            )
    if node.get("vegetarian") and (
        assessment["kind"] in ("animal", "restricted")
        or not (
            lot.get("vegetarian") or (assessment["vegetarian"] and lot.get("checked"))
        )
    ):
        return "vegetarian"
    return None
