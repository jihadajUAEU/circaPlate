"""Mixed intake, material-only checks and linked review navigation on a disposable API."""

from workspace_checks import action, base, expect, switch, sync_playwright, time

with sync_playwright() as pw:
    browser = pw.chromium.launch()
    for width in (390, 1440):
        page = browser.new_page(viewport={"width": width, "height": 900})
        errors = []
        page.on("pageerror", lambda error: errors.append(str(error)))
        page.goto(base + "/intake")
        expect(page.locator(".scope-select")).to_have_count(1)
        expect(
            page.locator(".intake-wrap").get_by_label("Kitchen", exact=True)
        ).to_have_count(0)
        expect(page.get_by_role("button", name="AI decides")).to_have_attribute(
            "aria-pressed", "true"
        )
        cards = page.locator(".dish-review")

        def field(name):
            return cards.last.locator('[data-field="' + name + '"]')

        suffix = str(time.time_ns())
        field("name").fill("Carrot peels " + suffix)
        expect(cards.last.locator("[data-field]")).to_have_count(4)
        field("category").select_option("produce")
        field("grams").fill("2")
        field("contamination").select_option("none")
        page.get_by_role("button", name="Add dish").click()
        cards.last.get_by_label("Intended destination").select_option("feed")
        field("name").fill("Carrots " + suffix)
        field("category").select_option("bakery")
        expect(field("category")).to_have_attribute("aria-invalid", "true")
        field("category").select_option("produce")
        field("grams").fill("1")
        field("temp").fill("4")
        field("hours").fill("1")
        field("contamination").select_option("none")
        field("packaging").select_option("sealed")
        field("expired").select_option("no")
        field("allergens").select_option("none")
        assert page.evaluate("document.documentElement.scrollWidth<=innerWidth")
        page.locator("#global-verify-check").check()
        result = action(
            page, page.locator(".intake-footer button[type=submit]"), "submit"
        )
        expect(page.locator(".linked-reviews a")).to_have_count(2)
        expect(page.locator(".linked-reviews")).to_contain_text("3 kg")
        switch(page, "Food Safety", "supervisor")
        expect(page.get_by_role("button", name="Approve & Dispatch")).to_have_count(0)
        choices = page.get_by_label("Carrot peels " + suffix, exact=True)
        expect(
            choices.locator("option[value=release],option[value=feed]")
        ).to_have_count(0)
        choices.select_option("recycle")
        page.get_by_label("Supervisor note").fill("Accepted material")
        action(page, page.get_by_role("button", name="Confirm decisions"), "review")
        expect(page.locator("main")).to_contain_text("Dune Loop Organics")
        page.locator(".linked-reviews a").filter(has_text="Animal feed").click()
        expect(page).to_have_url(base + "/rescues/" + result["linked"][1])
        expect(page.get_by_label("Carrots " + suffix, exact=True)).to_be_visible()
        assert not errors, errors
        print("PASS linked intake", width)
        page.close()
    browser.close()
