"""Exercise the browser and reconcile actual downloads with the Python control."""
import argparse
import json
from pathlib import Path
from tempfile import TemporaryDirectory

from playwright.sync_api import expect, sync_playwright
from verify import verify


def run(page, url):
    if url.startswith("http"):
        # Reproduce opening the model panel before the case data arrives.
        page.route("**/case.json", lambda route: (
            expect(page.locator("#score")).to_be_disabled(),
            page.locator("#lab summary").click(), route.continue_()
        ))
        page.goto(url, wait_until="domcontentloaded")
        expect(page.locator("#read")).to_be_visible()
        page.unroute("**/case.json")
    else:
        page.goto(url)
        page.locator("#lab summary").click()
    page.locator("#challenge-list > summary").click()
    page.locator("#score").click()
    expect(page.locator("#examples details")).to_have_count(16)
    expect(page.locator("#scorecard")).to_contain_text("0 unsafe referrals")
    page.locator("#challenge-list > summary").click()
    expect(page.locator("#phrase")).to_be_visible()
    expect(page.locator("#prediction")).to_contain_text("wrong")
    page.locator("#phrase").fill("Is INV-9010 correct?")
    expect(page.locator("#prediction")).to_contain_text("Query")
    for case in ("future", "reversed", "other", "mixed", "confirmed"):
        page.locator("#challenge").select_option(case)
        expect(page.locator("#challenge-result")).to_contain_text(
            "for approval" if case == "confirmed" else "Hold the allocation")
    page.locator("#lab summary").click()
    for route in ("standard", "stale", "negation"):
        page.locator("#reset").click()
        page.locator("#scenario").select_option(route)
        page.locator("#read").click()
        expect(page.locator("#decision")).to_contain_text("never" if route == "negation" else "have settled")
        page.locator("#compare").click()
        page.locator("#approve").click()
        expect(page.get_by_role("alert")).to_contain_text("Choose a match")
        page.locator("#selection").select_option("0")
        page.locator("#approve").click()
        expect(page.get_by_role("alert")).to_contain_text("disputed")
        page.locator("#selection").select_option("1")
        page.locator("#approve").click()
        if route == "standard":
            for _ in range(2):
                page.locator("#replay").click()
                expect(page.get_by_role("status")).to_contain_text("Duplicate blocked")
        else:
            expect(page.locator("#decision")).to_contain_text(
                "Credit already used" if route == "stale" else "model missed")
        if route == "negation":
            page.locator("#refer").click()
            expect(page.locator("#decision")).to_contain_text("CN-8041")
        page.locator("#records summary").click()
        expect(page.locator("tfoot")).to_contain_text("£9,150" if route == "stale" else "£8,800")
        page.locator("#log summary").click()
        with page.expect_download() as download:
            page.locator("#export").click()
        with TemporaryDirectory() as tmp:
            dest = Path(tmp) / "result.json"
            download.value.save_as(dest)
            report = json.loads(dest.read_text(encoding="utf-8"))
        if route == "negation":
            assert report["reminders"] == "paused" and not report["ledger"]
            assert "Credit controller" in report["resolution"]
        verify(report, route)
        assert len(report["events"]) >= 5
        page.locator("#prompts summary").click()
        for button in ("#explain", "#verify"):
            page.locator(button).click()
            expect(page.locator("#notice")).to_contain_text("Copied")
            text = page.evaluate("navigator.clipboard.readText()")
            assert json.loads(text[text.index("{"):]) == report
        page.keyboard.press("Escape")
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
        print(route, "reconciled", page.viewport_size["width"])


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("url", nargs="?", default="http://127.0.0.1:8000/demos/receipt-review/")
    args = parser.parse_args()
    with sync_playwright() as driver:
        browser = driver.chromium.launch()
        for width in (1280, 375):
            ctx = browser.new_context(viewport={"width": width, "height": 820},
                                      permissions=["clipboard-read", "clipboard-write"])
            page = ctx.new_page()
            errors = []
            page.on("pageerror", lambda e: errors.append(str(e)))
            run(page, args.url)
            assert not errors, errors
            ctx.close()
        browser.close()
