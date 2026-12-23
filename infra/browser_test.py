"""Exercise the actual Next.js build against a disposable SQLite ledger."""
from playwright.sync_api import sync_playwright, expect

with sync_playwright() as p:
    browser = p.chromium.launch()
    for width in [1440, 390]:
        page = browser.new_page(viewport={"width": width, "height": 900})
        errors = []
        page.on("pageerror", lambda exc: errors.append(str(exc)))
        page.set_default_timeout(15000)
        page.goto("http://127.0.0.1:3000")
        page.get_by_text("Try a sample banquet").click()
        expect(page.get_by_label("Kitchen", exact=True)).to_have_value("Creekside banquet kitchen")
        page.get_by_text("Submit for review").click()
        page.get_by_label("Vegetable rice").select_option("release")
        page.get_by_label("Dairy sauce").select_option("reject")
        page.get_by_label("Supervisor record or reason").fill("TEST-101")
        page.get_by_text("Confirm decisions").click()
        page.get_by_text("No space", exact=True).first.click()
        expect(page.get_by_text("Partly allocated")).to_be_visible()
        page.reload()
        expect(page.get_by_text("Partly allocated")).to_be_visible()
        page.get_by_role("button", name="عربي").click()
        expect(page.locator("html")).to_have_attribute("dir", "rtl")
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
        assert not errors, errors
        page.close()
    browser.close()
