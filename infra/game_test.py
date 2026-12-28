"""Check the approved player graph on both sides of the responsive breakpoint."""
import json
import os
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

base = os.getenv("BROWSER_TEST_URL", "http://127.0.0.1:3000").rstrip("/")
capture = os.getenv("GAME_EVIDENCE_DIR")
screens = json.loads((Path(__file__).parents[1] / "apps/web/src/app/play/scenes.json").read_text(encoding="utf-8"))
edges = {(int(n), a["to"]) for n, scene in screens.items() for a in scene["actions"]}
assert len(screens) == 38 and len(edges) == 73
# Every adjacent pair below is a required directed transition. Revisit the farm
# with a different decision, and verify that neither branch contaminates a replay.
paths = [
    [1, 2, 3, 14, 3, 4, 15, 4, 18, 2, 3, 4, 18, 1],
    [1, 2, 3, 4, 18, 4, 5, 6, 13, 6, 16, 6, 16, 7, 20, 7, 8,
     29, 8, 28, 8, 27, 8, 17, 9, 10, 21, 10, 11, 12, 38, 1],
    [1, 23, 1, 23, 24, 1, 25, 1, 25, 26, 1, 19, 30, 19, 1, 19, 30, 1],
    [1, 31, 1, 31, 32, 35, 32, 33, 32, 35, 37, 33, 37, 33, 34, 33, 17, 9, 10, 21, 22, 1],
    [1, 31, 32, 35, 34, 36, 34, 10, 11, 12, 38, 31, 32, 8, 27, 10, 11, 12, 1],
    [1, 31, 32, 8, 28, 10, 11, 12, 1],
]
assert {(a, b) for path in paths for a, b in zip(path, path[1:])} == edges


def test(browser, width, height):
    page = browser.new_page(viewport={"width": width, "height": height}, reduced_motion="reduce")
    errors, seen, traversed = [], set(), set()
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.on("console", lambda m: errors.append(m.text[:260]) if m.type in ("error", "warning") else None)
    page.on("response", lambda r: errors.append((r.status, r.url)) if r.status >= 400 else None)
    page.on("request", lambda r: errors.append(r.url) if "/api/" in r.url or r.method != "GET" else None)
    page.goto(base + "/play?mode=guided", wait_until="networkidle")
    page.set_default_timeout(8000)
    assert page.url.endswith("/play?mode=guided") and "SaveEveryBite" in page.title()
    assert not page.locator("nextjs-portal").count()
    for path in paths:
        for i, n in enumerate(path):
            scene = screens[str(n)]
            view = page.locator(f'[data-scene="{n}"]')
            expect(view.locator("h1")).to_have_text(scene["title"])
            if n not in seen:
                seen.add(n)
                expect(page.locator('a[href*="/live"], audio')).to_have_count(0)
                if n in (19, 30):
                    expect(view.locator(".game-reply")).to_contain_text("الثلاجة" if n==30 else "fridge")
                    expect(view.locator(".agent-message")).to_contain_text("22 kg")
                    if n==30:
                        expect(view.locator(".game-reply p")).to_have_attribute("dir","rtl")
                assert view.locator(".game-choice").count() == len(scene["actions"])
                for a in scene["actions"]:
                    button = view.locator(f'button[data-to="{a["to"]}"]')
                    expect(button).to_contain_text(a["label"])
                    expect(button).to_be_enabled()
                problems = page.evaluate("""async () => {
                  await document.fonts.ready;
                  const root = document.querySelector('.decision-panel');
                  const issues = [];
                  if (document.documentElement.scrollWidth > innerWidth) issues.push('page width');
                  const box = root.getBoundingClientRect();
                  const children = [...root.children].sort((a,b)=>a.offsetTop-b.offsetTop);
                  let prev = box.top;
                  for (const el of children) {
                    const r=el.getBoundingClientRect();
                    if(r.top < prev-1 || r.bottom > box.bottom+1 || r.right > box.right+1 ||
                       el.scrollWidth > el.clientWidth+1 ||
                       (el.matches('button') && el.scrollHeight > el.clientHeight+1))
                      issues.push(el.textContent.slice(0,34));
                    prev=r.bottom;
                  }
                  for (const img of document.querySelectorAll('.game-layout image, .game-layout img')) {
                    const src=img.getAttribute('href') || img.src;
                    const test = new Image(); test.src=src;
                    await test.decode();
                    if (!test.naturalWidth || !img.getBoundingClientRect().width) issues.push(src);
                  }
                  return issues;
                }""")
                assert not problems, (width, n, problems)
                if capture:
                    page.screenshot(path=f"{capture}/{width}-{n:02d}.png", full_page=True, animations="disabled")
            if n == 12:
                previous = path[:i]
                route = ("A · 10 kg / C · 20 kg" if 27 in previous and 17 not in previous else
                         "A · 22 kg / C · 8 kg" if 28 in previous and 17 not in previous else
                         "B · 16 kg / C · 14 kg")
                expect(view.locator(".game-ledger")).to_contain_text(route)
            if n == 38:
                expect(view.locator(".game-score")).to_contain_text("50 / 50 kg")
                expect(view.locator(".game-score")).to_contain_text("75 meal equivalents")
            if i + 1 < len(path):
                to = path[i+1]
                view.locator(f'button[data-to="{to}"]').click()
                traversed.add((n,to))
    assert len(seen) == 38 and traversed == edges
    if width < 780:
        page.get_by_role("button", name="Enlarge scene").click()
        expect(page.get_by_role("dialog")).to_be_visible()
        page.keyboard.press("Escape")
        expect(page.get_by_role("dialog")).not_to_be_visible()
    page.goto(base + "/play?mode=replay", wait_until="networkidle")
    page.get_by_role("button", name="Start scripted replay").focus()
    page.keyboard.press("Enter")
    expect(page.locator('[data-scene="32"]')).to_be_visible()
    page.go_back()
    expect(page.locator('[data-scene="31"]')).to_be_visible()
    page.go_forward()
    expect(page.locator('[data-scene="32"]')).to_be_visible()
    assert not errors, errors[:4]
    print(f"Agentic Rescue {width}: {len(seen)} scenes, {len(traversed)} transitions passed", flush=True)
    page.close()


with sync_playwright() as pw:
    chromium = pw.chromium.launch()
    test(chromium, 1440, 900)
    test(chromium, 390, 844)
    chromium.close()
