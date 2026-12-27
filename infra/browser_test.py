"""Check shared startup, intake validation, POS import and kitchen-specific drafts."""

import json
from workspace_checks import base, expect, sync_playwright

with sync_playwright() as pw:
    browser = pw.chromium.launch()
    for width in (1440, 390):
        page = browser.new_page(viewport={"width": width, "height": 900})
        errors = []
        page.on("pageerror", lambda exc: errors.append(str(exc)))
        page.goto(base + "/")
        expect(page.locator("header select").first).to_have_value("control")
        expect(page.locator(".command-panels")).to_be_visible()
        expect(page.locator("body")).not_to_contain_text("Shared prototype")
        page.locator(".page-head button").first.click()
        expect(page.locator("header select").first).to_have_value("chef")
        page.get_by_role("button", name="POS", exact=True).click()
        dialog = page.get_by_role("dialog")
        data = page.locator("#pos-json")
        data.fill("{bad")
        submit = dialog.get_by_role("button", name="Import", exact=True)
        submit.click()
        expect(dialog.get_by_role("alert")).to_be_visible()
        expect(data).to_have_value("{bad")
        data.fill(
            json.dumps(
                {
                    "near_expiry_items": [
                        {
                            "dish": "Chilled carrots",
                            "weight_kg": 3,
                            "category": "produce",
                        }
                    ]
                }
            )
        )
        submit.click()
        expect(dialog).to_have_count(0)
        name = page.locator('[data-field="name"]').first
        expect(name).to_have_value("Chilled carrots")
        expect(page.locator('[data-field="grams"]')).to_have_value("3")
        page.locator(".intake-wrap form button[type=submit]").first.click()
        expect(page.locator('[data-field="temp"]')).to_be_focused()
        page.get_by_role("button", name="Save draft").click()
        page.reload()
        expect(name).to_have_value("Chilled carrots")
        kitchen = page.locator(".scope-select")
        first = kitchen.input_value()
        kitchen.select_option(index=1)
        expect(name).to_have_value("")
        kitchen.select_option(first)
        expect(name).to_have_value("Chilled carrots")
        assert page.evaluate("document.documentElement.scrollWidth<=innerWidth")
        assert not errors, errors
        print("PASS intake", width)
        page.close()
    browser.close()
