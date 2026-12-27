"""Judge entry, keyboard-sized choices, persistent navigation and isolated decision paths."""
import os
from playwright.sync_api import sync_playwright, expect

base = os.getenv("BROWSER_TEST_URL","http://127.0.0.1:3000").rstrip("/")
evidence = os.getenv("BROWSER_EVIDENCE_DIR")
expect.set_options(timeout=30000)


def layout(page, name):
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"), name
    if evidence:
        page.screenshot(path=f"{evidence}/{name}.jpg")


with sync_playwright() as p:
    browser = p.chromium.launch()
    page = browser.new_page(viewport={"width":1366,"height":768})
    # The public entry and old tour shortcuts lead to the interactive game.
    for path in ("", "/?tour=1"):
        page.goto(base+path)
        expect(page.locator(".command-panels")).to_be_visible()
        page.locator('a[href="/play"]').first.click()
        expect(page).to_have_url(base+"/play")
        expect(page.get_by_role("button",name="Start the AI rescue")).to_be_visible()
        expect(page.get_by_role("button",name="Step by step")).to_have_attribute("aria-pressed","true")
        expect(page.locator('a[href*="/live"], audio')).to_have_count(0)
    layout(page,"stage")
    def shared_version():
        return page.request.get(base+"/api/workspace",headers={"X-Demo":page.evaluate("localStorage.demo")}).json()["version"]
    initial = shared_version()
    # Previously shared standalone links still work independently.
    for lang in ("en", "ar"):
        html = page.request.get(base+"/live?lang="+lang).text()
        assert 'class="stage-play"' in html
    page.goto(base+"/live")
    expect(page.locator(".stage-play")).to_be_visible()
    layout(page,"legacy-tour")
    page.locator(".stage-play").click()
    expect(page.locator(".tour-log>div").first).to_be_visible()
    page.wait_for_function("document.querySelector('audio').currentTime>0")
    page.get_by_role("button",name="Pause",exact=True).click()
    page.get_by_role("button",name="Restart",exact=True).click()
    for scenario,total in (("circular",50),("hotel",42),("farm",8)):
        page.goto(base+"/live?scenario="+scenario)
        with page.expect_popup() as tab:
            page.locator(".stage .practice-start").click()
        work = tab.value
        work.set_default_timeout(30000)
        panel = work.locator(".exercise")
        expect(panel).to_contain_text(f"0/{total} kg")
        steps = [] if scenario=="farm" else [
            "Separate lots for review","Approve 38 kg of rice","No space","Confirm remaining offers",
            "Book transport","Scan pickup codes","Scan delivery codes"]
        if scenario=="farm":
            steps += ["Decline and hold","Approve separate compost review","Confirm produce receipt"]
        if scenario=="circular":
            steps += ["Approve simulated feed","Confirm produce receipt"]
        if scenario!="farm":
            steps += ["Approve processing only","Confirm processor receipt"]
        for step in steps:
            print(scenario,step,flush=True)
            panel.get_by_role("button",name=step,exact=True).click()
            if step=="No space":
                expect(panel.locator(".change-grid")).to_contain_text("22 → 0")
                expect(panel.locator(".change-grid")).to_contain_text("0 → 14")
                work.reload()
        expect(panel).to_contain_text(f"{total}/{total} kg confirmed")
        expect(panel).to_contain_text("0 meal equivalents" if scenario=="farm" else "75 meal equivalents")
        if scenario=="circular":
            expect(panel).to_contain_text("5 receipts")
        layout(work,"confirmed-"+scenario)
        work.close()
    assert shared_version() == initial
    page.goto(base+"/?dashboard=1")
    nav = page.locator("nav.topnav")
    expect(nav).to_be_visible()
    original = nav.element_handle()
    nav.locator('a[href="/network"]').click()
    expect(page.locator(".recipient-pin").first).to_be_attached()
    group = page.locator(".recipient-pin").filter(has=page.locator("span:not(:empty)")).first
    group.dispatch_event("click")
    expect(page.locator(".leaflet-popup-content p").nth(1)).to_be_attached()
    assert original.evaluate("el=>el.isConnected")
    layout(page,"preview")
    for width,lang in [(1366,"en"),(390,"ar"),(390,"en")]:
        page = browser.new_page(viewport={"width":width,"height":844})
        if lang=="ar":
            page.add_init_script("localStorage.lang='ar';localStorage.theme='dark'")
        page.goto(base+"/live")
        expect(page.locator(".stage-play")).to_be_visible()
        layout(page,f"landing-{width}-{lang}")
        page.goto(base+"/intake")
        expect(page.locator(".intake-wrap form:visible")).to_be_visible()
        expect(page.locator("html")).to_have_attribute("dir","rtl" if lang=="ar" else "ltr")
        layout(page,f"intake-{width}-{lang}")
        page.close()
    browser.close()
    print("PASS judge entry, practice, shell and bilingual intake")
