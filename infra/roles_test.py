"""Route visibility on all seven roles. Skip external maps during the matrix."""
import os
from playwright.sync_api import sync_playwright, expect

base = os.getenv("BROWSER_TEST_URL","http://127.0.0.1:3000").rstrip("/")
allow = {
    "intake":{"admin","chef"},
    "approvals":{"admin","supervisor"},
    "dispatch":{"admin","operations","courier"},
    "messages":{"admin","operations","recipient"},
    "network":{"admin","operations"},
    "esg":{"admin","supervisor","analyst"},
    "reports":{"admin","operations","analyst","supervisor"}
}

with sync_playwright() as pw:
    browser = pw.chromium.launch()
    page = browser.new_page(viewport={"width":390,"height":844})
    page.route("**/api/maps/**",lambda route: route.fulfill(status=204))
    page.route("**/tile.openstreetmap.org/**",lambda route: route.abort())
    errors=[]
    page.on("pageerror",lambda error: errors.append(str(error)))
    expect.set_options(timeout=20000)
    page.goto(base+"?dashboard=1")
    expect(page.get_by_role("button",name="Exit practice")).to_be_visible()
    page.get_by_role("button",name="Toggle theme").click()
    for role in ["admin","chef","supervisor","operations","recipient","courier","analyst"]:
        page.goto(base)
        page.locator("#demo-role-select").select_option(role)
        expect(page.locator("#demo-role-select")).to_have_value(role)
        for route,allowed in allow.items():
            page.goto(base+"/"+route,wait_until="domcontentloaded")
            expect(page.locator("#demo-role-select")).to_have_value(role)
            if role in allowed:
                expect(page.locator("#workspace-content > fieldset")).to_be_visible()
                expect(page.locator("#workspace-content h1")).to_have_count(1)
            else:
                expect(page.get_by_text("Unavailable for this role")).to_be_visible()
                expect(page.locator("#workspace-content fieldset")).to_have_count(0)
            assert page.evaluate("document.documentElement.scrollWidth<=innerWidth"),(role,route)
        print("PASS routes",role)
    assert not errors,errors
    browser.close()
