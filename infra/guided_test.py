"""Exercise guided mode, review, kitchen answers and manual dispatch in isolated demos."""
import os
from playwright.sync_api import sync_playwright, expect

base = os.getenv("BROWSER_TEST_URL", "http://127.0.0.1:3000").rstrip("/")
evidence = os.getenv("BROWSER_EVIDENCE_DIR")


def button(text):
    return page.get_by_role("button", name=text, exact=True)


def check_view(name):
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"), name
    if evidence:
        page.screenshot(path=f"{evidence}/{width}-{name}.jpg", full_page=False)


with sync_playwright() as p:
    browser = p.chromium.launch()
    for width in [1440, 390]:
        page = browser.new_page(viewport={"width":width,"height":900})
        errors = []
        page.on("pageerror", lambda exc: errors.append(str(exc)))
        page.set_default_timeout(35000)
        expect.set_options(timeout=25000)
        page.goto(base+"/intake")
        expect(button("Guided")).to_have_attribute("aria-pressed","true")
        page.locator(".check-step input").first.fill("Soup")
        button("Continue").click()
        page.locator(".check-step input").first.fill("5")
        button("Advanced").click()
        expect(page.get_by_label("Weight (kg)").first).to_have_value("5")
        button("Guided").click()
        expect(page.locator(".check-step h2")).to_contain_text("temperature")
        button("Load sample").click()
        expect(page.locator(".check-step h2")).to_contain_text("Dairy sauce")
        check_view("guided")
        button("I can’t confirm yet · Hold for review").click()
        page.get_by_label("Covered", exact=True).check()
        button("Continue").click()
        page.get_by_label("In date", exact=True).check()
        button("Continue").click()
        button("I can’t confirm yet · Hold for review").click()
        with page.expect_request(lambda r: r.url.endswith("/api/actions") and r.method=="POST") as request:
            button("Submit for safety review").click()
        offer = request.value.post_data_json["offer"]
        assert offer["budget"] == 15000 and offer["minutes"] == 60
        assert offer["lots"][0]["resale"] and offer["lots"][1]["allergens"] == ["milk"]
        expect(button("Send request to chef")).to_be_visible()
        check_view("review")
        page.get_by_label("Review the other items separately").check()
        page.get_by_label("Message to chef").fill("Check the sauce reading")
        button("Send request to chef").click()
        expect(page.get_by_text("Separate review",exact=False).first).to_be_visible()
        page.get_by_label("Vegetable rice",exact=True).select_option("release")
        page.get_by_label("Supervisor log / note").fill("DEMO-1")
        page.get_by_label("Let dispatch choose recipients").check()
        button("Confirm decisions").click()
        expect(button("Review split")).to_be_visible()
        page.locator(".question-panel input[type=radio]").first.check()
        button("Review split").click()
        expect(button("Confirm offer")).to_be_visible()
        page.locator(".question-grid .leaflet-container").first.wait_for()
        check_view("dispatch")
        button("Confirm offer").click()
        expect(button("Hold unassigned balance")).to_be_visible()
        button("Hold unassigned balance").click()
        expect(page.get_by_text("Balance on hold.",exact=False)).to_be_visible()
        page.goto(base)
        page.locator("#demo-role-select").select_option("chef")
        expect(page.locator("#questions")).to_contain_text("Check the sauce reading")
        check_view("inbox")
        button("I can’t confirm yet").click()
        page.reload()
        page.locator("#questions input[type=number]").fill("4")
        page.locator("#questions input[type=checkbox]").check()
        button("Send answers for review").click()
        expect(page.locator("#questions")).to_contain_text("All requests answered")
        button("Resolved").click()
        expect(page.locator("#questions")).to_contain_text("Dairy sauce")
        assert not errors, errors
        print("PASS",width)
        page.close()
    browser.close()
