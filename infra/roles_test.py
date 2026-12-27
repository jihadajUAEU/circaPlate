"""Route visibility on all seven roles. Skip external maps during the matrix."""

import os
from playwright.sync_api import sync_playwright, expect

base = os.getenv("BROWSER_TEST_URL", "http://127.0.0.1:3000").rstrip("/")
allow = {
    "rescues": {
        "control",
        "chef",
        "supervisor",
        "operations",
        "recipient",
        "courier",
        "analyst",
    },
    "approvals": {"supervisor"},
    "dispatch": {"operations", "courier"},
    "messages": {"operations", "recipient"},
    "network": {"control"},
    "settings": {"control", "supervisor"},
    "esg": {"control", "supervisor", "analyst"},
    "reports": {"control", "analyst", "supervisor"},
}

with sync_playwright() as pw:
    browser = pw.chromium.launch()
    page = browser.new_page(viewport={"width": 390, "height": 844})
    page.route("**/api/maps/**", lambda route: route.fulfill(status=204))
    page.route("**/tile.openstreetmap.org/**", lambda route: route.abort())
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    expect.set_options(timeout=20000)
    page.goto(base + "?dashboard=1")
    picker = page.locator("header select.role-select").first
    expect(picker).to_have_value("control")
    expect(picker.locator("option")).to_have_count(7)
    for role in [
        "control",
        "chef",
        "supervisor",
        "operations",
        "recipient",
        "courier",
        "analyst",
    ]:
        page.goto(base)
        picker.select_option(role)
        expect(picker).to_have_value(role)
        for route, allowed in allow.items():
            page.goto(base + "/" + route, wait_until="domcontentloaded")
            expect(picker).to_have_value(role)
            if role in allowed:
                expect(page.locator("#workspace-content > fieldset")).to_be_visible()
                expect(page.locator("#workspace-content h1").first).to_be_visible()
            else:
                expect(page.get_by_text("Unavailable for this role")).to_be_visible()
                expect(
                    page.locator("#workspace-content form, #workspace-content table")
                ).to_have_count(0)
            assert page.evaluate("document.documentElement.scrollWidth<=innerWidth"), (
                role,
                route,
            )
        # A direct intake link switches to the kitchen persona.
        page.goto(base + "/intake")
        expect(picker).to_have_value("chef")
        expect(page.locator(".intake-wrap form:visible")).to_be_visible()
        print("PASS routes", role, flush=True)
    assert not errors, errors
    browser.close()
