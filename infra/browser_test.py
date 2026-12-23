"""Exercise the actual Next.js build against a disposable SQLite ledger."""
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
with sync_playwright() as p:
    browser = p.chromium.launch()
    for width in [1440, 390]:
        page = browser.new_page(viewport={"width": width, "height": 900})
        errors = []
        page.on("pageerror", lambda exc: errors.append(str(exc)))
        page.set_default_timeout(15000)
        page.goto("http://127.0.0.1:3000")
        page.get_by_text("Try a sample banquet").click()
        expect(page.get_by_label("Kitchen", exact=True)).to_have_value("Creekside banquet kitchen")
        page.get_by_text("Submit for review").click()
        page.get_by_label("Vegetable rice").select_option("release")
        page.get_by_label("Dairy sauce").select_option("reject")
        page.get_by_label("Supervisor record or reason").fill("TEST-101")
        page.get_by_text("Confirm decisions").click()
        page.get_by_role("button",name="No space", exact=True).first.click()
        expect(page.get_by_text("Partly allocated")).to_be_visible()
        page.reload()
        expect(page.get_by_text("Partly allocated")).to_be_visible()
        page.get_by_role("button", name="Accept", exact=True).first.click()
        page.once("dialog", lambda d: d.accept("CARRIER-100"))
        page.get_by_role("button",name="Record confirmed booking").first.click()
        page.get_by_role("button",name="Show QR").first.click()
        expect(page.locator('img[alt="QR"]').first).to_be_visible()
        page.get_by_role("button",name="Confirm pickup").first.click()
        page.get_by_role("button",name="Confirm receipt").first.click()
        expect(page.get_by_text("Received", exact=True).first).to_be_visible()
        page.get_by_role("button", name="عربي").click()
        expect(page.locator("html")).to_have_attribute("dir", "rtl")
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
        for route in ["approvals", "rescues", "messages", "reports", "settings", "esg", "dispatch", "network"]:
            page.goto("http://127.0.0.1:3000/"+route)
            expect(page.locator("fieldset")).to_be_visible()
            expect(page.locator(".alert")).to_have_count(0)
        assert not errors, errors
        page.close()
    browser.close()
