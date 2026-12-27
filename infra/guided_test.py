"""Verify manual routing and the separate feed authorization gate."""

from workspace_checks import action, base, expect, submit_food, sync_playwright, switch

with sync_playwright() as pw:
    browser = pw.chromium.launch()
    for width, feed in [(1440, False), (390, True)]:
        page = browser.new_page(viewport={"width": width, "height": 900})
        page.goto(base + "/intake")
        name = submit_food(page, "produce" if feed else "prepared_meals")
        if not feed:
            page.get_by_text("Manual lot decisions", exact=False).click()
        confirm = page.get_by_role("button", name="Confirm decisions")
        page.get_by_label("Supervisor note").fill("Test review")
        expect(confirm).to_be_disabled()
        page.get_by_label(name, exact=True).select_option("feed" if feed else "release")
        if feed:
            farm = page.locator("select").filter(has_text="Choose farm")
            farm.select_option(index=1)
            expect(confirm).to_be_disabled()
            page.get_by_label("Feed reference").fill("TEST-1234")
            expect(confirm).to_be_disabled()
            page.get_by_label("Verified authorization").check()
        else:
            page.get_by_label("Select recipients manually").check()
        assert page.evaluate("document.documentElement.scrollWidth<=innerWidth")
        action(page, confirm, "review")
        expect(confirm).to_have_count(0)
        if not feed:
            switch(page, "Dispatch", "operations")
        print("PASS reviewed route", width)
        page.close()
    browser.close()
