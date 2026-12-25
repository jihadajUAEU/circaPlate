"""Check narrated paths, language switches, manual decisions and silent fallback."""
import json
import os
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

base = os.getenv("BROWSER_TEST_URL", "http://127.0.0.1:3000").rstrip("/")


def click(name):
    page.get_by_role("button", name=name, exact=True).click()


def step(name, clip):
    click(name)
    expect(page.locator("audio")).to_have_attribute("src", "/voice/en/"+clip+".mp3")
    expect(page.locator(".voice-caption")).to_be_visible()


with sync_playwright() as pw:
    browser = pw.chromium.launch()
    expect.set_options(timeout=20000)
    page = browser.new_page(viewport={"width":1366,"height":768})
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    # All languages and branch variants ship as static media. CI needs no Azure credentials.
    lines = json.loads((Path(__file__).resolve().parents[1] / "apps/web/src/components/narration.json").read_text(encoding="utf8"))
    page.goto(base+"/live")
    for lang in ("en","ar"):
        urls = [f"/voice/{lang}/{clip}.mp3" for clip in lines]
        durations = page.evaluate("""async urls => {
          const context = new OfflineAudioContext(1, 1, 24000);
          return Promise.all(urls.map(async url => {
            const response = await fetch(url);
            if (!response.ok) throw Error(url);
            const audio = await context.decodeAudioData(await response.arrayBuffer());
            if (!audio.getChannelData(0).some(n=>Math.abs(n)>0.01)) throw Error(url);
            return audio.duration;
          }));
        }""", urls)
        assert all(0 < d < 18 for d in durations), durations
    click("Narration off")
    step("Next step","circular")
    sound = page.locator("audio")
    expect(page.locator(".voice-caption")).to_have_attribute("data-speaking","true")
    click("Replay narration")
    expect(page.locator(".voice-caption")).to_have_attribute("data-speaking","true")
    click("Mute")
    assert sound.evaluate("e=>e.muted")
    click("Unmute")
    page.get_by_label("Narration volume").fill("0.4")
    assert sound.evaluate("e=>e.volume") == 0.4
    click("Play automatically")
    click("Pause")
    page.wait_for_function("document.querySelector('audio').paused")
    click("Play automatically")
    page.wait_for_function("!document.querySelector('audio').paused")
    click("Pause")
    step("Next step","safety")
    step("Next step","match")
    step("Accept 10 kg","take_ten")
    for clip in ("accept","book","pickup","all_donated"):
        step("Next step",clip)
    step("Decline and hold","feed_decline")
    step("Approve separate compost review","feed_alternative")
    step("Next step","compost_receipt")
    step("Next step","processor")
    step("Next step","all_recover")
    click("Restart")
    expect(sound).not_to_have_attribute("src","/voice/en/all_recover.mp3")
    click("عربي")
    click("الخطوة التالية")
    expect(sound).to_have_attribute("src","/voice/ar/circular.mp3")
    expect(page.locator(".voice-caption")).to_have_attribute("data-speaking","true")
    click("English")
    expect(sound).to_have_attribute("src","/voice/en/circular.mp3")
    click("Narration on")
    page.wait_for_function("document.querySelector('audio').paused")
    page.route("**/voice/**", lambda r:r.abort())
    page.goto(base+"/live?scenario=farm")
    expect(page.locator(".opening")).to_contain_text("farm")
    click("Narration off")
    page.get_by_label("Playback speed").select_option("quick")
    click("Play automatically")
    expect(page.locator(".voice-caption")).to_contain_text("Audio unavailable")
    expect(page.locator(".rescue-result")).to_contain_text("8 kg feed")
    assert not errors, errors
    print("PASS narration controls, alternative decisions, Arabic, fallback")
    browser.close()
