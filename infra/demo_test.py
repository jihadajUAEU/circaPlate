"""Exercise simulation isolation, role boundaries and reports without external AI."""
import os
from playwright.sync_api import sync_playwright, expect

base = os.getenv("BROWSER_TEST_URL", "http://127.0.0.1:3000").rstrip("/")
evidence = os.getenv("BROWSER_EVIDENCE_DIR")


def button(name):
    return page.get_by_role("button", name=name, exact=True)


def shot(name):
    assert page.evaluate("document.documentElement.scrollWidth<=innerWidth"), name
    if evidence:
        page.screenshot(path=f"{evidence}/{width}-{name}.jpg")


with sync_playwright() as pw:
    browser = pw.chromium.launch()
    expect.set_options(timeout=20000)
    for width in [1440, 390]:
        page = browser.new_page(viewport={"width":width, "height":900})
        errors = []
        page.on("pageerror", lambda error: errors.append(str(error)))
        page.goto(base+"/live?scenario=hotel")
        dialog = page.locator(".tour")
        expect(dialog).to_be_visible()
        if width == 1440:
            page.set_viewport_size({"width":1366,"height":768})
            button("Presentation mode").click()
            expect(button("Exit presentation")).to_be_visible()
            for i in range(3):
                button("Next step").click()
            button("Simulate charity shelter A filling up").click()
            expect(dialog).to_contain_text("Matching Agent found space")
            shot("replan")
            for selector in [".sample-chat",".route-board p"]:
                bounds = page.locator(selector).bounding_box()
                assert bounds["y"]+bounds["height"] <= 768, bounds
            button("Exit presentation").click()
        button("Play automatically").click()
        expect(button("Download impact PDF")).to_be_visible(timeout=95000)
        expect(dialog).to_contain_text("38 / 42 kg")
        shot("tour")
        with page.expect_download() as result:
            button("Download impact PDF").click()
        assert result.value.path().read_bytes().startswith(b"%PDF")
        expect(dialog).to_contain_text("90.5%")
        button("Review held dairy").click()
        expect(button("Confirm processor receipt")).to_be_visible()
        expect(dialog).to_contain_text("38 / 42 kg")
        button("Confirm processor receipt").click()
        expect(dialog).to_contain_text("42 / 42 kg")
        expect(dialog).to_contain_text("75 meal equivalents")
        expect(dialog).to_contain_text("100.0%")
        shot("processor")
        with page.expect_popup() as dashboard:
            button("View this rescue in dashboard").click()
        detail = dashboard.value
        expect(detail.locator(".receipt").first).to_contain_text("75 meal equivalents")
        expect(detail.locator(".receipt").first).to_contain_text("42 of 42 kg")
        detail.close()
        button("Try live AI").click()
        expect(page.get_by_label("Voice memo")).to_be_visible()
        shot("preview")
        page.goto(base+"?dashboard=1")
        expect(button("Exit practice")).to_be_visible()
        page.goto(base+"/esg")
        expect(page.get_by_text("Completed rescue diversion",exact=False)).to_contain_text("100%")
        page.get_by_label("Period",exact=True).select_option("week")
        page.get_by_label("kg CO₂e per kg donated or sold").fill("2")
        expect(page.get_by_text("189 kg × 2 = 378.00 kg CO₂e")).to_be_visible()
        with page.expect_download() as organization:
            button("Download impact PDF").click()
        assert organization.value.path().read_bytes().startswith(b"%PDF")
        shot("impact")
        page.goto(base+"/approvals")
        page.get_by_role("link",name="Review lots").first.click()
        expect(button("Approve 38 kg & request checks")).to_be_disabled()
        page.get_by_label("I reviewed the eligible items",exact=False).check()
        button("Approve 38 kg & request checks").click()
        expect(page.get_by_text("Separate review",exact=False).first).to_be_visible()
        page.goto(base)
        button("Exit practice").click()
        expect(button("Explore by role")).to_be_visible()
        page.goto(base+"/intake")
        dialog = page.get_by_role("dialog")
        button("Paste from till / POS").click()
        page.locator("#pos-json").fill("{bad")
        button("Load lots").click()
        expect(dialog.get_by_role("alert")).to_be_visible()
        expect(page.locator("#pos-json")).to_have_value("{bad")
        button("Paste sample").click()
        button("Load lots").click()
        expect(dialog).to_have_count(0)
        page.goto(base)
        role = page.locator("#demo-role-select")
        role.select_option("recipient")
        for path in ["approvals","dispatch","network","reports","esg","intake"]:
            page.goto(base+"/"+path)
            expect(page.get_by_text("Unavailable for this role")).to_be_visible()
        page.goto(base)
        button("Explore by role").click()
        expect(page.get_by_text("Review offer",exact=True).first).to_be_visible()
        page.get_by_text("Update free capacity",exact=False).click()
        page.get_by_label("Free kg after existing reservations").fill("5")
        button("Save capacity").click()
        expect(page.get_by_text("Capacity saved.",exact=False)).to_be_visible()
        page.get_by_label("Accept all or enter",exact=False).fill("2")
        button("Accept 2 kg").click()
        expect(button("Accept 2 kg")).to_have_count(0)
        role.select_option("courier")
        expect(page.get_by_text("Start pickup")).to_be_visible()
        shot("runs")
        button("عربي").click()
        expect(page.locator("html")).to_have_attribute("dir","rtl")
        shot("rtl")
        button("EN").click()
        page.get_by_text("Start pickup").click()
        page.get_by_label("Pickup temperature",exact=False).fill("64")
        button("Confirm pickup").click()
        expect(button("Confirm pickup")).to_have_count(0)
        page.goto(base)
        button("Exit practice").click()
        expect(button("Explore by role")).to_be_visible()
        expect(page.get_by_text("Start pickup")).to_have_count(0)
        assert not errors, errors
        print("PASS demo",width)
        page.close()
    page = browser.new_page()
    page.goto(base+"/live")
    for choice, message in [("Accept 10 kg","12 kg reassigned"), ("Accept 22 kg","accepted all 22 kg")]:
        for i in range(3):
            button("Next step").click()
        button(choice).click()
        expect(page.locator(".live-panel h2")).to_contain_text(message)
        button("Restart").click()
    page.route("**/api/extract", lambda route:route.fulfill(json={
        "scene_summary":"Vegetable rice","trays":[{"name":"Vegetable rice","weight_kg":6,
        "temp_c":65,"hours_held":1,"packaging":"sealed","expired":False,"halal_likely":True}]}))
    button("Try live AI").click()
    page.get_by_label("Kitchen note").fill("6 kg vegetable rice")
    button("Analyze with Azure AI").click()
    with page.expect_popup() as popup:
        button("Try your own rescue").click()
    page=popup.value
    expect(page.get_by_label("Halal",exact=True)).not_to_be_checked()
    page.get_by_label("Halal",exact=True).check()
    page.get_by_label("Allergen declaration").select_option("none")
    page.get_by_label("I verified the measurements",exact=False).check()
    button("Continue").click()
    button("Submit rescue").click()
    button("View rescue").click()
    page.get_by_label("Vegetable rice",exact=True).select_option("release")
    page.get_by_label("Supervisor log / note").fill("DEMO")
    button("Confirm decisions").click()
    button("Simulate delivery").click()
    expect(page.locator(".receipt").first).to_contain_text("6 of 6 kg")
    print("PASS shelter responses and guided AI handoff with fixture")
    page = browser.new_page(viewport={"width":1366,"height":768})
    width = 1366
    page.goto(base+"/live")
    for i in range(12):
        button({3:"Simulate charity shelter A filling up",8:"Approve simulated transfer"}.get(i,"Next step")).click()
        expect(page.locator(".tour-log>div")).to_have_count(i+1)
        if i >= 7:
            confirmed = [38,38,46,46,50][i-7]
            expect(page.locator(".tour-metrics")).to_contain_text(f"{confirmed} / 50 kg")
            shot(f"checkpoint-{i+1}")
    expect(page.locator(".rescue-result")).to_contain_text("5 receipts")
    expect(page.locator(".rescue-result")).to_contain_text("75 meal equivalents")
    with page.expect_popup() as dashboard:
        button("View this rescue in dashboard").click()
    expect(dashboard.value.locator(".receipt").first).to_contain_text("Animal feed 8 kg")
    page.goto(base+"/live?scenario=farm")
    expect(page.locator(".opening")).to_contain_text("farm")
    button("Next step").click()
    button("Decline and hold").click()
    expect(page.locator(".tour-metrics")).to_contain_text("0 / 8 kg")
    button("Approve separate compost review").click()
    button("Next step").click()
    expect(page.locator(".rescue-result")).to_contain_text("8 kg compost")
    expect(page.locator(".rescue-result")).to_contain_text("0 meal equivalents")
    expect(page.locator(".rescue-result")).to_contain_text("1 receipt ·")
    print("PASS championship and separate farm review")
    for width in (1366,390):
        page = browser.new_page(viewport={"width":width, "height":900})
        page.goto(base+"/reports")
        cards = page.locator(".report-grid .collection-card")
        expect(cards).to_have_count(24, timeout=35000)
        expect(page.get_by_text("24 simulated rescues · 295 kg")).to_be_visible()
        positions = page.locator(".report-grid .demo-food").evaluate_all(
            "els=>els.map(e=>getComputedStyle(e).backgroundPosition)")
        assert len(set(positions)) == 24
        assert page.evaluate("""async()=>{const img=new Image();img.src='/rescue-foods.webp';
            await img.decode();return img.naturalWidth===1024 && img.naturalHeight===1536}""")
        shot("rescue-history")
        for route, count in (("donated",11),("sold",5),("recycled",4),("feed",4)):
            page.get_by_role("combobox",name="Destination").select_option(route)
            expect(cards).to_have_count(count)
        page.get_by_label("Kitchen, food, recipient or ID").fill("carrots")
        expect(cards).to_have_count(1)
        cards.first.get_by_role("link").click()
        expect(page.locator(".demo-evidence")).to_contain_text("Sundial Farm")
        expect(page.locator(".demo-evidence")).to_contain_text("SIM-LOT-16")
        expect(page.locator(".receipt").first).to_contain_text("17 of 17 kg")
        shot("farm-receipt")
        with page.expect_download() as report:
            button("Download receipt report").click()
        assert report.value.path().read_bytes().startswith(b"%PDF")
        page.close()
        print("PASS illustrated practice history",width)
    browser.close()
