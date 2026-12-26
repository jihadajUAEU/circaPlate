"""Exercise a fresh demo workspace through the Next.js UI at two widths."""
import os
import traceback
import sys
from playwright.sync_api import sync_playwright, expect

def annotate(kind, exc, tb):
    if os.getenv("GITHUB_ACTIONS"):
        line = next((f.lineno for f in reversed(traceback.extract_tb(tb)) if f.filename == __file__),0)
        with open("browser-check.txt","w") as log:
            print(width,line,kind.__name__,str(exc)[:1000],file=log)
        with open(os.environ["GITHUB_OUTPUT"],"a") as out:
            print(f"diagnostic=browser-{width}-line-{line}-{kind.__name__}",file=out)
        print("::error::"+str(exc)[:1000].replace("%","%25").replace("\n","%0A").replace("\r","%0D"))
    sys.__excepthook__(kind, exc, tb)


sys.excepthook = annotate
width=0
base = os.environ.get("BROWSER_TEST_URL", "http://127.0.0.1:3000").rstrip("/")
evidence = os.environ.get("BROWSER_EVIDENCE_DIR")


def capture(name):
    if evidence:
        page.screenshot(path=os.path.join(evidence, f"{width}-{name}.png"), full_page=True)


def check_width():
    size = page.evaluate("document.documentElement.scrollWidth")
    assert size <= width, f"{page.url}: content width {size} exceeds {width}"


def button(name):
    return page.get_by_role("button", name=name, exact=True)


