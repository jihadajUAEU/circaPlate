"""A missing confirmation is never inferred from the dish or the photograph."""

from workspace_checks import action, base, expect, switch, sync_playwright, time

with sync_playwright() as pw:
    browser = pw.chromium.launch()
    for width in (390, 1440):
        p = browser.new_page(viewport={"width": width, "height": 930})
        errors = []
        p.on("pageerror", lambda e: errors.append(str(e)))
        p.goto(base + "/intake")

        def field(name):
            return p.locator('[data-field="' + name + '"]')

        def button(name):
            return p.get_by_role("button", name=name)

        field("name").fill("Watermelon cubes " + str(time.time_ns()))
        field("category").select_option("produce")
        field("grams").fill("4")
        field("temp").fill("4")
        field("hours").fill("1")
        field("packaging").select_option("covered")
        field("expired").select_option("no")
        field("allergens").select_option("none")
        expect(p.locator(".match-hint")).to_contain_text("Halal confirmation required")
        button("Review dietary information").click()
        expect(p.get_by_label("Verified halal")).to_be_focused()
        expect(p.get_by_label("Verified halal")).not_to_be_checked()
        p.locator("#global-verify-check").check()
        result = action(p, button("Submit surplus"), "submit")
        switch(p, "Food Safety", "supervisor")
        action(p, button("Approve & Dispatch"), "agent_review")
        switch(p, "Dispatch", "operations")
        expect(p.locator(".match-hint")).to_contain_text("Halal confirmation required")
        assert p.evaluate("document.documentElement.scrollWidth<=innerWidth")
        action(p, button("Request kitchen confirmation"), "request_rematch")
        switch(p, "Kitchen", "chef")
        button("Review dietary information").click()
        p.get_by_label("Verified halal").check()
        expect(p.locator(".match-hint")).to_contain_text("Potential matches")
        p.locator("#global-verify-check").check()
        button("Review changes").click()
        action(p, button("Resubmit"), "correct")
        switch(p, "Food Safety", "supervisor")
        expect(p).to_have_url(base + "/rescues/" + result["id"])
        action(p, button("Approve & Dispatch"), "agent_review")
        expect(button("Switch to Partner Desk").first).to_be_visible()
        assert not errors, errors
        print("PASS watermelon recovery", width)
        p.close()
    browser.close()
