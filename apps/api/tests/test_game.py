from unittest import TestCase
from fastapi.testclient import TestClient
from app.agents.rescue_game import Challenge, evaluate
from app.main import app


def run(reply, budget=40, cancelled=True, override=False):
    return evaluate(Challenge(reply=reply, budget=budget, cancelled=cancelled, override=override))


class GameTest(TestCase):
    def test_preserves_reservations(self):
        for qty in range(1, 23):
            r = run(f"We can only take {qty} kg")
            self.assertEqual(r["status"], "ready")
            a = r["allocation"]
            self.assertEqual(a["A"], qty)
            self.assertIn(a["C"], range(8, 21))
            self.assertIn(a["B"], range(17))
            self.assertEqual(sum(a.values()), 30)
            self.assertEqual(r["vehicle"]["price"], 36)
        self.assertEqual(run("نستطيع استلام ٧ كغ فقط")["allocation"], {"A":7, "B":15, "C":8})
        self.assertEqual(run("We can take 10 kg")["allocation"]["C"], 20)
        self.assertEqual(run("نقبل الكمية كاملة")["accepted"], 22)

    def test_guardrails(self):
        for s in ("Maybe later. What time?", "لا أدري", "no", "We can take 23 kg", "we can take -4 kg",
                  "We can take 0 kg", "We can take 5 or 6 kg", "We can take 7 kg before 11:15",
                  "Not 8 kg", "Take 7.5 kg", "Send some rice", "   "):
            r = run(s)
            self.assertEqual(r["status"], "clarify", s)
            self.assertNotIn("allocation", r)
        for s in ("الثلاجة ممتلئة، لا يمكننا الاستلام الآن", "No space in our fridge"):
            r = run(s, override=True)
            self.assertEqual(r["allocation"], {"A":0,"B":16,"C":14})
            self.assertTrue(r["dairyHeld"])
            self.assertIn("refused", r["events"][0]["result"])

    def test_budget_and_transport(self):
        r = run("We can take 7 kg", 30)
        self.assertEqual(r["status"], "blocked")
        self.assertIsNone(r["vehicle"])
        self.assertEqual(run("We can take 7 kg", 32, False)["vehicle"]["name"], "Original driver")
        self.assertEqual(run("We can take 7 kg", 36)["vehicle"]["name"], "Backup van")

    def test_game_api(self):
        c = TestClient(app)
        args = dict(reply="We can take 7 kg", budget=40, cancelled=True)
        a = c.post("/api/game/plan", json=args)
        self.assertEqual(a.status_code, 200)
        self.assertNotIn(args["reply"], a.text)
        self.assertEqual(a.headers["Cache-Control"], "no-store")
        self.assertNotEqual(a.json()["run"], c.post("/api/game/plan", json=args).json()["run"])
        for invalid in [dict(reply="x"*201), dict(budget=151), dict(cancelled="yes"), dict(batch="real")]:
            self.assertEqual(c.post("/api/game/plan", json=args | invalid).status_code, 422)
