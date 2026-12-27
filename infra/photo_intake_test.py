"""Exercise camera and gallery controls offline with a deterministic Vision response."""
from playwright.sync_api import sync_playwright,expect
from pathlib import Path
import os
base=os.environ.get("BROWSER_TEST_URL","http://127.0.0.1:3000")
assets=Path(__file__).resolve().parents[1]/"apps/web/public/rescue"
files=[assets/(key+".webp") for key in ("rice","veg","dairy","farm","scale","hero")]
with sync_playwright() as pw:
    b=pw.chromium.launch()
    for group in range(2):
        width=390 if group%2 else 1440
        lang="ar" if group%2 else "en"
        p=b.new_page(viewport={"width":width,"height":920})
        p.set_default_timeout(18000)
        errors=[]
        p.on("pageerror",lambda e:errors.append(str(e)))
        p.route("**/api/health",lambda r:r.fulfill(json={"extraction":True}))
        def extract(r):
            assert r.request.post_data_buffer.count(b'name="photo"')==5
            r.fulfill(json={"photo_count":5,"trays":[dict(name="Rice" if i<=2 else "Veg "+str(i),category="prepared_meals",photo_number=i,suggested_route="compost" if i==5 else "donation") for i in range(1,6)]})
        p.route("**/api/extract",extract)
        p.goto(base+"/intake?lang="+lang)
        gallery=p.locator('input[multiple]')
        capture=p.locator('input[capture]')
        strip=p.locator(".photo-strip img")
        subset=files[:5]
        expect(gallery).to_be_attached(timeout=25000)
        capture.set_input_files(subset[0])
        expect(strip).to_have_count(1)
        capture.set_input_files(subset[1])
        expect(strip).to_have_count(2)
        gallery.set_input_files([subset[1],*subset[2:]])
        expect(strip).to_have_count(5,timeout=18000)
        expect(p.locator(".photo-message")).to_be_visible()
        strip.first.click()
        expect(p.locator("dialog[open] img")).to_be_visible()
        p.keyboard.press("Escape")
        p.locator(".photo-strip button+button").last.click()
        expect(strip).to_have_count(4)
        gallery.set_input_files([subset[4],files[5]])
        expect(strip).to_have_count(5)
        expect(p.locator(".photo-message")).to_be_visible()
        p.locator(".intake-footer button").first.click()
        p.reload()
        expect(strip).to_have_count(5,timeout=15000)
        assert p.evaluate("document.documentElement.scrollWidth-innerWidth")<=1
        with p.expect_response(lambda r:r.url.endswith("/api/extract"),timeout=90000) as response:
            p.locator(".capture-tools .button").click()
        res=response.value
        data=res.json()
        assert res.ok,(res.status,data)
        cards=p.locator(".dish-review")
        expect(cards).to_have_count(len(data['trays']))
        expect(p.locator(".capture-tools .button")).to_be_disabled()
        assert p.locator('[data-field="temp"]').first.input_value()==""
        assert p.locator('[data-field="packaging"]').first.input_value()==""
        assert p.evaluate("document.documentElement.scrollWidth-innerWidth")<=1
        print(group,width,"photos",data["photo_count"],"dishes",len(data["trays"]),"sources",sorted(set(x['photo_number'] for x in data['trays'])),data.get('estimated_usd'),flush=True)
        p.locator(".duplicate-review button").last.click()
        expect(cards).to_have_count(4)
        p.locator('.intake-wrap [role="status"] button').click()
        expect(cards).to_have_count(5)
        expect(cards.last.locator('[data-field="contamination"]')).to_be_visible()
        expect(cards.last.locator('[data-field="temp"]')).to_have_count(0)
        p.locator(".duplicate-review button").first.click()
        p.locator(".review-head button").click()
        m=p.locator("dialog[open]")
        m.locator('input[type=checkbox]').first.check()
        m.locator('input[type=checkbox]').nth(1).check()
        m.locator('select').first.select_option('covered')
        m.locator('select').last.select_option('no')
        m.locator('input[type=number]').fill("1")
        m.locator('button.button').click()
        assert p.locator('[data-field="packaging"]').nth(1).input_value()=="covered"
        assert p.locator('[data-field="packaging"]').nth(2).input_value()==""
        p.locator(".intake-footer button[type=submit]").click()
        expect(p.locator('[data-field="grams"]').first).to_be_focused()
        p.locator('[data-field="grams"]').first.fill("-3")
        expect(p.locator(".dish-input.invalid")).to_have_count(1)
        p.locator('[data-field="grams"]').first.fill("2")
        expect(p.locator(".dish-input.invalid")).to_have_count(0)
        p.locator(".food-filter button").last.click()
        expect(cards).to_have_count(0)
        p.locator(".intake-footer button[type=submit]").click()
        expect(p.locator('[data-field="temp"]').first).to_be_focused()
        assert not errors,errors
        print("photo batch passed",group,flush=True)
        p.close()
    b.close()
