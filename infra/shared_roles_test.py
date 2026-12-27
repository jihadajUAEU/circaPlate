"""Exercise all seven roles in a disposable shared workspace, including pickup and PDF receipt."""

from workspace_checks import base, submit_food, switch, sync_playwright, expect, time

with sync_playwright() as pw:
    b = pw.chromium.launch()
    for width in [390, 1440]:
        p = b.new_page(viewport={"width": width, "height": 930})
        p.set_default_timeout(16000)
        errors = []
        p.on("pageerror", lambda e: errors.append(str(e)))
        p.goto(base + "/")
        role = p.locator("select.role-select").first
        expect(role).to_have_value("control", timeout=20000)
        expect(p.locator(".command-panels")).to_be_visible()
        assert role.locator("option").count() == 7
        p.locator(".page-head button").first.click()
        dish = submit_food(p)
        case_url = p.url

        def relay(name):
            switch(
                p,
                name,
                {
                    "Partner Desk": "recipient",
                    "Dispatch": "operations",
                    "Courier": "courier",
                    "Impact Analyst": "analyst",
                }[name],
            )

        p.get_by_role("button", name="Approve & Dispatch").click()
        relay("Partner Desk")
        p.get_by_role("button", name="Accept · 4 kg").click()
        relay("Dispatch")
        p.get_by_role("button", name="Book Transport").click()
        p.get_by_label("Carrier reference").fill("TEST-" + str(time.time_ns()))
        p.get_by_role("button", name="Save booking").click()
        p.get_by_label("Assigned driver").select_option("driver-2")
        relay("Courier")
        expect(p.locator(".scope-select")).to_have_value("driver-2")
        p.get_by_role("button", name="Confirm Pickup", exact=True).click()
        relay("Partner Desk")
        p.get_by_role("button", name="Confirm Receipt · 4 kg", exact=True).click()
        relay("Impact Analyst")
        expect(p.locator(".stats")).to_be_visible()
        assert not errors, errors
        p.get_by_placeholder("Search receipts…").fill(dish)
        expect(p.locator(".collection-card")).to_have_count(1)
        report = p.locator(".collection-card a")
        href = report.get_attribute("href")
        report.click()
        expect(p).to_have_url(case_url)
        assert base + href == case_url
        expect(p.locator(".collection-card")).to_have_count(0)
        with p.expect_download(timeout=10000) as download:
            p.get_by_role("button", name="Download receipt report").click()
        assert download.value.path().read_bytes().startswith(b"%PDF")
        print("role relay passed", width, flush=True)
        p.close()
    b.close()
