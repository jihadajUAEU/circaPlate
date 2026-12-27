"""Send an offer back to its kitchen and require fresh sign-off."""

from workspace_checks import action, base, expect, submit_food, switch, sync_playwright

with sync_playwright() as pw:
    browser = pw.chromium.launch()
    page = browser.new_page(viewport={"width": 390, "height": 844})
    page.goto(base + "/intake")
    name = submit_food(page)
    case_url = page.url
    page.get_by_text("Manual lot decisions", exact=False).click()
    send = page.get_by_role("button", name="Return to kitchen")
    expect(send).to_be_disabled()
    note = "Check weight again"
    page.get_by_label("Supervisor note").fill(note)
    action(page, send, "return")
    switch(page, "Kitchen", "chef")
    expect(page.locator(".attention").first).to_contain_text(note)
    page.get_by_role("button", name="1. " + name).click()
    expect(page.locator('[data-field="name"]')).to_have_value(name)
    page.locator('[data-field="grams"]').fill("3")
    check = page.locator("#global-verify-check")
    expect(check).not_to_be_checked()
    check.check()
    page.get_by_role("button", name="Review changes").click()
    expect(page.get_by_role("dialog")).to_contain_text("3 kg")
    action(page, page.get_by_role("button", name="Resubmit"), "correct")
    switch(page, "Food Safety", "supervisor")
    expect(page).to_have_url(case_url)
    expect(page.locator("main")).to_contain_text("3 kg")
    expect(page.get_by_role("button", name="Approve & Dispatch")).to_be_enabled()
    browser.close()
    print("PASS kitchen correction, re-verification and review")
