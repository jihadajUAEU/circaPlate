"""Exercise simulation isolation, role boundaries and reports without external AI."""
import os
import uuid
from playwright.sync_api import sync_playwright, expect

base = os.getenv("BROWSER_TEST_URL", "http://127.0.0.1:3000").rstrip("/")
evidence = os.getenv("BROWSER_EVIDENCE_DIR")


def button(name):
    return page.get_by_role("button", name=name, exact=True)


def shot(name):
    assert page.evaluate("document.documentElement.scrollWidth<=innerWidth"), name
    if evidence:
        page.screenshot(path=f"{evidence}/{width}-{name}.jpg")


with sync_playwright() as pw:
    browser = pw.chromium.launch()
    expect.set_options(timeout=20000)
    for width in [1440, 390]:
        page = browser.new_page(viewport={"width":width, "height":900})
        errors = []
        page.on("pageerror", lambda error: errors.append(str(error)))
        page.goto(base+"/live?scenario=hotel")
        dialog = page.locator(".tour")
        expect(dialog).to_be_visible()
        if width == 1440:
            page.set_viewport_size({"width":1366,"height":768})
            button("Presentation mode").click()
            expect(button("Exit presentation")).to_be_visible()
            for i in range(3):
                button("Next step").click()
            button("Simulate charity shelter A filling up").click()
            expect(dialog).to_contain_text("Matching Agent found space")
            shot("replan")
            for selector in [".sample-chat",".route-board p"]:
                page.locator(selector).scroll_into_view_if_needed()
                bounds = page.locator(selector).bounding_box()
                assert bounds["y"]+bounds["height"] <= 768, bounds
            button("Exit presentation").click()
        button("Play automatically").click()
        expect(button("Download impact PDF")).to_be_visible(timeout=95000)
        expect(dialog).to_contain_text("38 / 42 kg")
        shot("tour")
        with page.expect_download() as result:
            button("Download impact PDF").click()
        assert result.value.path().read_bytes().startswith(b"%PDF")
        expect(dialog).to_contain_text("90.5%")
        button("Review held dairy").click()
        expect(button("Confirm processor receipt")).to_be_visible()
        expect(dialog).to_contain_text("38 / 42 kg")
        button("Confirm processor receipt").click()
        expect(dialog).to_contain_text("42 / 42 kg")
        expect(dialog).to_contain_text("75 meal equivalents")
        expect(dialog).to_contain_text("100.0%")
        shot("processor")
        with page.expect_popup() as dashboard:
            button("View this rescue in dashboard").click()
        detail = dashboard.value
        expect(detail.locator(".receipt").first).to_contain_text("75 meal equivalents")
        expect(detail.locator(".receipt").first).to_contain_text("42 of 42 kg")
        detail.close()
        button("Try live AI").click()
        expect(page.get_by_label("Voice memo")).to_be_visible()
        shot("preview")
        assert not errors, errors
        page.close()
    page = browser.new_page(viewport={"width":1366,"height":768})
    width = 1366
    page.goto(base+"/live")
    for i in range(12):
        button({3:"Simulate charity shelter A filling up",8:"Approve simulated transfer"}.get(i,"Next step")).click()
        expect(page.locator(".tour-log>div")).to_have_count(i+1)
        if i >= 7:
            confirmed = [38,38,46,46,50][i-7]
            expect(page.locator(".tour-metrics")).to_contain_text(f"{confirmed} / 50 kg")
            shot(f"checkpoint-{i+1}")
    expect(page.locator(".rescue-result")).to_contain_text("5 receipts")
    expect(page.locator(".rescue-result")).to_contain_text("75 meal equivalents")
    with page.expect_popup() as dashboard:
        button("View this rescue in dashboard").click()
    expect(dashboard.value.locator(".receipt").first).to_contain_text("Animal feed 8 kg")
    page.goto(base+"/live?scenario=farm")
    expect(page.locator(".opening")).to_contain_text("farm")
    button("Next step").click()
    button("Decline and hold").click()
    expect(page.locator(".tour-metrics")).to_contain_text("0 / 8 kg")
    button("Approve separate compost review").click()
    button("Next step").click()
    expect(page.locator(".rescue-result")).to_contain_text("8 kg compost")
    expect(page.locator(".rescue-result")).to_contain_text("0 meal equivalents")
    expect(page.locator(".rescue-result")).to_contain_text("1 receipt ·")
    print("PASS championship and separate farm review")
    # History belongs to an explicit playback ledger. Never seed the seven-role workspace.
    token = str(uuid.uuid4())
    shared = {"X-Demo":token}
    playback = {**shared, "X-Demo-Role":"demo"}
    def snapshot(headers):
        response = page.request.get(base+"/api/workspace",headers=headers)
        assert response.ok, response.text()
        return response.json()
    before = snapshot(shared)
    response = page.request.post(base+"/api/actions",headers=playback,data={
        "action":"walkthrough","step":"practice","version":0,"request":str(uuid.uuid4())})
    assert response.ok, response.text()
    history = [b for b in snapshot(playback)["batches"] if b.get("illustration") is not None]
    assert len(history) == len({b["illustration"] for b in history}) == 24
    assert sum(b["metrics"]["received"] for b in history) == 295000
    for route, count in (("donated",11),("sold",5),("recycled",4),("feed",4)):
        assert sum(bool(b["metrics"][route]) for b in history) == count
    farm = next(b for b in history if b["metrics"]["feed"] and b["metrics"]["received"]==17000)
    report = page.request.get(base+"/api/report/"+farm["id"],headers=playback)
    assert report.ok and report.body().startswith(b"%PDF")
    assert snapshot(shared)["version"] == before["version"]
    assert page.evaluate("""async()=>{const img=new Image();img.src='/rescue-foods.webp';
        await img.decode();return img.naturalWidth===1024 && img.naturalHeight===1536}""")
    print("PASS isolated illustrated history and PDF")
    browser.close()
