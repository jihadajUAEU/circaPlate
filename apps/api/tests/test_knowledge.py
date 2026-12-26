import unittest
from unittest.mock import patch

from fastapi.testclient import TestClient
from app.main import app
from app.knowledge import DATA, SEARCH, evidence
from app.knowledge.build import compile_index
from app.agents.llm_agents import retrieve_haccp_rules, HACCPAdvice, reconcile_advice
from app.agents.workflow import Lot


class KnowledgeTests(unittest.IsolatedAsyncioTestCase):
    def test_snapshot(self):
        self.assertEqual(compile_index(), SEARCH)
        self.assertEqual(DATA["review"], "reference-only")
        self.assertEqual(len(DATA["records"]), len(SEARCH["vectors"]))

    def test_scoping(self):
        dubai = evidence(["packaging","allergens","missing_hours","hot","temperature"], "دبي")
        self.assertTrue({"DM-3.5.2","DM-3.4.3","DM-3.3","DM-3.2.10","DM-3.6.2"}
                        <= {r["rule_code"] for r in dubai})
        for city in ["", "Abu Dhabi", "Sharjah"]:
            rows = evidence(["verification", "missing_hours", "packaging"], city)
            self.assertNotIn("Dubai", [r["jurisdiction"] for r in rows])
            self.assertEqual(any(r["rule_code"] == "AD-EFST" for r in rows), city=="Abu Dhabi")
        self.assertEqual(evidence(query="unrelatedxyz"), [])

    async def test_local_retrieval(self):
        with patch("app.agents.llm_agents._get_azure_client", side_effect=AssertionError):
            for query, code in [("packaging", "DM-3.5.2"), ("التغليف","DM-3.5.2"),
                                ("مسببات الحساسية","DM-3.4.3"), ("holding time","DM-3.3"),
                                ("أعلاف","FEED-SCOPE"), ("compost","WASTE-SCOPE")]:
                rows, mode = await retrieve_haccp_rules(query, city="Dubai")
                self.assertEqual(rows[0]["rule_code"],code,query)
                self.assertEqual(mode,"local-tfidf-rag")

    def test_no_release_from_reference(self):
        lot = Lot(name="Sauce", category="dairy", grams=4000).model_dump()
        result = reconcile_advice([lot], HACCPAdvice(summary="Release",
            citations=[dict(rule_code="invented",jurisdiction="Dubai",relevance="x")],
            lot_guidance=[dict(lot_name="Sauce",recommended_action="release",rationale="OK")]),
            evidence(["missing_hours"], "Dubai"))
        self.assertEqual(result["citations"], [])
        self.assertEqual(result["lot_guidance"][0]["recommended_action"], "correct")

    def test_public_projection(self):
        client = TestClient(app)
        res = client.get("/api/safety/evidence?city=Dubai&topics=missing_hours,feed")
        self.assertEqual(res.status_code,200)
        self.assertEqual({r["rule_code"] for r in res.json()["records"]},
                         {"DM-3.3","CP-RECORD","FEED-SCOPE"})
        self.assertNotIn("keywords", res.text)
        self.assertEqual(client.get("/api/safety/evidence?topics=unknown").json()["records"],[])
