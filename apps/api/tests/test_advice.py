import unittest
from app.adapters.ai_client import _clean_lot, DraftLot
from app.agents.llm_agents import HACCPAdvice, reconcile_advice
from app.agents.workflow import Lot, safety_issues


class AdviceTests(unittest.TestCase):
    def test_placeholders_and_custom_ingredients(self):
        draft = DraftLot(name="Rice", allergens=["None explicitly visible", "UNKNOWN", "Milk",
                         "milk.", "soya", "No allergens detected", "Halal", "buckwheat"])
        lot = _clean_lot(draft)
        self.assertEqual(lot.allergens, ["milk", "soy"])
        self.assertTrue(lot.halal_likely)
        self.assertIn("buckwheat", " ".join(lot.safety_flags))
        empty = _clean_lot(DraftLot(name="Soup", allergens=["None explicitly visible"]))
        self.assertEqual(empty.allergens, [])
        self.assertIn("Verify allergens", empty.safety_flags[0])

    def test_weight_range_is_separate_from_measured(self):
        lot = DraftLot(name="Rice", weight_kg=12, estimated_weight_kg=5,
                       estimate_low_kg=4, estimate_high_kg=6, estimate_basis="Marked pan")
        photo = _clean_lot(lot, photo=True, note="6 litre pan")
        self.assertIsNone(photo.weight_kg)
        self.assertIsNone(photo.estimated_weight_kg)
        self.assertEqual((photo.estimate_low_kg, photo.estimate_high_kg), (4, 6))
        voice = _clean_lot(lot)
        self.assertEqual(voice.weight_kg, 12)
        self.assertIsNone(voice.estimate_low_kg)
        for changes in [dict(estimate_low_kg=7), dict(estimate_low_kg=-1), dict(estimate_basis="")]:
            uncertain = _clean_lot(lot.model_copy(update=changes), photo=True, note="6 litre pan")
            self.assertIsNone(uncertain.estimate_low_kg)
            self.assertIsNone(uncertain.estimate_high_kg)

    def test_unreferenced_photo_cannot_supply_dimensions_or_tags(self):
        lot = DraftLot(name="Rice", weight_kg=8, estimate_low_kg=3, estimate_high_kg=4,
                       estimate_basis="Assumed full pan", allergens=["milk"])
        photo = _clean_lot(lot, photo=True)
        self.assertIsNone(photo.estimate_low_kg)
        self.assertIsNone(photo.weight_kg)
        self.assertEqual([], photo.allergens)
        self.assertIn("milk", " ".join(photo.safety_flags))
        self.assertIsNone(_clean_lot(lot, photo=True, note="Covered pan").estimate_high_kg)
        self.assertEqual(_clean_lot(lot, photo=True, note="8 kg of rice").weight_kg, 8)

    def test_missing_evidence_does_not_imply_rejection(self):
        lot = Lot(name="Dairy", category="dairy", grams=1000).model_dump()
        before = safety_issues(lot)
        bad = HACCPAdvice(summary="Unfixable", answer="Discard immediately",
                          lot_guidance=[dict(lot_name="Dairy", recommended_action="reject",
                                             rationale="Spoiled")])
        result = reconcile_advice([lot], bad, [])
        self.assertEqual(result["lot_guidance"][0]["recommended_action"], "correct")
        self.assertNotIn("Discard", str(result))
        self.assertNotIn("Unfixable", str(result))
        self.assertEqual(before, safety_issues(lot))
        self.assertTrue(before)

    def test_recorded_blocks_take_precedence_even_with_duplicate_names(self):
        lot = Lot(name="Rice", grams=1000).model_dump()
        lots = [lot, dict(lot, expired=True), dict(lot, temp=33)]
        wrong = HACCPAdvice(summary="All eligible", lot_guidance=[
            dict(lot_name="Rice", recommended_action="release", rationale="OK")])
        result = reconcile_advice(lots, wrong, [])
        self.assertEqual([g["recommended_action"] for g in result["lot_guidance"]],
                         ["correct", "reject", "reject"])
        self.assertNotIn("All eligible", str(result))
