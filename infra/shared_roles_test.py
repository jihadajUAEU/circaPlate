"""Exercise all seven roles in a disposable shared workspace, including pickup and PDF receipt."""
from playwright.sync_api import sync_playwright,expect
import time, os
from urllib.parse import urlsplit
base=os.environ.get("BROWSER_TEST_URL","http://127.0.0.1:3183").rstrip("/")
if urlsplit(base).hostname not in ("127.0.0.1","localhost"):
    raise RuntimeError("Run only against a disposable local SHARED_PROTOTYPE=1 workspace")
with sync_playwright() as pw:
    b=pw.chromium.launch()
    for width in [390,1440]:
        p=b.new_page(viewport={"width":width,"height":930})
        p.set_default_timeout(16000)
        errors=[]
        p.on("pageerror",lambda e:errors.append(str(e)))
        p.goto(base+"/")
        role=p.locator("select.role-select").first
        expect(role).to_have_value("control",timeout=20000)
        expect(p.locator(".command-panels")).to_be_visible()
        assert role.locator("option").count()==7
        p.locator(".page-head button").first.click()
        submit=p.locator(".intake-wrap form button[type=submit]").first
        submit.click()
        def field(name):return p.locator('[data-field="'+name+'"]').first
        expect(field("name")).to_be_focused()
        field("name").fill("Sample rice "+str(width)+str(time.time_ns()))
        field("category").select_option("prepared_meals")
        field("grams").fill("4")
        field("temp").fill("66")
        field("hours").fill("1")
        field("packaging").select_option("covered")
        field("expired").select_option("no")
        p.get_by_label("Verified halal").check()
        field("allergens").select_option("none")
        expect(p.locator("#global-verify-check")).not_to_be_checked()
        submit.click()
        expect(p.locator("#global-verify-check")).to_be_focused()
        p.locator("#global-verify-check").check()
        with p.expect_response(lambda r:r.url.endswith("/api/actions")) as result:
            submit.click()
        print(width,result.value.status,result.value.text()[:95])
        assert result.value.ok
        p.wait_for_timeout(900)
        print(p.locator("main").inner_text()[:210].replace("\n"," "),errors,flush=True)
        assert not errors
        def relay(name):
            btn=p.locator(".handover button").filter(has_text=name).first
            btn.click()
            p.wait_for_timeout(450)
            print("Switched",name,p.locator("main").inner_text()[:100],errors,flush=True)
        relay("Food Safety")
        p.get_by_role("button",name="Approve & Dispatch").click()
        relay("Partner Desk")
        p.get_by_role("button",name="Accept · 4 kg").click()
        relay("Dispatch")
        p.get_by_role("button",name="Book Transport").click()
        p.get_by_label("Carrier reference").fill("TEST-"+str(time.time_ns()))
        p.get_by_role("button",name="Save booking").click()
        p.get_by_label("Assigned driver").select_option("driver-2")
        relay("Courier")
        expect(p.locator(".scope-select")).to_have_value("driver-2")
        p.get_by_role("button",name="Confirm Pickup",exact=True).click()
        relay("Partner Desk")
        p.get_by_role("button",name="Confirm Receipt · 4 kg",exact=True).click()
        relay("Impact Analyst")
        expect(p.locator(".stats")).to_be_visible()
        assert not errors,errors
        report = p.locator(".collection-card a").first
        href = report.get_attribute("href")
        report.click()
        expect(p).to_have_url(base + href)
        expect(p.locator(".collection-card")).to_have_count(0)
        with p.expect_download(timeout=10000) as download:
            p.get_by_role("button",name="Download receipt report").click()
        assert download.value.path().read_bytes().startswith(b"%PDF")
        print("role relay passed",width,flush=True)
        p.close()
    b.close()
