"""Opt-in browser test for a configured demo with vision. Use only synthetic images."""
import os
from pathlib import Path

from playwright.sync_api import expect, sync_playwright

base = os.environ["BROWSER_TEST_URL"].rstrip("/")
images = sorted(Path(os.environ["FOOD_IMAGES"]).glob("*.png"))
assert images, "Set FOOD_IMAGES to a directory containing synthetic PNGs"
evidence = Path(os.environ["BROWSER_EVIDENCE_DIR"])
evidence.mkdir(exist_ok=True, parents=True)


def run(browser, width, photo):
    page = browser.new_page(viewport={"width": width, "height": 844 if width < 500 else 900},
                            is_mobile=width < 500, has_touch=width < 500)
    errors = []
    page.on("pageerror", lambda err: errors.append(str(err)))
    page.set_default_timeout(20000)
    page.goto(base + "/intake")
    expect(page.locator("header .mode")).to_have_text("Demo")
    page.get_by_role("button", name="Advanced", exact=True).click()
    page.locator("#intake-photo").set_input_files(photo)
    page.get_by_role("button", name="Analyze & show details").click()
    page.locator(".analysis-panel, [role=alert]").first.wait_for(timeout=90000)
    prefix = f"{width}-{photo.stem}"
    page.screenshot(path=evidence / f"{prefix}-analysis.png", full_page=True)
    expect(page.locator(".analysis-panel")).to_be_visible()
    dishes = page.get_by_label("Food / Dish").all()
    assert dishes and all(field.input_value().strip() for field in dishes)
    print(prefix, [field.input_value() for field in dishes], flush=True)
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
    for weight in page.get_by_label("Weight (kg)").all():
        expect(weight).to_have_value("")
        assert weight.evaluate("el => el.validity.valueMissing")
        weight.fill("10")
    for declaration in page.get_by_label("Allergen declaration").all():
        declaration.select_option("unknown")
    # Leave physical checks unverified. A photograph must never authorize release.
    page.get_by_role("button", name="Submit rescue").click()
    page.get_by_role("button", name="View rescue").click()
    page.get_by_role("button", name="Request correction").wait_for()
    page.locator(".case-photo-card summary").click()
    image = page.locator(".case-photo-card img")
    expect(image).to_be_visible()
    expect(image).to_have_js_property("complete", True)
    assert image.evaluate("el => el.naturalWidth > 0")
    page.goto(base + "/approvals")
    thumb = page.locator(".approval-table img").first
    expect(thumb).to_be_visible()
    expect(thumb).to_have_js_property("complete", True)
    assert thumb.evaluate("el => el.naturalWidth > 0")
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
    page.screenshot(path=evidence / f"{prefix}-approval.png")
    assert not errors, errors
    print("PASS", prefix, flush=True)
    page.context.close()


with sync_playwright() as pw:
    browser = pw.chromium.launch()
    for size in (390, 1440):
        for image_file in images:
            run(browser, size, image_file)
    browser.close()
