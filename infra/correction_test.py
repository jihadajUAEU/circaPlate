"""Exercise the role handoffs in an isolated demo, with AI calls only by opt-in."""
import os
from pathlib import Path

from playwright.sync_api import expect, sync_playwright


base = os.getenv("BROWSER_TEST_URL", "http://127.0.0.1:3000").rstrip("/")
evidence = os.getenv("BROWSER_EVIDENCE_DIR")
note = "Verify dairy or remove it"


def shot(name):
    if evidence:
        page.screenshot(path=Path(evidence) / f"{name}.png", full_page=True)


def button(text):
    return page.get_by_role("button", name=text, exact=True)


def role(name):
    with page.expect_response(lambda response: response.url.endswith("/api/workspace") and response.ok):
        page.get_by_label("Active role").select_option(name)


with sync_playwright() as pw:
    browser = pw.chromium.launch()
    page = browser.new_page(viewport={"width": 390, "height": 844})
    page.set_default_timeout(15000)
    expect.set_options(timeout=15000)
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.goto(base + "/intake")
    expect(page.locator("header .mode")).to_have_text("Demo")
    page.get_by_role("button", name="Advanced", exact=True).click()
    page.locator(".training summary").click()
    button("Load sample").click()
    page.locator("#lot-0 > summary").click()
    weight = page.get_by_label("Weight (kg)").first
    expect(weight).to_have_value("38")
    weight.fill("0")
    expect(button("Submit rescue")).to_be_disabled()
    assert weight.evaluate("e => e.validity.rangeUnderflow")
    weight.fill("38")
    page.locator("#lot-0").get_by_role("checkbox", name="Temperature, packaging & allergens verified").check()
    button("Submit rescue").click()
    button("View rescue").click()
    expect(button("Request correction")).to_be_visible()
    evidence_panel = page.locator("details").filter(has=page.get_by_text("Safety evidence", exact=True))
    page.get_by_text("Safety evidence", exact=True).click()
    expect(evidence_panel.first).to_contain_text("Reference only")
    expect(evidence_panel.first.locator("a").first).to_be_visible()
    page.get_by_text("Safety evidence", exact=True).click()
    role("supervisor")
    if os.getenv("TEST_AI_ADVISOR") == "1":
        button("Advise on lots").click()
        expect(page.locator(".agent-result .detected-item")).to_have_count(2, timeout=60000)
        shot("advisor")
    elif base.startswith("http://127.0.0.1"):
        expect(button("Advise on lots")).to_have_count(0)
    page.get_by_label("Supervisor log / note").fill(note)
    button("Request correction").click()
    expect(button("Request correction")).to_have_count(0)
    role("chef")
    expect(page.locator(".correction-notice")).to_contain_text(note)
    page.reload()
    expect(page.locator(".correction-notice")).to_contain_text(note)
    button("Advanced").click()
    expect(page.locator("#lot-0")).not_to_have_attribute("open", "")
    expect(page.locator("#lot-1")).to_have_attribute("open", "")
    shot("correction")
    button("عربي").click()
    expect(button("الحليب ×")).to_be_visible()
    expect(page.locator(".correction-notice")).to_contain_text("أدخل درجة الحرارة")
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
    shot("correction-ar")
    button("EN").click()
    button("Remove lot").click()
    button("Undo").click()
    button("Remove lot").click()
    page.locator("#lot-0 > summary").click()
    weight.fill("10")
    page.locator("#lot-0").get_by_role("checkbox", name="Temperature, packaging & allergens verified").check()
    page.locator(".agent-auto-box input").check()
    button("Review changes").click()
    expect(page.get_by_role("dialog")).to_contain_text("42 → 10 kg")
    button("Resubmit & auto-release").click()
    expect(page.get_by_text("Shelter B · 10 kg")).to_be_visible()
    role("recipient")
    page.get_by_label("Partner", exact=True).select_option("shelter-b")
    expect(button("Accept")).to_be_visible()
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
    shot("recipient")
    button("Accept").click()
    expect(button("Accept")).to_have_count(0)
    role("operations")
    button("Record booking").click()
    button("Save booking").click()
    expect(button("Show QR")).to_be_visible()
    role("courier")
    expect(button("Show QR")).to_have_count(0)
    button("Confirm pickup").click()
    expect(button("Confirm pickup")).to_have_count(0)
    role("recipient")
    button("Confirm receipt").click()
    expect(page.get_by_text("Received", exact=True)).to_be_visible()
    role("analyst")
    expect(button("Download receipt report")).to_be_visible()
    page.reload()
    expect(page.get_by_text("Confirmed receipts: 10 kg")).to_be_visible()
    shot("analyst")
    assert not errors, errors
    print(f"PASS 6 demo roles: {page.url}, correction, undo, release and 10 kg receipt")
    browser.close()
