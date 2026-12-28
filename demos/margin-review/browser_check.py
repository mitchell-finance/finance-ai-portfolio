"""Exercise source links, finance controls, generated papers and scenario resets."""
import argparse
from playwright.sync_api import sync_playwright, expect


def check(page, url, width):
    def delay_ledger(route):
        page.locator("#signals summary").click()
        expect(page.locator("#comparison")).to_be_disabled()
        expect(page.locator("#check")).to_be_disabled()
        route.continue_()
    page.route("**/records.json", delay_ledger)
    page.goto(url, wait_until="domcontentloaded")
    expect(page.locator("#flagCount")).to_have_text("3 unusual movements")
    expect(page.locator("#comparison")).to_be_enabled()
    expect(page.locator("#model")).to_contain_text("Standard unit cost")
    plot = "#mobile" if width < 661 else "#chart svg"
    page.locator(plot + " [data-doc='AC-77']").click()
    expect(page.locator("#AC-77")).to_be_visible()
    for case in ["same", "other", "pending"]:
        page.locator("#scenario").select_option(case)
        expect(page.locator("#report")).to_be_hidden()
        page.locator("#inspect").click()
        expect(page.locator("#propose")).to_have_count(int(case == "same"))
        page.locator("#propose" if case == "same" else "#hold").click()
        page.locator(".planner summary").click()
        page.locator("#supplier").fill("125")
        page.locator("#hours").fill("370")
        expect(page.locator("#impact")).to_contain_text("£19,000 saved")
        page.locator("#generate").click()
        report = page.locator("#report")
        expect(report).to_contain_text("22.18%" if case == "same" else "20.00%")
        expect(report).to_contain_text("£43,000" if case == "same" else "£55,000")
        expect(report).to_contain_text("£3.12" if case == "same" else "£4.68")
        expect(report.locator("article")).to_have_count(8)
        expect(report.locator("figure svg")).to_be_visible()
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
        page.locator("#ai summary").click()
        for name in ("plain", "check"):
            page.locator("#" + name).click()
            text = page.evaluate("navigator.clipboard.readText()")
            assert "AP-381" in text and "AC-77" in text
            assert ("WO-888" in text) == (case == "other")
        page.keyboard.press("Escape")
        page.locator("#supplier").fill("250")
        expect(report).to_be_hidden()
        page.locator("#again").click()
        expect(report).to_be_hidden()
        page.locator("#hold").click()
        page.locator("#generate").click()
        expect(report).to_contain_text("£110,000")
        expect(report).to_contain_text("£55,000")
        page.locator("#signals summary").click()
        page.locator("#comparison").select_option("peak")
        expect(report).to_be_hidden()
        expect(page.locator("#flagCount")).to_have_text("2 unusual movements")
        expect(page.locator("#distance")).to_contain_text("Below the alert threshold")
        page.locator("#dismiss").click()
        expect(page.locator("#challengeResult")).to_contain_text("Still open")
        page.locator("#request").click()
        expect(page.locator("#challengeResult")).to_contain_text("match shift hours to orders")
        page.locator("#generate").click()
        expect(report).to_contain_text("Sensitivity test")
        expect(report).to_contain_text("£18,500 cost remains")
        expect(report).to_contain_text("£40,000")
        expect(report).to_contain_text("£110,000")
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
        print(width, case, "passed")


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("url", nargs="?", default="http://127.0.0.1:8000/demos/margin-review/")
    args = parser.parse_args()
    with sync_playwright() as driver:
        browser = driver.chromium.launch()
        for width in (1280, 375):
            page = browser.new_page(viewport={"width": width, "height": 840},
                                    permissions=["clipboard-read", "clipboard-write"])
            errors = []
            page.on("pageerror", lambda e: errors.append(str(e)))
            check(page, args.url, width)
            assert not errors, errors
            page.close()
        browser.close()
