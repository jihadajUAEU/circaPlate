"""Simulate an opt-in donation partner and bilingual kitchen assessments locally."""

from workspace_checks import action, base, expect, switch, sync_playwright

with sync_playwright() as pw:
    browser = pw.chromium.launch()
    p = browser.new_page()
    p.goto(base + "/network")
    p.locator("article").filter(has_text="Shelter C").get_by_role(
        "button", name="Edit"
    ).click()
    p.get_by_text("Dietary & allergen exclusions", exact=True).click()
    policy = p.get_by_label("Dietary policy")
    expect(policy).to_have_value("verified")
    policy.select_option("compatible")
    p.get_by_label("Vegetarian only").check()
    action(p, p.get_by_role("button", name="Update Partner"), "partner")
    expect(p.locator("article").filter(has_text="Shelter C")).to_contain_text(
        "Halal-compatible"
    )
    p.close()
    for width, lang in [(390, "ar"), (1440, "en")]:
        p = browser.new_page(viewport={"width": width, "height": 900})
        errors = []
        p.on("pageerror", lambda e: errors.append(str(e)))
        p.goto(base + "/intake?lang=" + lang)

        def field(key):
            return p.locator('[data-field="' + key + '"]')

        field("name").fill("تفاح" if lang == "ar" else "Whole apples")
        field("category").select_option("produce")
        field("grams").fill("2")
        note = p.locator(".diet-note")
        match = p.locator(".match-hint")
        compatible = (
            "نباتي ومتوافق" if lang == "ar" else "Vegetarian and halal-compatible"
        )
        expect(note).to_contain_text(compatible)
        expect(match).to_contain_text(
            "جهات محتملة" if lang == "ar" else "Potential matches"
        )
        expect(note.locator("select")).to_have_count(0)
        field("allergens").select_option("unknown")
        expect(match).to_contain_text("الحلال" if lang=="ar" else "Halal confirmation")
        expect(note).not_to_contain_text(compatible)
        field("allergens").select_option("none")
        expect(note).to_contain_text(compatible)
        field("name").fill("مكعبات البطيخ" if lang == "ar" else "Watermelon cubes")
        expect(match).to_contain_text(
            "أكّد التحضير" if lang == "ar" else "Confirm preparation"
        )
        note.locator("select").select_option("added")
        expect(note).not_to_contain_text(compatible)
        expect(match).to_contain_text(
            "الحلال" if lang == "ar" else "Halal confirmation"
        )
        note.locator("select").select_option("plain")
        expect(note).to_contain_text(compatible)
        assert p.evaluate("document.documentElement.scrollWidth<=innerWidth")
        if lang == "en":
            expect(p.get_by_label("Verified halal")).not_to_be_checked()
            field("temp").fill("4")
            field("hours").fill("1")
            field("packaging").select_option("covered")
            field("expired").select_option("no")
            p.locator("#global-verify-check").check()
            action(p, p.get_by_role("button", name="Submit surplus"), "submit")
            switch(p, "Food Safety", "supervisor")
            expect(note).to_contain_text(compatible)
            action(
                p, p.get_by_role("button", name="Approve & Dispatch"), "agent_review"
            )
            expect(p.locator(".handover")).to_contain_text("Shelter C")
        assert not errors, errors
        print("PASS dietary", width, lang)
        p.close()
    browser.close()
