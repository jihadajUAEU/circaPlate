import copy
import itertools
import json
import os
import tempfile
import unittest
import uuid
from concurrent.futures import ThreadPoolExecutor
from unittest.mock import patch
from fastapi.testclient import TestClient

from app.agents.planner import plan
from app.agents.workflow import fresh, Offer, new_batch, expire, command, releaseable
from app.main import app, ledger, get_settings

LOT = dict(name="Rice", grams=38000, temp=66, hours=1, packaging="sealed", checked=True,
           expired=False, halal=True, vegetarian=True)
OFFER = dict(site="Kitchen", lat=25.2, lng=55.2, minutes=40, budget=6500, lots=[LOT])


class TestOperations(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        env = patch.dict(os.environ, RATE_LIMIT_DISABLED="1", DATABASE_URL="sqlite://", AZURE_OPENAI_API_KEY="",
                         REDIS_URL="", WHATSAPP_PROVIDER="simulator", OPERATIONS_KEYS=json.dumps({
                             "manager":dict(name="Sam", role="admin", org="test"),
                             "chef":dict(name="Pat", role="chef", org="test"),
                             "gateway":dict(name="Bot", role="gateway", org="test")}))
        env.start()
        self.addCleanup(env.stop)
        get_settings.cache_clear()
        self.addCleanup(get_settings.cache_clear)
        ledger.path = self.temp.name+"/db"
        self.c = self.enterContext(TestClient(app, headers={"X-Demo":"b"*32}))

    def state(self):
        return self.c.get("/api/workspace").json()

    def send(self, action, code=200, **fields):
        data = dict(request=str(uuid.uuid4()), version=self.state()["version"], action=action)
        data.update(fields)
        r = self.c.post("/api/actions", json=data)
        self.assertEqual(r.status_code, code, r.text)
        return r.json()

    def submit(self, **fields):
        self.bid = self.send("submit", offer={**OFFER, **fields})["id"]

    def release(self):
        self.send("review", batch=self.bid, decisions=["release"], note="H-101")
        return self.state()["batches"][0]

    @patch.dict(os.environ, SHARED_PROTOTYPE="1")
    def test_shared_prototype(self):
        self.assertEqual(self.state()["role"],"control")
        self.send("submit",code=403,offer=OFFER)
        self.c.headers["X-Demo-Role"]="chef"
        self.send("submit", offer=dict(OFFER,site=self.state()["kitchens"][0]["name"]))
        self.c.headers["X-Demo"] = "a"*32
        self.assertEqual(len(self.state()["batches"]), 1)
        self.send("walkthrough", code=403, step="practice")
        self.c.headers["X-Demo-Role"] = "demo"
        self.assertFalse(self.state()["batches"])
        self.c.headers["X-Demo-Role"] = "admin"
        self.assertEqual(self.c.get("/api/workspace").status_code, 403)

    @patch.dict(os.environ, SHARED_PROTOTYPE="1")
    def test_prototype_boundaries(self):
        roles = {
            "control": "pause kitchen partner facility",
            "chef": "submit correct answer_checks",
            "operations": "pause book assign_driver hold_balance replan request_rematch cancel delay driver_cancel",
            "supervisor": "pause resume review reject return request_checks recall resolve close_balance agent_review split_review farm_review",
            "courier": "pause pickup delay driver_cancel",
            "recipient": "pause capacity receive accept decline full",
            "analyst": "",
        }
        for role, names in roles.items():
            self.c.headers["X-Demo-Role"]=role
            self.assertEqual(set(self.state()["permissions"]),set(names.split()))
            for action in set(" ".join(roles.values()).split()+["settings","member","reset","walkthrough"])-set(names.split()):
                reply=self.c.post("/api/actions",json=dict(action=action,request=uuid.uuid4().hex))
                self.assertEqual(reply.status_code,403,(role,action,reply.text))
        self.c.headers["X-Demo-Role"]="invalid"
        self.assertEqual(self.c.get("/api/workspace").status_code,403)

    def test_dietary_knowledge(self):
        from app.agents.dietary import assess_diet, dietary_block
        from app.agents.planner import eligible
        site=dict(tier=1,halal=True,vegetarian=True,diet_policy="compatible",excludes=["milk"])
        fruit=dict(LOT,category="produce",name="Watermelon",decision="release",halal=False,
                   vegetarian=False,allergen_status="none",allergens=[])
        for name in ("Whole watermelon","Apples","Fresh carrots","الجزر الطازج","تفاح","بطيخ"):
            example=dict(fruit,name=name)
            self.assertTrue(eligible(example,site),name)
            self.assertFalse(eligible(example,dict(site,diet_policy="verified")))
            self.assertFalse(eligible(example,dict(site,diet_policy=None)))
            self.assertFalse(eligible(dict(example,checked=False),site))
        for name in ("Watermelon cubes","مكعبات البطيخ","Sliced mango"):
            cut=dict(fruit,name=name)
            self.assertEqual(dietary_block(cut,site),"preparation")
            self.assertTrue(eligible(dict(cut,preparation="plain"),site))
            for answer in ("added","unsure"):
                self.assertFalse(eligible(dict(cut,preparation=answer),site))
        for name in ("Watermelon with jelly","Carrots in butter","تفاح مع عسل","Fruit salad","Chicken biryani"):
            self.assertFalse(assess_diet(dict(fruit,name=name,preparation="plain"))["compatible"])
        self.assertFalse(eligible(dict(fruit,allergens=["milk"],halal=True,vegetarian=True),site))
        self.assertFalse(eligible(dict(fruit,allergen_status="unknown"),site))
        self.assertFalse(eligible(dict(fruit,name="Chicken biryani",halal=True,vegetarian=True),site))
        self.assertFalse(eligible(dict(fruit,name="Pork",halal=True),dict(site,vegetarian=False)))
        self.assertTrue(eligible(dict(fruit,name="Rice"),dict(site,diet_policy="standard",vegetarian=False)))

    @patch.dict(os.environ, SHARED_PROTOTYPE="1")
    def test_dietary_preview_review_and_audit(self):
        self.c.headers["X-Demo-Role"]="control"
        partner=next(n for n in self.state()["partners"] if n["id"]=="shelter-a")
        fields={k:partner[k] for k in ("name","tier","state","free","price","eta","lat","lng","excludes")}
        self.send("partner",id="shelter-a",partner=dict(fields,diet_policy="compatible",vegetarian=True))
        self.c.headers["X-Demo-Role"]="chef"
        item=dict(LOT,name="Watermelon cubes",temp=4,category="produce",grams=4000,
                  destination="donation",halal=False,vegetarian=False,allergen_status="none")
        offer=dict(OFFER,site=self.state()["kitchens"][0]["name"],lots=[item])
        self.assertEqual(self.c.post("/api/matching-preview",json=offer).json()[0]["reason"],"preparation")
        item["preparation"]="plain"
        result=self.c.post("/api/matching-preview",json=offer).json()[0]
        self.assertEqual(result["counts"],{"available":1,"halal":2})
        self.assertTrue(result["dietary"]["vegetarian"])
        self.send("submit",422,offer=dict(offer,lots=[dict(item,dietary={"compatible":True})]))
        bid=self.send("submit",offer=offer)["id"]
        self.c.headers["X-Demo-Role"]="supervisor"
        row=self.state()["batches"][0]
        self.assertEqual(row["status"],"review")
        self.assertFalse(row["lots"][0]["halal"])
        self.assertFalse(row["lots"][0]["vegetarian"])
        self.assertTrue(any(e["action"]=="dietary_assessment" for e in row["events"]))
        self.send("agent_review",batch=bid)
        row=self.state()["batches"][0]
        self.assertEqual([(l["partner"],l["diet_policy"]) for l in row["legs"]],[("shelter-a","compatible")])

    @patch.dict(os.environ, SHARED_PROTOTYPE="1")
    def test_watermelon_recovery(self):
        self.c.headers["X-Demo-Role"]="chef"
        site=self.state()["kitchens"][0]["name"]
        lot=dict(LOT, name="Watermelon cubes", category="produce", temp=4, grams=4000,
                 destination="donation", halal=False, vegetarian=False, allergen_status="none")
        offer=dict(OFFER,site=site,minutes=60,lots=[lot])
        preview=self.c.post("/api/matching-preview",json=offer)
        self.assertEqual(preview.json()[0]["counts"],{"halal":3})
        self.assertFalse(self.state()["batches"])
        bid=self.send("submit",offer=offer)["id"]
        self.c.headers["X-Demo-Role"]="supervisor"
        self.send("agent_review",batch=bid)
        b=self.state()["batches"][0]
        self.assertEqual(b["matching"][0]["reason"],"halal")
        self.assertEqual(set(b["matching"][0]["alternatives"]),{"feed","compost"})
        self.c.headers["X-Demo-Role"]="operations"
        self.assertEqual(self.c.post("/api/matching-preview",json=offer).status_code,403)
        self.send("request_rematch",batch=bid)
        self.c.headers["X-Demo-Role"]="chef"
        self.send("correct",422,batch=bid,offer=dict(offer,lots=[dict(lot,grams=5000)]))
        self.send("correct",batch=bid,offer=dict(offer,minutes=120,budget=99999,lots=[dict(lot,halal=True)]))
        corrected=self.state()["batches"][0]
        self.assertEqual((corrected["status"],corrected["deadline"],corrected["budget"],corrected["legs"]),
                         ("review",b["deadline"],b["budget"],[]))
        self.c.headers["X-Demo-Role"]="supervisor"
        self.send("agent_review",batch=bid)
        self.assertEqual(self.state()["batches"][0]["status"],"awaiting_recipient")
        self.c.headers["X-Demo-Role"]="operations"
        self.send("request_rematch",422,batch=bid)

    def test_matching_explanations(self):
        from app.agents.matching import assess
        node=dict(id="a",state="available",tier=1,free=5000,price=2000,eta=25,halal=True,
                  vegetarian=False,excludes=["milk"])
        lot=dict(LOT,left=4000,decision="release",allergens=[],resale=False)
        for changes,reason in [({},"available"),({"free":0},"full"),({"free":2000},"capacity"),
                               ({"price":7000},"over_budget"),({"eta":80},"late"),({"state":"closed"},"unavailable")]:
            self.assertEqual(assess(lot,[dict(node,**changes)],5000,60)["reason"],reason)
        self.assertEqual(assess(lot,[node],5000,60,["a"])["reason"],"declined")
        self.assertEqual(assess(dict(lot,allergens=["milk"]),[node],5000,60)["reason"],"allergen_conflict")
        self.assertEqual(assess(dict(lot,decision="feed"),[],5000,60)["reason"],"no_farm")
        plant=dict(node,kind="compost",tier=3,approval=True,materials=["produce"])
        self.assertEqual(assess(dict(lot,decision="recycle",category="dairy"),[plant],5000,60)["reason"],"material")

    @patch.dict(os.environ, SHARED_PROTOTYPE="1")
    def test_mixed_intake(self):
        self.c.headers["X-Demo-Role"] = "chef"
        compost = dict(name="Peels", category="produce", grams=2000, destination="compost", contamination="none")
        feed = dict(LOT, name="Carrots", category="produce", grams=1000, destination="feed",
                    allergen_status="none", contamination="none", temp=4)
        offer = dict(OFFER, site=self.state()["kitchens"][0]["name"], budget=3000,
                     lots=[compost, feed, dict(feed,name="Apples"), dict(LOT,grams=3000,destination="donation")])
        result = self.send("submit", offer=offer)
        ids = result["linked"]
        self.assertEqual(len(set(ids)), 4)
        self.assertEqual(ids[0], result["id"])
        self.send("submit",409,offer=offer)
        self.c.headers["X-Demo-Role"] = "supervisor"
        rows = self.state()["batches"]
        self.assertEqual(len(rows),4)
        self.assertTrue(all(r["intake_group"]==ids[0] and r["status"]=="review" for r in rows))
        self.assertEqual(sum(r["metrics"]["total"] for r in rows),7000)
        for bid in ids[:3]:
            self.send("agent_review",422,batch=bid)
            self.send("review",422,batch=bid,decisions=["release"],note="No substitution")
        self.send("review",422,batch=ids[1],decisions=["feed"],farm="sim-farm-01",note="No evidence")
        self.send("review",batch=ids[0],decisions=["recycle"],note="Material verified")
        self.send("review",batch=ids[3],decisions=["release"],note="Checked")
        rows = {b["id"]:b for b in self.state()["batches"]}
        self.assertEqual(rows[ids[0]]["legs"][0]["partner"],"sim-compost-01")
        self.assertFalse(rows[ids[0]]["lots"][0]["checked"])
        self.assertIsNone(rows[ids[0]]["lots"][0]["temp"])
        self.assertLessEqual(sum(r["metrics"]["cost"] for r in rows.values()),3000)
        self.assertEqual(sum(r["metrics"]["received"] for r in rows.values()),0)

    def test_material_hold(self):
        lot = dict(name="Scraps",category="produce",grams=2000,destination="compost")
        self.send("submit",422,offer=dict(OFFER,lots=[LOT,lot]))
        self.send("submit",422,offer=dict(OFFER,lots=[dict(LOT,destination="feed",contamination="none")]))
        self.assertFalse(self.state()["batches"])
        for contamination in ("unknown","yes"):
            result = self.send("submit",offer=dict(OFFER,lots=[dict(lot,name=contamination,contamination=contamination)]))
            self.send("review",422,batch=result["id"],decisions=["recycle"],note="Blocked")
            self.send("review",batch=result["id"],decisions=["reject"],note="Excluded")

    @patch.dict(os.environ, SHARED_PROTOTYPE="1")
    def test_prototype_relay(self):
        def switch(role,scope=""):
            self.c.headers["X-Demo-Role"]=role
            self.c.headers["X-Demo-Partner"]=scope
        switch("chef")
        site=self.state()["kitchens"][0]["name"]
        offer=dict(OFFER,site=site,lots=[dict(LOT,grams=4000)])
        self.send("submit",403,offer=offer,auto_release=True)
        self.send("submit",403,offer=OFFER)
        self.bid=self.send("submit",offer=offer)["id"]
        other=self.state()["site_choices"][1]["id"]
        self.c.headers["X-Demo-Kitchen"]=other
        self.assertEqual(self.state()["batches"],[])
        self.send("correct",403,batch=self.bid,offer=dict(offer,site=self.state()["kitchens"][0]["name"]))
        switch("supervisor")
        b=self.release()
        leg=b["legs"][0]
        args=dict(batch=self.bid,leg=leg["id"])
        switch("recipient",leg["partner"])
        self.send("accept",grams=4000,**args)
        switch("operations")
        self.assertEqual(self.c.post("/api/agents/negotiate",json={}).status_code,403)
        self.send("book",note="T-1",**args)
        switch("courier","driver-1")
        self.assertFalse(self.state()["batches"])
        switch("operations")
        self.send("assign_driver",driver="driver-2",**args)
        switch("courier","driver-1")
        self.assertFalse(self.state()["batches"])
        self.send("pickup",422,**args)
        switch("courier","driver-2")
        self.send("pickup",**args)
        switch("recipient",leg["partner"])
        self.send("receive",grams=4000,signature="Demo",**args)
        switch("analyst")
        self.assertFalse(self.state()["partners"])
        self.assertNotIn("photo_url",self.state()["batches"][0])
        self.assertEqual(self.state()["batches"][0]["metrics"]["received"],4000)
        switch("control")
        self.assertEqual([e["role"] for e in self.state()["role_history"]],
                         ["chef","supervisor","recipient","operations","operations","courier","recipient"])

    def test_facilities(self):
        for i, kind in enumerate(["farm","compost"]):
            sites = [s for s in self.state()["partners"] if s.get("kind")==kind and s.get("simulation")]
            self.assertEqual(len(sites), 10)
            self.assertTrue(all(s["state"]=="available" and s["approval"] for s in sites))
            site = dict(name="Test "+kind, address="Dubai", emirate="Dubai", phone="+97150000000"+str(i),
                        registration="TX-"+kind, contact="Test", species="goats" if not i else "",
                        kind=kind, tier=3, materials=["produce"], free=20000, price=1000, eta=20,
                        origin=self.state()["kitchens"][0]["name"], lat=25, lng=55, state="available")
            self.c.headers["X-Demo-Role"]="operations"
            self.send("facility", partner=site)
            def current():
                return next(s for s in self.state()["partners"] if s["name"]==site["name"])
            pid=current()["id"]
            self.assertEqual(current()["state"],"unconfirmed")
            self.send("farm_review",code=403,id=pid,reference="TEST")
            for decision in ["changes","rejected","approved"]:
                self.c.headers["X-Demo-Role"]="supervisor"
                self.send("farm_review",id=pid,decision=decision,reference="TEST")
                self.assertEqual(current()["review_status"],decision)
                self.c.headers["X-Demo-Role"]="operations"
                if decision!="approved":
                    self.send("facility",partner=site,id=pid)
            self.assertEqual(current()["state"],"available")
            self.send("facility",partner=site,id=pid)
            self.assertFalse(current().get("approval"))

    def test_split_review_and_impact(self):
        self.submit(lots=[LOT,dict(LOT, name="Milk", temp=None, grams=4000)])
        self.c.headers["x-demo-role"]="chef"
        self.send("split_review",403,batch=self.bid,note="checked")
        self.c.headers["x-demo-role"]="supervisor"
        self.send("split_review",batch=self.bid,note="checked")
        held, cleared=self.state()["batches"]
        self.assertEqual(held["status"],"correction")
        self.assertEqual(cleared["metrics"]["total"],38000)
        self.assertEqual(len(cleared["legs"]),2)
        self.assertEqual(self.c.get("/api/impact").json()["total"]["pending"],42000)

    def test_impact_roles_and_capacity(self):
        self.send("walkthrough",step="practice")
        for role in ("supervisor","admin","analyst","operations","recipient","chef","courier"):
            self.c.headers["x-demo-role"]=role
            self.assertEqual(self.c.get("/api/impact").status_code,200 if role in ("supervisor","admin","analyst") else 403)
        self.c.headers["x-demo-role"]="analyst"
        for bucket in ("day","week","month"):
            report=self.c.get("/api/impact?period="+bucket+"&carbon=2&value=4").json()
            self.assertEqual(report["carbon"],378)
            self.assertEqual(report["total"]["pending"],50000)
            self.assertEqual(report["total"]["diversion"],100)
        self.assertTrue(self.c.get("/api/impact?pdf=true").content.startswith(b"%PDF"))
        self.c.headers["x-demo-role"]="recipient"
        self.send("capacity",grams=7000)
        self.assertEqual(self.state()["partners"][0]["free"],7000)

    def test_assignment_and_evidence(self):
        self.send("walkthrough",step="practice")
        driver=self.send("member",role="courier",name="Test Courier")["member"]["partner"]
        booked=next(b for b in self.state()["batches"] if b["status"]=="booked")
        leg=booked["legs"][0]
        fields=dict(batch=booked["id"],leg=leg["id"])
        self.send("assign_driver",driver=driver,**fields)
        self.c.headers["x-demo-role"] = "courier"
        fleet = [l for b in self.state()["batches"] for l in b["legs"]]
        self.assertIn(leg["id"], [l["id"] for l in fleet])
        self.assertTrue(all(l["status"] in ("booked","picked") for l in fleet))
        self.c.headers.update({"x-demo-role":"courier","x-demo-partner":leg["partner"]})
        self.send("pickup",422,**fields)
        self.c.headers["x-demo-partner"]=driver
        self.assertEqual(len(self.state()["batches"]),1)
        self.send("pickup",temperature=64,**fields)
        self.c.headers.update({"x-demo-role":"recipient","x-demo-partner":leg["partner"]})
        self.send("receive",signature="Received",grams=4000,**fields)
        receipt=next(b for b in self.state()["batches"] if b["id"]==booked["id"])["legs"][0]
        self.assertEqual((receipt["pickup_temp"],receipt["signature"]),(64,"Received"))

    def test_photo_schema_preserves_sources(self):
        from app.adapters.ai_client import PHOTO_REVIEWS
        from types import SimpleNamespace
        from unittest.mock import AsyncMock
        for count, schema in PHOTO_REVIEWS.items():
            fields = schema.model_json_schema()["required"]
            self.assertEqual(fields, [f"photo_{i}" for i in range(1, count+1)]+["scene_summary"])
        async def parse(**kwargs):
            model = kwargs["response_format"]
            groups = {f"photo_{i}": [dict(name="Rice",category="prepared_meals",packaging="open",allergens=[],suggested_route="donation")]
                      if i != 2 else [] for i in range(1, 6)}
            result = model(**groups,scene_summary="Mixed buffet")
            return SimpleNamespace(choices=[SimpleNamespace(message=SimpleNamespace(parsed=result))])
        import asyncio
        from app.adapters.ai_client import analyze_surplus_multimodal
        with patch("app.adapters.ai_client._get_azure_client") as client:
            client.return_value.beta.chat.completions.parse = AsyncMock(side_effect=parse)
            draft = asyncio.run(analyze_surplus_multimodal(clean_b64="one",additional_images=("2","3","4","5")))
            self.assertEqual([lot.photo_number for lot in draft.trays],[1,3,4,5])
            self.assertTrue(all(l.suggested_route=="donation" for l in draft.trays))
            self.assertEqual(client.return_value.beta.chat.completions.parse.await_count,1)

    def test_photo_batch(self):
        from io import BytesIO
        from PIL import Image
        from app.adapters.ai_client import Draft, DraftLot
        files = []
        for i in range(6):
            buf = BytesIO()
            Image.new("RGB",(30,20),(40*i,10,100)).save(buf,"PNG")
            files.append(("photo",(str(i)+".png",buf.getvalue(),"image/png")))
        with patch.dict(os.environ,DEMO_AI_DAILY_REQUESTS="3"), patch(
            "app.main.analyze_surplus_multimodal",return_value=Draft(trays=[DraftLot(name="Rice")])
        ) as vision, patch("app.main.upload_rescue_photo",return_value="https://example.org/rice.jpg") as upload:
            def post(items,preview=True):
                return self.c.post("/api/extract",data={"preview":str(preview)},files=items)
            self.assertEqual(post(files).status_code,422)
            self.assertEqual(post([files[0]]*2).status_code,422)
            self.assertEqual(post([("photo",("bad.jpg",b"oops"))]).status_code,422)
            self.assertFalse(vision.called)
            batch = post(files[:5])
            self.assertEqual(batch.status_code,200,batch.text)
            self.assertEqual(batch.json()["photo_count"],5)
            self.assertEqual(len(vision.call_args.kwargs["additional_images"]),4)
            self.assertFalse(upload.called)
            self.assertEqual(post(files[:2]).status_code,429)
            self.assertEqual(post(files[:1],False).json()["photo_urls"],["https://example.org/rice.jpg"])
            self.assertEqual(vision.call_count,2)
            self.assertEqual(post(files[:1]).status_code,429)

    def test_pin_session_and_quota(self):
        with patch.dict(os.environ, ACCESS_PIN="123456", ACCESS_PIN_REQUIRED="1",
                        DEMO_AI_DAILY_REQUESTS="0", PUBLIC_APP_URL="http://testserver"):
            get_settings.cache_clear()
            self.assertEqual(self.c.get("/api/health").status_code, 200)
            self.assertEqual(self.c.get("/api/workspace").status_code, 401)
            self.assertEqual(self.c.post("/api/auth/pin", json={"pin":"000000"}).status_code, 401)
            login = self.c.post("/api/auth/pin", json={"pin":"123456"})
            self.assertIn("HttpOnly", login.headers["set-cookie"])
            self.assertEqual(self.c.get("/api/workspace").status_code, 200)
            result = self.c.post("/api/extract", data={"note":"sample"})
            self.assertEqual(result.status_code, 429)
            self.assertIn("Daily demo", result.text)
            self.c.post("/api/auth/logout")
            self.assertFalse(self.c.get("/api/auth/status").json()["authenticated"])

    def test_optional_pin_pools(self):
        from app.main import reserve_demo_ai
        from types import SimpleNamespace
        with patch.dict(os.environ, ACCESS_PIN="123456", ACCESS_PIN_REQUIRED="0",
                        DEMO_AI_DAILY_REQUESTS="20", PIN_AI_DAILY_REQUESTS="100"):
            self.assertEqual(self.c.get("/api/workspace").status_code, 200)
            self.assertEqual(self.c.get("/api/auth/status").json()["daily_limit"], 20)
            self.c.portal.call(reserve_demo_ai, "demo:sample", 20)
            def exhausted():
                r = self.c.post("/api/extract", data={"note":"sample"})
                self.assertEqual(r.status_code, 429)
                self.assertIn("Daily demo", r.text)
            exhausted()
            self.assertEqual(self.c.post("/api/auth/pin", json={"pin":"123456"}).status_code, 200)
            self.assertEqual(self.c.get("/api/auth/status").json()["daily_limit"], 100)
            req = SimpleNamespace(state=SimpleNamespace(pin_label="judge"))
            self.c.portal.call(reserve_demo_ai, "demo:other", 100, req)
            exhausted()
            self.c.post("/api/auth/logout")
            self.assertEqual(self.c.get("/api/auth/status").json()["daily_limit"], 20)
            exhausted()

    def test_pin_throttle(self):
        from app.security import TieredRateLimiter
        with patch.dict(os.environ, ACCESS_PIN="123456", ACCESS_PIN_REQUIRED="1", RATE_LIMIT_DISABLED="0"), \
                patch("app.security.rate_limiter", TieredRateLimiter()):
            for _ in range(5):
                self.assertEqual(self.c.post("/api/auth/pin", json={"pin":"000000"}).status_code, 401)
            self.assertEqual(self.c.post("/api/auth/pin", json={"pin":"000000"}).status_code, 429)

    def test_demo_quota(self):
        with patch.dict(os.environ, DEMO_AI_DAILY_REQUESTS="0"):
            self.assertEqual(self.c.post("/api/extract",data={"note":"sample"}).status_code,429)

    def test_allergen_declaration_blocks_unverified_release(self):
        for declaration, names, eligible in [
                ("unknown", [], False), ("none", ["milk"], False),
                ("listed", [], False), ("none", [], True), ("listed", ["milk"], True)]:
            lot = Offer.model_validate(dict(OFFER, lots=[dict(LOT, allergens=names,
                                                               allergen_status=declaration)])).lots[0]
            self.assertEqual(releaseable(lot.model_dump()), eligible)

    def test_demo_directory(self):
        from app.agents.workflow import ensure_defaults
        w = fresh(True,0)
        hotels = [x for x in w["partners"].values() if x.get("kind")=="hotel"]
        self.assertEqual(len(hotels),24)
        self.assertEqual(len({x["origin"] for x in hotels}),24)
        self.assertFalse(fresh(False,0)["partners"])
        w.pop("hotel_directory")
        hotels[0]["name"]="Local edit"
        ensure_defaults(w,2)
        self.assertEqual(w["partners"][hotels[0]["id"]]["name"],"Local edit")
        self.submit(site=hotels[0]["origin"],budget=20000,minutes=80,
                    lots=[dict(LOT,grams=70000,resale=True)])
        routes=self.release()["legs"]
        self.assertIn(hotels[0]["id"],[l["partner"] for l in routes])

    def test_animal_feed(self):
        self.send("partner",partner=dict(name="Demo farm",kind="farm",address="Dubai",species="Test herd",
            origin="Kitchen",tier=3,state="available",free=20000,price=500,eta=15,lat=25,lng=55))
        farm=next(p for p in self.state()["partners"] if p["name"]=="Demo farm")
        self.assertEqual(farm["state"],"unconfirmed")
        self.submit(lots=[dict(LOT,name="Sample carrots",category="produce",grams=5000)])
        fields=dict(batch=self.bid,decisions=["feed"],farm=farm["id"],note="Supervisor",
                    feed_verified=True,feed_reference="LOT-DEMO")
        self.send("review",422,**fields)
        self.c.headers["x-demo-role"]="operations"
        self.send("farm_review",403,id=farm["id"],reference="SITE-DEMO")
        del self.c.headers["x-demo-role"]
        self.send("farm_review",id=farm["id"],reference="SITE-DEMO")
        self.send("review",422,**{**fields,"feed_verified":False})
        self.send("review",**fields)
        leg=self.state()["batches"][0]["legs"][0]
        self.assertEqual(leg["partner"],farm["id"])
        self.send("walkthrough",step="deliver_reviewed",batch=self.bid)
        m=self.state()["batches"][0]["metrics"]
        self.assertEqual((m["received"],m["feed"],m["recycled"],m["meals"]),(5000,5000,0,0))
        self.submit(lots=[dict(LOT,name="Expired produce",category="produce",expired=True)])
        self.send("review",422,**{**fields,"batch":self.bid})
        self.send("review",batch=self.bid,decisions=["recycle"],note="Compost")
        self.assertNotIn(farm["id"],[l["partner"] for l in self.state()["batches"][0]["legs"]])

    def test_circular_demo(self):
        def step(name):
            bid=self.send("walkthrough",step=name)["id"]
            return next(x for x in self.state()["batches"] if x["id"]==bid)
        for name in ("circular","safety","match","reroute","accept","book"):
            b=step(name)
        self.send("walkthrough",422,step="feed_approve")
        for phase in ("pickup","dropoff"):
            for l in b["legs"]:
                if l["status"]!="cancelled":
                    r=self.c.post("/api/scan/"+l[phase],json=dict(confirm=True,grams=sum(l["split"].values())))
                    self.assertEqual(r.status_code,200,r.text)
        self.send("walkthrough",422,step="processor")
        for name,percent in [("feed_approve",76),("feed_receive",92),("processor",92),("recover",100)]:
            b=step(name)
            m=b["consolidated"]
            self.assertEqual((m["total"],m["confirmed"],m["meals"]),(50000,percent,75))
        self.assertEqual((m["feed"],m["recycled"],len(m["receipts"])),(8000,4000,5))
        self.assertEqual(sum(x["budget"] for x in self.state()["batches"]),18000)
        self.assertTrue(self.c.get("/api/report/"+b["id"]).content.startswith(b"%PDF"))

    def test_farm_tour(self):
        for approve in (True,False):
            self.c.headers["x-demo"]=uuid.uuid4().hex
            bid=self.send("walkthrough",step="farm_start")["id"]
            self.send("walkthrough",422,step="feed_receive")
            self.send("walkthrough",step="feed_approve" if approve else "feed_decline")
            if not approve:
                self.assertFalse(self.state()["batches"][0]["legs"])
                self.send("walkthrough",422,step="feed_receive")
                self.send("walkthrough",step="feed_alternative")
            self.send("walkthrough",step="feed_receive")
            m=self.state()["batches"][0]["consolidated"]
            self.assertEqual((m["feed"],m["recycled"],m["meals"]),(8000,0,0) if approve else (0,8000,0))
            self.assertTrue(self.c.get("/api/report/"+bid).content.startswith(b"%PDF"))

    def test_walkthrough(self):
        for step in ("intake", "safety", "match", "reroute", "accept", "book"):
            bid = self.send("walkthrough", step=step)["id"]
            b = next(x for x in self.state()["batches"] if x["id"] == bid)
            if step == "match":
                self.assertEqual(sorted(sum(l["split"].values()) for l in b["legs"]), [16000, 22000])
        self.assertTrue(any(l["status"] == "cancelled" for l in b["legs"]))
        for phase in ("pickup", "dropoff"):
            for leg in b["legs"]:
                if leg["status"] != "cancelled":
                    r = self.c.post("/api/scan/"+leg[phase], json=dict(confirm=True, grams=sum(leg["split"].values())))
                    self.assertEqual(r.status_code, 200, r.text)
        self.assertEqual(sum(x["metrics"]["received"] for x in self.state()["batches"]), 38000)
        self.assertTrue(self.c.get("/api/report/"+bid).content.startswith(b"%PDF"))
        def report():
            return next(x["consolidated"] for x in self.state()["batches"] if x["id"] == bid)
        self.assertEqual((report()["total"],report()["pending"],report()["confirmed"]), (42000,4000,90.5))
        self.send("walkthrough",422,step="recover")
        self.send("walkthrough",step="processor")
        self.assertEqual(report()["recycled"],0)
        self.send("walkthrough",step="recover")
        self.assertEqual((report()["meals"],report()["confirmed"],report()["recycled"]), (75,100,4000))
        self.assertEqual(len(report()["receipts"]),4)
        self.send("walkthrough",422,step="recover")
        self.send("walkthrough", 422, step="practice")

    def test_reviewed_demo_delivery(self):
        invalid = self.c.post("/api/extract", data={"language":"invalid", "note":"rice"})
        self.assertEqual(invalid.status_code, 422)
        self.submit(lots=[dict(LOT, grams=6000)])
        self.send("walkthrough", 422, step="deliver_reviewed", batch=self.bid)
        self.release()
        self.send("walkthrough", step="deliver_reviewed", batch=self.bid)
        self.assertEqual(self.state()["batches"][0]["metrics"]["received"], 6000)
        self.send("walkthrough", 422, step="deliver_reviewed", batch=self.bid)

    def test_shelter_options(self):
        for choice, amount in [("take_all", 22000), ("take_ten", 10000)]:
            self.c.headers["x-demo"] = uuid.uuid4().hex
            for step in ("intake", "safety", "match", choice, "accept", "book"):
                bid = self.send("walkthrough", step=step)["id"]
            parent = next(b for b in self.state()["batches"] if b["id"] == bid)
            self.assertEqual(sum(sum(l["split"].values()) for l in parent["legs"]), 38000)
            self.assertEqual(sum(next(l for l in parent["legs"] if l["partner"]=="shelter-a")["split"].values()), amount)
            self.assertTrue(all(l["status"]=="booked" for l in parent["legs"]))

    def test_exercise_isolation(self):
        self.send("reset",403)
        self.c.headers["x-demo-role"]="admin"
        self.send("reset",403)
        del self.c.headers["x-demo-role"]
        bid=self.send("walkthrough",step="circular",interactive=True)["id"]
        for name in ("safety","match","reroute"):
            self.send("walkthrough",step=name)
        state=self.state()
        self.assertEqual(state["exercise"]["id"],bid)
        self.assertEqual(state["exercise"]["response"],"reroute")
        self.assertEqual(sum(b["budget"] for b in state["batches"]),18000)
        self.assertEqual(self.c.get("/api/impact").json()["timezone"],"Asia/Dubai")
        self.c.headers["x-demo-role"]="recipient"
        self.assertNotIn("exercise",self.state())

    def test_demo_seed_capacity(self):
        from app.agents.workflow import ensure_defaults
        from app.seed.rescues import add_history
        w = fresh(True, 100)
        add_history(w, 100)
        sites = w["partners"]
        self.assertEqual(len(sites), 53)
        self.assertTrue(all(n["until"] > 100 and n["state"] == "available" and n["free"] > 0
                            for n in sites.values()))
        sites["shelter-a"].update(state="full", free=0)
        sites["shelter-b"].update(state="suspended")
        sites["shelter-c"].update(manual_capacity=True)
        sites["history-farm-16"].pop("approval")
        sites["hotel-dining-01"]["free"] = 1500
        ensure_defaults(w, 3800)
        for pid in ("shelter-a", "shelter-b", "shelter-c", "history-farm-16"):
            self.assertLess(sites[pid]["until"], 3800)
        self.assertEqual(sites["hotel-dining-01"]["free"], 1500)
        self.assertGreater(sites["hotel-dining-01"]["until"], 3800)
        self.assertGreater(sites["history-farm-17"]["until"], 3800)
        w["demo"] = False
        ensure_defaults(w, 8000)
        self.assertLess(sites["hotel-dining-01"]["until"], 8000)

    def test_demo_history(self):
        self.send("walkthrough", step="practice")
        rows = [b for b in self.state()["batches"] if "illustration" in b]
        self.assertEqual(sorted(b["illustration"] for b in rows), list(range(24)))
        self.assertEqual(len({b["site"] for b in rows}), 24)
        for b in rows:
            self.assertEqual(b["status"], "completed")
            self.assertEqual([e["action"] for e in b["events"]],
                             ["submitted","dietary_assessment","decisions_recorded","plan_updated","accept","book","pickup","receive"])
            leg, = b["legs"]
            self.assertLess(b["created"], leg["collected"])
            self.assertLess(leg["collected"], leg["delivered"])
            self.assertLess(leg["delivered"], b["deadline"])
            self.assertTrue(leg["signature"] and leg["booking"])
            self.assertEqual(leg["received"], b["metrics"]["total"])
            if leg.get("feed"):
                self.assertTrue(b["lots"][0]["feed_reference"])
            self.assertTrue(self.c.get("/api/report/"+b["id"]).content.startswith(b"%PDF"))
        impact = self.c.get("/api/impact").json()["total"]
        self.assertEqual([impact[k] for k in ("donated","sold","feed","recycled")], [137000,52000,61000,45000])
        self.c.headers["x-demo"] = "e"*32
        self.assertFalse(self.state()["batches"])
        self.send("walkthrough", step="practice")
        self.assertFalse({r["id"] for r in rows} & {b["id"] for b in self.state()["batches"]})
        self.c.headers["Authorization"] = "Bearer manager"
        self.assertFalse(self.state()["batches"])

    def test_practice(self):
        self.c.headers["x-demo-role"] = "recipient"
        self.send("walkthrough", 403, step="practice")
        del self.c.headers["x-demo-role"]
        self.send("walkthrough", step="practice")
        self.assertEqual({x["status"] for x in self.state()["batches"]},
                         {"review","awaiting_recipient","booked","completed"})

    def test_check_transcript_is_a_suggestion_only(self):
        with patch("app.main.transcribe_voice_note", return_value=("٦٧", "ar", 780, None)):
            r = self.c.post("/api/check-reading", files={"audio": ("a.webm", b"fixture")})
            self.assertEqual(r.json(), {"transcript": "٦٧"})
            self.assertFalse(self.state()["batches"])
            self.c.headers["x-demo-role"] = "recipient"
            r = self.c.post("/api/check-reading", files={"audio": ("a.webm", b"fixture")})
            self.assertEqual(r.status_code, 403)

    def test_kitchen_question_handoff(self):
        self.submit(lots=[LOT, dict(LOT, name="Sauce", temp=None, checked=False)])
        request = dict(batch=self.bid, fields=["temp", "checked"], index=1, note="Measure sauce", separate=True)
        self.c.headers["x-demo-role"] = "chef"
        self.send("request_checks", 403, **request)
        self.c.headers["x-demo-role"] = "supervisor"
        self.send("request_checks", **request)
        child, original = self.state()["batches"]
        self.assertEqual(original["separated"], [child["id"]])
        self.assertEqual(child["parent"], self.bid)
        self.assertEqual(child["budget"], 0)
        self.assertEqual(child["deadline"], original["deadline"])
        self.assertEqual(sum(b["metrics"]["total"] for b in [original, child]), 76000)
        self.send("review", batch=self.bid, decisions=["release"], note="verified")
        answer = dict(batch=child["id"], question=child["kitchen_request"]["id"])
        self.send("answer_checks", 403, **answer)
        self.c.headers["x-demo-role"] = "chef"
        self.send("correct", 422, batch=child["id"], offer=OFFER)
        self.send("answer_checks", 422, **answer, answers=dict(temp=22))
        self.send("answer_checks", 422, **answer, answers=dict(temp=22, checked=True, grams=9))
        self.send("answer_checks", **answer, answers=dict(temp=22, checked=True))
        self.send("answer_checks", 422, **answer, answers=dict(temp=66, checked=True))
        updated = self.state()["batches"][0]
        self.assertEqual(updated["status"], "review")
        self.assertEqual(updated["eligible"], [False])
        self.assertEqual(updated["answered_checks"][0]["answers"]["temp"], 22)
        self.assertNotIn("kitchen_request", updated)

    def test_dispatch_selection(self):
        self.submit()
        self.send("review", batch=self.bid, decisions=["release"], note="verified", manual_dispatch=True)
        b = self.state()["batches"][0]
        self.assertTrue(b["balance_held"])
        self.assertFalse(b["legs"])
        option = b["dispatch_options"][0]
        self.send("replan", 422, batch=self.bid, target=option["id"], grams=1)
        self.send("replan", 422, batch=self.bid, target="unknown", grams=option["grams"])
        self.send("replan", batch=self.bid, target=option["id"], grams=option["grams"])
        b = self.state()["batches"][0]
        self.assertEqual(len(b["legs"]), 1)
        self.assertEqual(b["legs"][0]["partner"], option["id"])
        self.assertEqual(b["remaining"], 38000-option["grams"])
        self.send("hold_balance", batch=self.bid)
        self.assertTrue(self.state()["batches"][0]["balance_held"])

    def test_interrupt_rollback_and_replay(self):
        import sqlite3

        def checkpoint():
            db = sqlite3.connect(ledger.path)
            try:
                row = db.execute("SELECT data FROM operations_v2").fetchone()
                return json.loads(row[0])["batches"][self.bid]["_graph"]
            finally:
                db.close()

        self.submit()
        before = checkpoint()
        self.assertEqual(before["interrupts"][0][2][0]["value"], {"awaiting": "review"})
        self.assertNotIn("_graph", self.state()["batches"][0])
        self.assertNotIn("Kitchen", json.dumps(before))
        payload = dict(action="review", request=str(uuid.uuid4()), batch=self.bid, note="H-123",
                       version=self.state()["version"], decisions=["release"])
        with patch("app.agents.workflow.allocate", side_effect=ValueError("Planner unavailable")):
            self.assertEqual(self.c.post("/api/actions", json=payload).status_code, 422)
        self.assertEqual(before, checkpoint())
        self.assertFalse(self.state()["messages"])
        result = self.c.post("/api/actions", json=payload)
        self.assertEqual(result.status_code, 200)
        after = checkpoint()
        self.assertGreater(after["metadata"]["step"], before["metadata"]["step"])
        self.assertEqual(after["interrupts"][0][2][0]["value"]["awaiting"], "awaiting_recipient")
        self.assertEqual(self.c.post("/api/actions", json=payload).json(), result.json())
        self.assertEqual(after, checkpoint())
        batch = self.state()["batches"][0]
        self.assertEqual([r["node"] for r in batch["activity"]], ["safety", "supervision", "allocation"])
        limited = self.c.get("/api/workspace", headers={"x-demo-role":"recipient"}).json()
        self.assertNotIn("activity", limited["batches"][0])

    def test_model_graph_voice_to_vision_and_meter(self):
        from types import SimpleNamespace
        from unittest.mock import AsyncMock
        from app.agents.inference import meter
        from app.adapters.ai_client import Draft, DraftLot

        async def vision(**kwargs):
            self.assertEqual(kwargs["transcript_or_text"], "Rice covered")
            meter(SimpleNamespace(usage=SimpleNamespace(prompt_tokens=100, completion_tokens=50)), "gpt-4o")
            return Draft(trays=[DraftLot(name="Rice")])

        async def transcribe(*args):
            from app.agents.inference import meter_voice
            return "Rice", "en", 10, meter_voice("whisper", 5)
        voice = AsyncMock(side_effect=transcribe)
        with patch("app.main.transcribe_voice_note", voice), patch("app.main.analyze_surplus_multimodal", vision):
            response = self.c.post("/api/extract", data={"note":"covered"}, files={"audio":("test.webm", b"fixture")})
        self.assertEqual(response.status_code, 200, response.text)
        self.assertAlmostEqual(response.json()["estimated_usd"], 0.001355)
        self.assertFalse(self.state()["batches"])

    def test_production_token_meter(self):
        from types import SimpleNamespace as NS
        from app.agents.inference import meter
        async def advise(*args):
            meter(NS(usage=NS(prompt_tokens=20)), "text-embedding-3-small")
            meter(NS(usage=NS(prompt_tokens=1500, completion_tokens=100,
                              prompt_tokens_details=NS(cached_tokens=1024))), "gpt-4.1-mini")
            return {"summary":"Test"}, 10
        self.submit()
        with patch("app.main.advise_haccp_case", advise):
            payload = self.c.post("/api/agents/haccp-advise", json={"batch":self.bid}).json()
        self.assertEqual(payload["model_usage"][1]["cached_tokens"], 1024)
        self.assertAlmostEqual(payload["estimated_usd"], 0.0004532)

    def test_expired_reservation_updates_cursor(self):
        from app.agents.orchestration import transition, expired
        w = fresh(True, 0)
        b = new_batch(w, Offer(**OFFER), 0, "chef")
        transition(w, b, "submit", {"auto_release": True}, 0, "chef")
        expire(w, 601, on_expiry=expired)
        self.assertEqual(b["activity"][-1]["node"], "replan")
        self.assertEqual(b["_graph"]["checkpoint"]["channel_values"]["status"], b["status"])
        self.assertEqual(b["legs"][0]["status"], "cancelled")

    def test_no_demo_substitution(self):
        for note in ("", "2 kg apples"):
            self.assertEqual(self.c.post("/api/extract", data={"note":note}).status_code, 422)
        self.send("submit", 422, offer={**OFFER,"lots":[]})

    def test_reject_large_and_non_idempotent_replay(self):
        self.submit(lots=[dict(LOT, grams=101000)])
        self.send("reject", batch=self.bid, note="Declined")
        self.send("review",422,batch=self.bid,decisions=["release"],note="no")
        b = self.state()["batches"][0]
        self.assertEqual((b["status"], b["metrics"]["meals"], b["legs"]), ("rejected",0,[]))

    def test_missing_evidence(self):
        for k,v in [("temp",None),("hours",None),("expired",True),("checked",False),
                    ("packaging","open"),("temp",20)]:
            self.assertFalse(releaseable(Offer(**{**OFFER,"lots":[dict(LOT,**{k:v})]}).lots[0].model_dump()))
        self.submit(lots=[dict(LOT, temp=None)])
        self.send("review",422,batch=self.bid,decisions=["release"],note="no")
        self.send("return",batch=self.bid,note="Missing reading")
        self.send("correct",batch=self.bid,offer=OFFER)
        self.assertEqual(self.release()["status"],"awaiting_recipient")

    def test_budget_and_replan(self):
        self.submit(budget=0)
        b=self.release()
        self.assertEqual((b["status"],b["remaining"]),("unplaced",38000))
        self.send("replan",batch=self.bid,budget=4500)
        b=self.state()["batches"][0]
        self.assertEqual(b["metrics"]["cost"],4500)
        a=b["legs"][0]
        self.send("full",batch=self.bid,leg=a["id"])
        b=self.state()["batches"][0]
        self.assertEqual((b["status"],b["remaining"]),("partial",22000))
        self.send("replan",batch=self.bid,budget=6500)
        b=self.state()["batches"][0]
        self.assertEqual(b["remaining"],8000)
        self.assertTrue(all(l["tier"]==1 for l in b["legs"]))

    def test_no_receipts_until_independent_handoffs(self):
        self.submit(lots=[dict(LOT,grams=12000)])
        b=self.release()
        l=b["legs"][0]
        self.assertEqual(b["metrics"]["meals"],0)
        self.assertEqual(self.c.get("/api/report/"+self.bid).status_code,422)
        self.send("accept",batch=self.bid,leg=l["id"])
        self.send("book",batch=self.bid,leg=l["id"],note="Courier #3")
        def scan(phase):
            return self.c.post("/api/scan/"+l[phase],json=dict(confirm=True,grams=11000))
        self.assertEqual(scan("dropoff").status_code,422)
        for phase in ["pickup","pickup","dropoff","dropoff"]:
            self.assertTrue(scan(phase).json()["confirmed"])
        b=self.state()["batches"][0]
        self.assertEqual((b["status"],b["metrics"]["donated"]),("discrepancy",11000))
        self.send("resolve",batch=self.bid,leg=l["id"],note="1 kg retained")
        self.assertEqual(self.state()["batches"][0]["without_receipt"], {"shortage": 1000})
        self.assertTrue(self.c.get("/api/report/"+self.bid).content.startswith(b"%PDF"))
        self.send("recall",batch=self.bid,note="Withdrawn")
        self.assertEqual(self.state()["batches"][0]["metrics"]["donated"],0)

    def test_breakdown_only_counts_active_receipts_and_classified_weights(self):
        self.submit(lots=[LOT, dict(LOT, name="Sauce", grams=4000)])
        self.send("review", batch=self.bid, decisions=["release","reject"], note="Review")
        self.send("full", batch=self.bid, leg=self.state()["batches"][0]["legs"][0]["id"])
        for leg in self.state()["batches"][0]["legs"]:
            if leg["status"] == "cancelled":
                continue
            ref = dict(batch=self.bid, leg=leg["id"])
            self.send("accept", **ref)
            self.send("book", **ref, note=leg["id"])
            self.send("pickup", **ref)
            grams = sum(leg["split"].values())
            self.send("receive", **ref, grams=min(grams,15000))
            if grams > 15000:
                self.send("resolve", code=422, **ref, note="Test", reason="retained")
                self.send("resolve", **ref, note="Lost in transit", reason="spill")
        self.send("close_balance", code=422, batch=self.bid, note="Test", reason="spill")
        self.send("close_balance", batch=self.bid, note="Kitchen record", reason="retained")
        b = self.state()["batches"][0]
        self.assertEqual(b["without_receipt"], {"retained":8000,"excluded":4000,"spill":1000})
        self.assertEqual(b["metrics"]["received"] + sum(b["without_receipt"].values()), 42000)

    def test_demo_isolation_roles_and_message_correlation(self):
        self.submit()
        self.c.headers["Authorization"]="Bearer chef"
        self.assertEqual(self.state()["batches"],[])
        self.submit(lots=[dict(LOT,grams=5000)])
        self.send("review",403,batch=self.bid)
        self.c.headers["Authorization"]="Bearer manager"
        self.send("reset",422)
        self.send("partner",partner=dict(name="Hub",origin="Kitchen",tier=1,state="available",free=10000,
                                         price=1200,eta=15,lat=25,lng=55,phone="+971500000000"))
        l=self.release()["legs"][0]
        self.send("notify",batch=self.bid,leg=l["id"])
        self.assertEqual(self.state()["messages"][0]["status"],"failed")
        self.c.headers["Authorization"]="Bearer gateway"
        for body,phone,result in [("NOT FULL","+971500000000","clarification_required"),
                                  ("FULL","","clarification_required"),
                                  ("FULL","+971500000000","processed")]:
            data=dict(message_id=uuid.uuid4().hex,body=body+" "+self.bid+" "+l["id"],phone=phone)
            for _ in range(2):
                r=self.c.post("/api/webhooks/whatsapp/inbound",json=data)
                self.assertEqual(r.json()["status"],result)
        self.c.headers["Authorization"]="Bearer manager"
        self.assertEqual(self.state()["batches"][0]["status"],"unplaced")

    def test_double_submit_and_stale_version(self):
        data=dict(action="submit",request=uuid.uuid4().hex,version=0,offer=OFFER)
        with ThreadPoolExecutor(2) as ex:
            results=list(ex.map(lambda _:self.c.post("/api/actions",json=data).json(),range(2)))
        self.assertEqual(results[0],results[1])
        self.assertEqual(len(self.state()["batches"]),1)
        self.send("submit",409,offer=OFFER)
        self.send("submit",409,offer=OFFER,version=0)

    def test_courier_failure_after_pickup(self):
        self.submit(lots=[dict(LOT,grams=10000)])
        l=self.release()["legs"][0]
        for action in ["accept","book","pickup","driver_cancel"]:
            self.send(action,batch=self.bid,leg=l["id"],note="REF")
        self.assertEqual(self.state()["batches"][0]["status"],"paused")
        self.send("receive",422,batch=self.bid,leg=l["id"],grams=10000)

    def test_partial_acceptance(self):
        self.submit()
        l=self.release()["legs"][0]
        self.send("accept",batch=self.bid,leg=l["id"],grams=7000)
        b=self.state()["batches"][0]
        self.assertEqual(b["remaining"]+sum(sum(x["split"].values()) for x in b["legs"]),38000)
        self.assertEqual(b["metrics"]["donated"],0)



    def test_donation_sale_recycling_and_notes(self):
        self.submit(lots=[dict(LOT,grams=60000,resale=True),
                          dict(LOT,grams=4000,expired=True)],budget=15000)
        self.send("review",batch=self.bid,decisions=["release","recycle"],note="Record 2")
        b=self.state()["batches"][0]
        self.assertEqual(b["metrics"]["received"],0)
        self.assertEqual({l["tier"] for l in b["legs"]},{1,2,3})
        for l in b["legs"]:
            g=sum(l["split"].values())
            for action in ["accept","book","pickup","receive"]:
                self.send(action,batch=self.bid,leg=l["id"],note=l["id"],grams=g)
        b=self.state()["batches"][0]
        m=b["metrics"]
        self.assertEqual((b["status"],m["donated"],m["sold"],m["recycled"],m["meals"]),
                         ("completed",52000,8000,4000,130))

    def test_one_partner_cannot_reserve_twice(self):
        self.submit()
        self.release()
        self.submit(site="Other kitchen")
        b=self.release()
        self.assertEqual(b["remaining"],24000)
        self.assertEqual(sum(l["allocated"] if "allocated" in l else sum(l["split"].values())
                             for l in b["legs"]),14000)

    def test_resume_cannot_bypass_review(self):
        self.submit()
        self.send("pause",batch=self.bid,note="check")
        self.send("resume",batch=self.bid,note="resume")
        self.assertEqual(self.state()["batches"][0]["status"],"review")

    def test_no_destination_can_close_without_credit(self):
        self.submit(minutes=1)
        self.release()
        self.send("close_balance",batch=self.bid,note="Disposal recorded")
        b=self.state()["batches"][0]
        self.assertEqual((b["status"], b["metrics"]["received"]),("cancelled",0))

    def test_driver_change_keeps_capacity_consistent(self):
        self.submit(lots=[dict(LOT,grams=8000)])
        l=self.release()["legs"][0]
        for action in ["accept","book","driver_cancel"]:
            self.send(action,batch=self.bid,leg=l["id"],note="old ref")
        b=self.state()["batches"][0]
        self.assertEqual([x["status"] for x in b["legs"]],["cancelled","offered"])
        self.send("pickup",422,batch=self.bid,leg=l["id"])
        self.assertEqual(b["metrics"]["cost"],2000)

    def test_demo_role_switching_kitchens_settings_and_team_keys(self):
        # Default demo workspace includes saved kitchens and settings
        s = self.state()
        self.assertTrue(len(s["kitchens"]) >= 1)
        self.assertIn("currency", s["settings"])
        # Switch to chef role in demo mode: can submit, cannot review
        self.c.headers["X-Demo-Role"] = "chef"
        self.assertEqual(self.state()["role"], "chef")
        self.submit()
        self.send("review", 403, batch=self.bid, decisions=["release"], note="nope")
        # Switch to supervisor role: can review, cannot submit
        self.c.headers["X-Demo-Role"] = "supervisor"
        self.assertEqual(self.state()["role"], "supervisor")
        self.send("submit", 403, offer=OFFER)
        b = self.release()
        self.assertEqual(b["status"], "awaiting_recipient")
        # Switch to admin: create kitchen, update global settings, issue live member key
        self.c.headers["X-Demo-Role"] = "admin"
        self.send("kitchen", kitchen=dict(name="Skyline Kitchen", address="Floor 3", lat=40.7, lng=-74.0,
                                          budget=5000, minutes=45, halal_default=True, resale_default=False))
        self.assertTrue(any(k["name"] == "Skyline Kitchen" for k in self.state()["kitchens"]))
        self.send("settings", settings=dict(city="London", currency="GBP", timezone="Europe/London", lat=51.5, lng=-0.12))
        self.assertEqual(self.state()["settings"]["currency"], "GBP")
        created = self.send("member", name="Nadia", role="supervisor")
        self.assertIn("api_key", created)
        # Verify created key authenticates directly without OPERATIONS_KEYS env var
        self.c.headers.pop("X-Demo-Role", None)
        self.c.headers["Authorization"] = "Bearer " + created["api_key"]
        ws = self.state()
        self.assertEqual(ws["role"], "supervisor")
        self.assertEqual(ws["actor"], "Nadia")
        self.assertTrue(ws["demo"])
        self.assertEqual(ws["batches"][0]["id"],self.bid)

    def test_vision_clean_lot_separates_dietary_and_allergens(self):
        from app.adapters.ai_client import DraftLot, _clean_lot
        cleaned = _clean_lot(DraftLot(name="Vegetable biryani", allergens=["Halal", "Vegetarian", "Milk", "milk"]))
        self.assertEqual(cleaned.allergens, ["milk"])
        self.assertTrue(cleaned.halal_likely)
        self.assertTrue(cleaned.vegetarian_likely)
        self.assertTrue(any("temp" in f.lower() for f in cleaned.safety_flags))

    def test_exact_safety_issues_reported_per_lot(self):
        self.submit(lots=[
            dict(LOT, name="Open chicken", packaging="open"),
            dict(LOT, name="Warm stew", temp=25, packaging="sealed"),
        ])
        b = self.state()["batches"][0]
        self.assertEqual(b["eligible"], [False, False])
        self.assertEqual([i["code"] for i in b["lot_issues"][0]], ["packaging"])
        self.assertEqual(b["lot_issues"][0][0]["rule"], "CP-REVIEW")
        self.assertEqual([i["code"] for i in b["lot_issues"][1]], ["danger_zone"])
        self.assertEqual(b["lot_issues"][1][0]["rule"], "CP-REVIEW")

    def test_safety_agent_auto_release_and_hitl_guards(self):
        # 1. Eligible batch <= 100 kg with auto_release advances straight to partner matching
        r = self.send("submit", offer=OFFER, auto_release=True)
        b = next(x for x in self.state()["batches"] if x["id"] == r["id"])
        self.assertEqual(b["status"], "awaiting_recipient")
        self.assertTrue(any(e["actor"] == "Food Safety Agent" and e["action"] == "decisions_recorded" for e in b["events"]))
        # 2. Ineligible batch (open packaging) stays in review even with auto_release=True
        r2 = self.send("submit", offer={**OFFER, "lots": [dict(LOT, name="Open salad", packaging="open")]}, auto_release=True)
        b2 = next(x for x in self.state()["batches"] if x["id"] == r2["id"])
        self.assertEqual(b2["status"], "review")
        self.assertFalse(b2["agent_eligible"])
        # 3. Large batch (> 100 kg) stays in review for human supervisor HITL
        r3 = self.send("submit", offer={**OFFER, "lots": [dict(LOT, name="Big banquet", grams=105000)]}, auto_release=True)
        b3 = next(x for x in self.state()["batches"] if x["id"] == r3["id"])
        self.assertEqual(b3["status"], "review")
        self.assertFalse(b3["agent_eligible"])
        # 4. Existing eligible review batch advances via 1-click agent_review
        r4 = self.send("submit", offer={**OFFER, "lots": [dict(LOT, name="Pasta", grams=10000)]})
        b4 = next(x for x in self.state()["batches"] if x["id"] == r4["id"])
        self.assertEqual(b4["status"], "review")
        self.assertTrue(b4["agent_eligible"])
        self.send("agent_review", batch=r4["id"])
        b4_after = next(x for x in self.state()["batches"] if x["id"] == r4["id"])
        self.assertEqual(b4_after["status"], "awaiting_recipient")

    def test_llm_agents_tools_rag_and_negotiate_execution(self):
        from unittest.mock import AsyncMock
        from app.agents.llm_agents import PartnerReplyDecision, _run_counterfactual_simulations
        from app.agents.workflow import fresh, Offer, new_batch

        # 1. Counterfactual optimizer simulations find extra rescue weight when budget increases
        w = fresh(True, 0)
        b = new_batch(w, Offer(**{**OFFER, "budget": 2000}), 0, "chef")
        sims = _run_counterfactual_simulations(w, b, 0)
        self.assertTrue(len(sims) >= 2)
        self.assertTrue(any(s["additional_placed_kg"] >= 30 for s in sims))

        # 2. Partner Negotiation endpoint executes partial_accept tool safely via mocked LLM decision
        r = self.send("submit", offer=OFFER, auto_release=True)
        bid = r["id"]
        leg = next(x for x in self.state()["batches"] if x["id"] == bid)["legs"][0]
        mock_decision = PartnerReplyDecision(
            intent="partial_accept", accepted_kg=10.0, detected_language="en",
            confidence=0.95, reasoning="Partner confirmed 10 kg capacity.", reply_message="Confirmed 10 kg."
        )
        with patch("app.main.negotiate_partner_reply", new=AsyncMock(return_value=(mock_decision, 120))):
            resp = self.c.post("/api/agents/negotiate", json=dict(batch=bid, leg=leg["id"], message="We can only take 10 kg"))
            self.assertEqual(resp.status_code, 200, resp.text)
            body = resp.json()
            self.assertTrue(body["executed"])
            self.assertEqual(body["executed_action"], "accept (10 kg)")
        updated = next(x for x in self.state()["batches"] if x["id"] == bid)
        self.assertTrue(any(e["actor"] == "Partner Negotiation Agent" for e in updated["events"]))

        # 3. HACCP Advisor & Dispatch Copilot endpoints enforce role checks and return mocked structured payloads
        with patch("app.main.advise_haccp_case", new=AsyncMock(return_value=(dict(summary="OK", answer="", citations=[], lot_guidance=[], retrieval_mode="lexical-rag", model="gpt-4.1-mini", elapsed_ms=10, disclaimer="Advisory"), 10))):
            self.assertEqual(self.c.post("/api/agents/haccp-advise", json=dict(batch=bid, question="Safe?")).status_code, 200)
        with patch("app.main.advise_dispatch_case", new=AsyncMock(return_value=(dict(diagnosis="OK", recommendations=[], simulations_run=3, simulations=[], model="gpt-4.1-mini", elapsed_ms=10), 10))):
            self.assertEqual(self.c.post("/api/agents/dispatch-advise", json=dict(batch=bid)).status_code, 200)


class TestPlanner(unittest.TestCase):
    def test_expiry(self):
        w=fresh(True,0)
        b=new_batch(w,Offer(**OFFER),0,"chef")
        command(w,b,"review",dict(decisions=["release"],note="checked"),0,"supervisor")
        expire(w,601)
        self.assertEqual(b["legs"][0]["status"],"cancelled")
        self.assertEqual(w["partners"]["shelter-a"]["free"],22000)

    def test_compatibility(self):
        nodes=list(fresh(True,0)["partners"].values())
        lots=[dict(LOT,left=3000,allergens=["shellfish"],decision="release",resale=False)]
        self.assertEqual(plan(lots,[nodes[1],nodes[3]],10000,40,[])[0],[])
        lots[0]["resale"]=True
        self.assertEqual(plan(lots,[nodes[3]],10000,40,[])[0][0][0]["tier"],2)

    def test_all_subsets(self):
        nodes=list(fresh(True,0)["partners"].values())[:3]
        for available,minutes,budget in itertools.product(range(8),[10,18,22,30,31,40],range(0,9000,500)):
            group=[n for i,n in enumerate(nodes) if available&(1<<i)]
            lots=[dict(LOT,left=38000,allergens=[],decision="release",resale=False)]
            routes,_=plan(lots,group,budget,minutes,[])
            actual=(sum(sum(x.values()) for _,x in routes),-sum(n["price"] for n,_ in routes),
                    -max([n["eta"] for n,_ in routes] or [0]))
            options=[(0,0,0)]
            for mask,g,c,t in [(1,22000,2500,18),(2,16000,2000,22),(4,14000,4000,31),
                               (3,38000,4500,22),(5,36000,6500,31),(6,30000,6000,31)]:
                if mask&available==mask and budget>=c and minutes>=t:
                    options.append((g,-c,-t))
            self.assertEqual(actual,max(options))
