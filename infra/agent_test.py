"""Verify isolated game planning and scripted fallback on production or local builds."""
import os
from playwright.sync_api import sync_playwright, expect

base = os.getenv("BROWSER_TEST_URL", "http://127.0.0.1:3000").rstrip("/")
output = os.getenv("GAME_EVIDENCE_DIR")


def check(browser, width, height):
    page = browser.new_page(viewport={"width":width, "height":height}, reduced_motion="reduce")
    errors, plans = [], []
    page.on("pageerror", lambda exc: errors.append(str(exc)))
    page.on("response", lambda r: errors.append(r.url) if r.status >= 400 else None)
    def request(r):
        if r.url.endswith("/api/game/plan") and r.method == "POST":
            plans.append(r.post_data_json)
        elif r.method != "GET" or "/api/" in r.url or not r.url.startswith(base + "/"):
            errors.append(r.url)
    page.on("request", request)
    page.goto(base+"/play",wait_until="networkidle")
    page.set_default_timeout(8000)
    def click(name):
        page.get_by_role("button", name=name, exact=True).click()
    def view(step, capture=None):
        expect(page.locator(f'[data-run-step="{step}"]')).to_be_visible(timeout=16000)
        assert page.evaluate("document.documentElement.scrollWidth<=innerWidth"),(width,step)
        if output:
            page.screenshot(path=f"{output}/run-{width}-{capture or step}.png",full_page=True)
    def has(text):
        expect(page.locator("main")).to_contain_text(text)
    view("start")
    click("Meet the agents")
    expect(page.locator("dialog .run-event")).to_have_count(7)
    page.keyboard.press("Escape")
    click("Start the AI rescue")
    view("photos")
    click("Pause")
    click("Resume")
    if width != 1440:
        click("Skip ahead")
    view("safety")
    click("Review kitchen evidence")
    expect(page.locator("dialog img")).to_have_count(2)
    click("Return to the rescue")
    click("Approve 38 kg of rice")
    view("match")
    if width != 1440:
        click("Skip ahead")
    view("challenge")
    click("Unclear")
    click("Run the agents")
    view("plan","unclear")
    has("22 kg still pending")
    click("Clarify the reply")
    click("Full fridge")
    page.get_by_label("Budget (AED)").fill("30")
    page.get_by_label("Test a dairy safety override").check()
    click("Run the agents")
    view("plan","blocked")
    has("Override refused")
    has("No affordable vehicle")
    expect(page.get_by_role("button",name="Approve simulated delivery")).to_have_count(0)
    click("Revise the budget")
    page.get_by_label("Budget (AED)").fill("40")
    click("Run the agents")
    view("plan","refusal")
    has("22 kg reassigned")
    has("AED 36")
    click("Change the situation")
    page.locator("#reply").fill("نستطيع استلام ٧ كغ فقط" if width==390 else "We can take only 7 kg.")
    click("Run the agents")
    view("plan")
    has("15 kg reassigned")
    click("See how the agents decided")
    expect(page.locator("dialog details")).to_have_count(4)
    expect(page.locator("dialog")).to_contain_text("Add 15 kg at B and 0 kg at C")
    view("plan","inspector")
    click("Return to the rescue")
    click("Approve simulated delivery")
    view("receipt")
    click("Simulate QR scan and confirm")
    view("report")
    has("6 simulated receipts")
    has("15 kg found another destination")
    has("Dairy override refused")
    assert len(plans)==4 and not errors,errors
    page.goto(base+"/play?mode=autonomous",wait_until="networkidle")
    click("Start the AI rescue")
    click("Skip ahead")
    click("Approve 38 kg of rice")
    click("Skip ahead")
    click("Run the agents")
    view("plan","default")
    click("Approve simulated delivery")
    click("Simulate QR scan and confirm")
    view("report","default-report")
    has("5 simulated receipts")
    has("22 kg found another destination")
    assert len(plans)==5 and not errors,errors
    page.close()
    print(width,"passed · Arabic, clarification, budget, override, new plan, receipts",flush=True)


with sync_playwright() as p:
    browser = p.chromium.launch()
    for w,h in [(390,844),(1440,900),(320,680),(820,910),(1366,768)]:
        check(browser,w,h)
    browser.close()
