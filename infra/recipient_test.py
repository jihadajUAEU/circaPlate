"""Demo-only hotel search and feed approval checks, with no external messages."""
import os
from playwright.sync_api import sync_playwright, expect
import uuid

with sync_playwright() as p:
    b = p.chromium.launch()
    url = os.getenv("BROWSER_TEST_URL","http://127.0.0.1:3000").rstrip("/")
    for width in (1366,390):
        page=b.new_page(viewport={"width":width,"height":844})
        page.set_default_timeout(30000)
        errors=[]
        page.on("pageerror",lambda e:errors.append(str(e)))
        def click(n):page.get_by_role("button",name=n,exact=True).click()
        page.goto(url+"/network")
        expect(page.get_by_text("Receiving sites")).to_be_visible(timeout=20000)
        page.get_by_label("Recipient type").select_option("hotel")
        expect(page.locator("article")).to_have_count(24)
        assert page.evaluate("document.documentElement.scrollWidth<=innerWidth"),width
        page.get_by_label("Search sites").fill("Barsha")
        expect(page.locator("article")).to_have_count(2)
        click("Register a farm")
        for k,v in dict(name="Demo Grove",species="Test herd",free="45",address="Sample farm, Dubai").items():
            page.locator('input[name="'+k+'"]').fill(v)
        click("Confirm")
        page.get_by_label("Farm review reference").fill("DEMO-SITE-1")
        click("Approve site for feed review")
        expect(page.get_by_text("Site reviewed",exact=False)).to_be_visible(timeout=25000)
        print("PASS hotels and farm approval",width)
        key=page.evaluate("sessionStorage.practice||localStorage.demo")
        headers={"X-Demo":key,"X-Demo-Role":"demo"}
        ws=page.request.get(url+"/api/workspace",headers=headers).json()
        data={"action":"submit","version":ws["version"],"request":str(uuid.uuid4()),"offer":dict(site="Creekside banquet kitchen",minutes=60,budget=6500,lat=25.24,lng=55.34,lots=[dict(name="Demo carrots",category="produce",grams=6000,temp=4,hours=1,checked=True,packaging="sealed",expired=False)])}
        r=page.request.post(url+"/api/actions",headers=headers,data=data)
        assert r.ok,r.text()
        page.goto(url+"/rescues/"+r.json()["id"])
        page.locator(".lot-decision").select_option("feed")
        page.get_by_label("Approved farm and species").select_option(index=1)
        page.get_by_label("Supervisor log / note").fill("DEMO")
        expect(page.get_by_role("button",name="Confirm decisions")).to_be_disabled()
        page.get_by_label("Feed eligibility reference").fill("FEED-TEST-1")
        page.get_by_label("Demo only. I reviewed",exact=False).check()
        click("Confirm decisions")
        expect(page.get_by_text("Demo Grove",exact=False).first).to_be_visible(timeout=10000)
        print("PASS reviewed feed route",width)
        assert not errors, errors
        page.close()
    b.close()
