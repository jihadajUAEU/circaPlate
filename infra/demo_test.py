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
        page.goto(base+"/?tour=1")
        dialog = page.get_by_role("dialog")
        expect(dialog).to_be_visible()
        if width == 1440:
            for i in range(3):
                button("Next step").click()
            button("Simulate Shelter A full").click()
            expect(dialog).to_contain_text("planner reassigned")
            shot("replan")
        button("Play automatically").click()
        expect(button("Download impact PDF")).to_be_visible(timeout=95000)
        expect(dialog).to_contain_text("38 / 42 kg")
        shot("tour")
        with page.expect_download() as result:
            button("Download impact PDF").click()
        assert result.value.path().read_bytes().startswith(b"%PDF")
        page.keyboard.press("Escape")
        expect(button("Try sample tasks")).to_be_visible()
        page.goto(base+"/intake")
        button("POS import").click()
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
        button("Try sample tasks").click()
        expect(page.get_by_text("Review offer",exact=True).first).to_be_visible()
        role.select_option("courier")
        expect(page.get_by_text("Start pickup")).to_be_visible()
        shot("runs")
        button("عربي").click()
        expect(page.locator("html")).to_have_attribute("dir","rtl")
        shot("rtl")
        button("EN").click()
        button("Exit practice").click()
        expect(button("Try sample tasks")).to_be_visible()
        expect(page.get_by_text("Start pickup")).to_have_count(0)
        assert not errors, errors
        print("PASS demo",width)
        page.close()
    browser.close()