with sync_playwright() as p:
    browser = p.chromium.launch()
    for width in [1440, 390]:
        page = browser.new_page(viewport={"width": width, "height": 900})
        errors = []
        page.on("pageerror", lambda exc: errors.append(str(exc)))
        page.set_default_timeout(15000)
        expect.set_options(timeout=15000)
        page.goto(base+"?blank=1")
        expect(page.locator("header .mode")).to_have_text("Demo")
        page.get_by_role("link", name="Try a sample", exact=True).click()
        page.get_by_role("button", name="Advanced", exact=True).click()
        expect(page.get_by_label("Kitchen", exact=True)).to_have_value("kitchen-creekside")
        # Exercise the constrained case with the kitchen's saved AED 65 limit.
        # The championship sample itself now funds the full reroute.
        kitchen = page.get_by_label("Kitchen", exact=True)
        page.locator(".kitchen-details summary").click()
        kitchen.select_option("custom")
        kitchen.select_option("kitchen-creekside")
        expect(page.locator(".kitchen-details")).to_contain_text("AED 65")
        expect(page.get_by_label("Weight (kg)").first).to_have_value("38")
        expect(page.locator("#lot-0")).not_to_have_attribute("open", "")
        temp = page.locator("#temp-1")
        expect(temp).to_have_value("")
        temp.fill("4.2")
        slider = page.locator("#lot-1").get_by_role("slider").first
        expect(slider).to_have_attribute("aria-valuenow", "4.2")
        slider.press("ArrowRight")
        expect(temp).to_have_value("4.3")
        held = page.locator("#hours-1")
        held.fill("8.5")
        expect(held).to_have_value("8.5")
        held.fill("3")
        check_width()
        capture("intake")
        temp.fill("")
        button("Submit rescue").click()
        expect(page.locator(".submitted")).to_contain_text("Rescue submitted")
        button("View rescue").click()
        expect(page.get_by_label("Vegetable rice", exact=True)).to_be_visible()
        page.goto(base + "/approvals")
        approval = page.locator(".approval-table tbody tr").filter(has_text="Dairy sauce")
        expect(approval).to_contain_text("1 blocked")
        expect(approval.locator(".food-thumb")).to_be_visible()
        expect(approval.locator('img[src="/demo-rice.jpg"]')).to_have_count(0)
        check_width()
        capture("approvals")
        approval.get_by_role("link", name="Review lots").click()
        expect(page.locator(".review-count")).to_contain_text("0 / 2")
        page.get_by_label("Vegetable rice", exact=True).select_option("release")
        expect(page.locator(".review-count")).to_contain_text("1 / 2")
        expect(page.get_by_label("Dairy sauce", exact=True).locator("option[value=release]")).to_have_count(0)
        page.get_by_label("Dairy sauce", exact=True).select_option("reject")
        page.get_by_label("Supervisor log / note").fill("TEST-101")
        button("Confirm decisions").click()
        page.locator(".route").filter(has_text="Shelter A").get_by_role(
            "button", name="No space", exact=True).click()
        expect(page.get_by_text("Partly allocated", exact=True)).to_be_visible()
        page.reload()
        expect(page.get_by_text("Partly allocated", exact=True)).to_be_visible()
        expect(page.get_by_text("8 kg unassigned")).to_be_visible()
        expect(page.get_by_text("AED 5", exact=True)).to_be_visible()
        expect(button("Document unplaced balance")).to_have_count(0)
        check_width()
        timeline = page.locator(".agent-history")
        timeline.locator("summary").click()
        expect(timeline).to_contain_text("Supervisor review")
        expect(timeline).to_contain_text("Matching Agent · revised route")
        expect(timeline).to_contain_text("8 kg unplaced")
        check_width()
        capture("timeline")
        timeline.locator("summary").click()
        capture("replan")
        page.get_by_text("Review options", exact=True).click()
        expect(page.get_by_role("dialog",name="Route options")).to_contain_text("Receiving capacity")
        if evidence:
            page.screenshot(path=os.path.join(evidence, f"{width}-route-options.png"))
        button("Replan").click()
        page.get_by_role("dialog").get_by_role("button", name="Cancel").click()
        case_url = page.url
        dialog = page.get_by_role("dialog")
        for shelter in ["Shelter B", "Shelter C"]:
            route = page.locator(".route").filter(has_text=shelter)
            route.get_by_role("button", name="Accept", exact=True).click()
            button("Record booking").click()
            dialog.get_by_label("Carrier confirmation reference").fill("TEST-" + shelter[-1])
            dialog.get_by_role("button", name="Save booking").click()
            button("Show QR").click()
            expect(dialog.get_by_alt_text("Handoff QR code")).to_be_visible()
            if shelter == "Shelter B":
                page.keyboard.press("Escape")
                button("Confirm pickup").click()
                expect(button("Confirm receipt")).to_be_visible()
                route.get_by_label("Weight (kg)").fill("15")
                button("Confirm receipt").click()
                button("Reconcile").click()
                expect(dialog.get_by_text("Reconcile 1 kg")).to_be_visible()
                dialog.get_by_role("combobox").select_option("spill")
                dialog.get_by_label("Account for the missing weight").fill("1 kg lost in transit")
                if evidence:
                    page.screenshot(path=os.path.join(evidence, f"{width}-mismatch.png"))
                dialog.get_by_role("button", name="Confirm 15 kg received").click()
            else:
                for action in ["Confirm pickup", "Confirm receipt"]:
                    if action == "Confirm receipt":
                        button("Show QR").click()
                    dialog.get_by_role("link", name="Open handoff screen").click()
                    expect(page.get_by_role("heading", name="Handoff", exact=True)).to_be_visible()
                    button(action).click()
                    expect(page.get_by_text("Handoff recorded")).to_be_visible()
                    page.goto(case_url)
            expect(route.get_by_text("Received", exact=True)).to_be_visible()

        page.goto(base + "/dispatch")
        page.get_by_role("link").filter(has_text="Creekside banquet kitchen").first.click()
        expect(page).to_have_url(case_url)
        button("Document unplaced balance").click()
        dialog.get_by_role("combobox").select_option("retained")
        dialog.get_by_label("Disposal or retention record").fill("8 kg retained by kitchen")
        dialog.get_by_role("button", name="Confirm", exact=True).click()
        expect(page.get_by_text("Completed", exact=True)).to_be_visible()
        expect(page.get_by_text("Confirmed receipts: 29 kg")).to_be_visible()
        # Verify each route in the decision view after reconciliation.
        decisions = page.locator(".case-head .decisions")
        expect(decisions.get_by_text("Received", exact=False)).to_have_count(2)
        expect(decisions.get_by_text("Excluded", exact=True)).to_be_visible()
        capture("completed")
        page.goto(base + "/reports")
        for label in ["29 of 42 kg", "13 kg without receipt", "Retained by kitchen",
                      "Spillage in transit", "Excluded at review"]:
            expect(page.get_by_text(label, exact=True)).to_be_visible()
        check_width()
        capture("reports")
        with page.expect_download() as report:
            button("Download receipt report").click()
        pdf = report.value
        assert pdf.path().read_bytes().startswith(b"%PDF-")
        if evidence:
            pdf.save_as(os.path.join(evidence, f"{width}-receipt.pdf"))
        button("عربي").click()
        expect(page.locator("html")).to_have_attribute("dir", "rtl")
        check_width()
        expect(page.get_by_text("احتفظ به المطبخ")).to_be_visible()
        capture("arabic")
        for route in ["approvals", "rescues", "messages", "reports", "settings", "esg", "dispatch", "network"]:
            page.goto(f"{base}/{route}")
            expect(page.locator("fieldset")).to_be_visible()
            expect(page.locator(".alert")).to_have_count(0)
        page.goto(base)
        button("EN").click()
        expect(page.locator(".stats").get_by_text("69.0%", exact=True).filter(visible=True)).to_be_visible()
        check_width()
        if width == 390:
            expect(page.locator(".compact-ledger").get_by_text("Completed")).to_be_visible()
            expect(page.locator(".desktop-ledger")).not_to_be_visible()
        capture("overview")
        assert not errors, errors
        print(f"PASS {width}px: {case_url}, 29 kg received, 69.0% diversion")
        page.close()
    browser.close()
