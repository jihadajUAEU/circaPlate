"""Verify isolated game planning and scripted fallback on production or local builds."""
import os
from playwright.sync_api import sync_playwright, expect

base = os.getenv("BROWSER_TEST_URL", "http://127.0.0.1:3000").rstrip("/")
output = os.getenv("GAME_EVIDENCE_DIR")


def check_pacing(browser, width, height):
    page = browser.new_page(viewport={"width":width, "height":height})
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.on("console", lambda m: errors.append(m.text) if m.type=="error" else None)
    page.clock.install()
    page.goto(base+"/play",wait_until="networkidle")
    def button(name):
        return page.get_by_role("button",name=name,exact=True)
    def held(step,count):
        # Wait longer than the entire automatic sequence using the browser clock.
        page.clock.run_for(14000)
        expect(page.locator("main")).to_have_attribute("data-run-step",step)
        expect(page.locator(".run-flow > div")).to_have_count(count)
        expect(page.locator(".run-playback")).to_contain_text(f"Message {count} of 3")
        assert page.evaluate("""() => {
          const controls=document.querySelector('.run-controls').getBoundingClientRect()
          const message=document.querySelector('.run-flow > div:last-child').getBoundingClientRect()
          return document.documentElement.scrollWidth<=innerWidth && controls.bottom<=innerHeight+1
            && message.bottom<=controls.top && message.top>=0
        }"""), (width, step, count)
        if output:
            page.screenshot(path=f"{output}/pace-{width}-{step}-{count}.png",animations="disabled")
    expect(page.locator('a[href*="/live"],audio,nextjs-portal')).to_have_count(0)
    expect(button("Step by step")).to_have_attribute("aria-pressed","true")
    expect(button("Autoplay")).to_have_attribute("aria-pressed","false")
    button("Start the AI rescue").click()
    for step,end in [("photos","Check safety"),("match","View challenge")]:
        held(step,1)
        button("Next message").press("Enter")
        held(step,2)
        button("Next message").click()
        held(step,3)
        button(end).click()
        if step=="photos":
            page.clock.run_for(14000)
            button("Approve 38 kg of rice").click()
    expect(button("Run the agents")).to_be_visible()
    page.reload(wait_until="networkidle")
    button("Autoplay").click()
    expect(button("Autoplay")).to_have_attribute("aria-pressed","true")
    button("Step by step").click()
    expect(button("Step by step")).to_have_attribute("aria-pressed","true")
    button("Autoplay").click()
    button("Start the AI rescue").click()
    button("Pause").click()
    held("photos",1)
    button("Next message").click()
    held("photos",2)
    button("Resume").click()
    page.clock.run_for(4500)
    expect(page.locator(".run-flow > div")).to_have_count(3)
    button("Meet the agents").click()
    page.clock.run_for(14000)
    expect(page.locator("main")).to_have_attribute("data-run-step","photos")
    page.keyboard.press("Escape")
    page.clock.run_for(14000)
    expect(button("Approve 38 kg of rice")).to_be_visible()
    button("Restart").click()
    page.get_by_role("link",name="Restart",exact=True).click()
    expect(button("Step by step")).to_have_attribute("aria-pressed","true")
    assert not errors,errors
    page.close()
    print(width,"passed · manual handoffs, pause, next, resume, dialog and approval stops",flush=True)


def check(browser, width, height):
    page = browser.new_page(viewport={"width":width, "height":height}, reduced_motion="reduce")
    errors, plans = [], []
    page.on("pageerror", lambda exc: errors.append(str(exc)))
    page.on("response", lambda r: errors.append(r.url) if r.status >= 400 else None)
    def request(r):
        if r.url.endswith("/api/game/plan") and r.method == "POST":
            plans.append(r.post_data_json)
        elif r.method == "GET" and r.url.startswith(base + "/api/safety/evidence?"):
            assert "missing_hours" in r.url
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
    expect(page.get_by_role("button",name="Step by step")).to_have_attribute("aria-pressed","true")
    click("Meet the agents")
    expect(page.locator("dialog .run-event")).to_have_count(7)
    page.keyboard.press("Escape")
    click("Start the AI rescue")
    view("photos")
    click("Next message")
    click("Next message")
    click("Check safety")
    view("safety")
    click("Review kitchen evidence")
    expect(page.locator("dialog img")).to_have_count(2)
    expect(page.locator("dialog")).to_contain_text("DM-3.3")
    expect(page.locator("dialog")).to_contain_text("CP-RECORD")
    assert page.locator("dialog").evaluate("el => el.scrollWidth<=el.clientWidth")
    click("Return to the rescue")
    click("Approve 38 kg of rice")
    view("match")
    click("Next message")
    click("Next message")
    click("View challenge")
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
    expect(page.locator("dialog > details")).to_have_count(4)
    page.locator("dialog > details[open] details summary").click()
    expect(page.locator("dialog")).to_contain_text("FEED-SCOPE")
    expect(page.locator("dialog")).to_contain_text("WASTE-SCOPE")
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
    expect(page.get_by_role("button",name="Step by step")).to_have_attribute("aria-pressed","true")
    click("Autoplay")
    view("start","autoplay")
    click("Start the AI rescue")
    click("Pause")
    click("Resume")
    if width != 1440:
        click("Skip ahead")
    view("safety","auto-safety")
    click("Approve 38 kg of rice")
    if width != 1440:
        click("Skip ahead")
    view("challenge","auto-challenge")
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
    for w,h in [(320,680),(390,844),(1280,720)]:
        check_pacing(browser,w,h)
    for w,h in [(390,844),(1440,900),(320,680),(820,910),(1366,768)]:
        check(browser,w,h)
    browser.close()
