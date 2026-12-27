"""Playwright helpers for shared prototype tests."""

from playwright.sync_api import sync_playwright, expect
import time, os
from urllib.parse import urlsplit

base = os.environ.get("BROWSER_TEST_URL", "http://127.0.0.1:3000").rstrip("/")
if urlsplit(base).hostname not in ("127.0.0.1", "localhost"):
    raise RuntimeError(
        "Run only against a disposable local SHARED_PROTOTYPE=1 workspace"
    )


def switch(page, label, role):
    page.locator(".handover button").filter(has_text=label).first.click()
    expect(page.locator("header select").first).to_have_value(role)


def action(page, button, expected):
    with page.expect_response(lambda r: r.url.endswith("/api/actions")) as result:
        button.click()
    response = result.value
    assert response.request.post_data_json["action"] == expected
    assert response.ok, response.text()
    return response.json()


def submit_food(p, category="prepared_meals"):
    name = "Sample " + category + str(time.time_ns())
    submit = p.locator(".intake-wrap form button[type=submit]").first
    submit.click()

    def field(name):
        return p.locator('[data-field="' + name + '"]').first

    expect(field("name")).to_be_focused()
    if category == "produce":
        p.get_by_role("button", name="Animal feed", exact=True).click()
        field("contamination").select_option("none")
    field("name").fill(name)
    field("category").select_option(category)
    field("grams").fill("4")
    field("temp").fill("4" if category == "produce" else "66")
    field("hours").fill("1")
    field("packaging").select_option("covered")
    field("expired").select_option("no")
    if category != "produce":
        p.get_by_label("Verified halal").check()
    field("allergens").select_option("none")
    expect(p.locator("#global-verify-check")).not_to_be_checked()
    submit.click()
    expect(p.locator("#global-verify-check")).to_be_focused()
    p.locator("#global-verify-check").check()
    result = action(p, submit, "submit")
    expect(p).to_have_url(base + "/rescues/" + result["id"])
    switch(p, "Food Safety", "supervisor")
    return name
