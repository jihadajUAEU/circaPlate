from playwright.sync_api import sync_playwright, expect
import time
from workspace_checks import base, action

with sync_playwright() as pw:
    b = pw.chromium.launch()
    for width, lang in [(1440, "en"), (390, "ar")]:
        p = b.new_page(viewport={"width": width, "height": 900})
        p.set_default_timeout(20000)
        for i, tab in enumerate(["farms", "compost"]):
            p.goto(base + "/settings?tab=" + tab + "&lang=" + lang)
            expect(p.locator(".site-review").first).to_be_visible()
            assert p.locator(".site-review").count() >= 10
            assert p.locator(".page-head button").count() == 3
            assert not p.locator('option[value="admin"]').count()
            assert p.evaluate("document.documentElement.scrollWidth-innerWidth") <= 1
            print(width, tab, p.locator(".site-review").count(), flush=True)
            p.locator("section:visible .bar .button").first.click()
            f = p.locator(".facility-form")
            expect(f).to_be_visible()
            assert p.evaluate("document.documentElement.scrollWidth-innerWidth") <= 1
            if width == 390:
                continue
            name = "Sample " + tab + str(time.time_ns())
            for k, v in dict(
                name=name,
                registration=name,
                contact="Test person",
                phone=f"+97150{i}" + str(time.time_ns())[-6:],
                address="Demo UAE",
                capacity="60",
            ).items():
                f.locator("[name=" + k + "]").fill(v)
            f.locator('input[step="any"]').first.fill("25")
            f.locator('input[step="any"]').last.fill("55")
            f.locator('[name="origin"]').select_option(index=1)
            if not i:
                f.locator('[name="species"]').fill("Goats")
            f.locator('[name="materials"]').first.check()
            action(p, f.locator('button[type="submit"]'), "facility")
            row = p.locator(".site-review").filter(has_text=name)
            expect(row).to_contain_text("Pending review")
            assert not row.locator("select").count()
            p.get_by_role("button", name="Switch to Food Safety").click()
            expect(p.locator("select.role-select").first).to_have_value("supervisor")
            row.locator("summary").click()
            row.locator("select").select_option("approved")
            row.locator("input").fill("Sample")
            row.locator('button[type="submit"]').click()
            expect(row.locator("summary")).to_contain_text("Available")
            p.locator("select.role-select").first.select_option("control")
            expect(p.locator(".command-panels")).to_be_visible()
            p.goto(base + "/network")
            expect(p.get_by_text(name, exact=True).first).to_be_visible()
            p.get_by_label("Partner type").select_option("farm" if not i else "compost")
            p.get_by_placeholder("Search partners…").fill(name)
            expect(p.locator("article")).to_have_count(1)
            expect(p.locator("article")).to_contain_text(name)
            print(tab, "approved and available", flush=True)
        p.close()
    b.close()
