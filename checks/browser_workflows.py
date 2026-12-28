"""Signed-out desktop and phone-width smoke checks. Requires Playwright for Python."""
import os
import re
import sys
from pathlib import Path

from playwright.sync_api import expect, sync_playwright

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "demos/finance-control"))
from review import close_month, forecast, load_case

FINANCE = os.environ.get("FINANCE_DEMO_URL", "https://mitchell-finance.github.io/finance-ai-portfolio").rstrip("/")
SCHOOL = os.environ.get("SCHOOL_DEMO_URL", "https://mitchell-finance.github.io/school-finance-lab").rstrip("/")


def open_case(page, url):
    response = page.goto(url)
    assert response and response.ok, url
    expect(page.locator("h1")).to_be_visible()
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"), f"Page overflow: {url}"


def click(page, label):
    page.get_by_role("button", name=label, exact=True).click()


def check_cash_prompts(page, timing, buy):
    # Exercise manual copying without touching the user's clipboard.
    field = page.get_by_label("Prompt to copy")
    expect(field).to_be_hidden()
    for label, instruction in [("Copy explanation prompt", "under 120 words"),
                               ("Copy independent check", "Assess this independently")]:
        click(page, label)
        expect(field).to_be_visible()
        text = field.input_value()
        assert instruction in text
        assert "late_week" not in text and "collection_week" not in text
        when = f"collected once in week {timing}." if timing else "remain unpaid throughout the forecast."
        assert "Opening debtors £18,000 " + when in text
        assert ("Selected option is buy now." if buy else "Selected option is defer.") in text


def finance_cases(page):
    open_case(page, FINANCE + "/demos/migration/")
    click(page, "Sign off project costs")
    expect(page.locator("#decision")).to_contain_text("Sign-off held")
    page.get_by_text("Inspect the original exports", exact=True).click()
    expect(page.get_by_text("Closing records (CSV)", exact=True)).to_be_visible()

    open_case(page, FINANCE + "/demos/variation-review/")
    click(page, "Review the October certificate")
    click(page, "Keep £5,300 in draft")
    expect(page.locator("#figures")).to_contain_text("Draft")
    page.locator("#docs summary").click()
    expect(page.locator("#sources")).to_be_visible()

    open_case(page, FINANCE + "/demos/finance-control/")
    page.evaluate("Object.defineProperty(navigator, 'clipboard', {value: null, configurable: true})")
    case = load_case()
    ledger, _ = close_month(case)
    page.get_by_text("Inspect all 13 weekly balances").click()
    for timing in [2, 9, 0]:
        for buy in [False, True]:
            page.locator("#collection").select_option(str(timing))
            page.locator("#buy").set_checked(buy)
            check_cash_prompts(page, timing, buy)
            rows = forecast(case, ledger, timing or None, buy)
            balances = [("-" if cash < 0 else "") + f"£{abs(cash):,.0f}" for _, _, _, cash in rows]
            expect(page.locator("#rows tr td:last-child")).to_have_text(balances)
            first = next((w for w, _, _, c in rows if c < case["forecast"]["floor"]), None)
            expect(page.locator("#risk")).to_contain_text(f"week {first}:" if first else "All 13")
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")


def check_contract(page):
    open_case(page, FINANCE + "/demos/contract-review/")
    page.get_by_text("Can a correct price still fail?", exact=True).click()
    for label, finding in [
        ("Include a draft", "Unsupported citations 1"),
        ("Use the old rate", "Incorrect prices 1"),
        ("Guess a price", "Missed referrals 1"),
        ("Refer a clear case", "Unnecessary referrals 1"),
        ("Saved response", "8/8 decisions supported"),
    ]:
        page.get_by_role("button", name=label, exact=True).click()
        expect(page.get_by_text(finding)).to_be_visible()
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")


def school_cases(page):
    open_case(page, SCHOOL + "/trip-settlement/")
    click(page, "Compare statement")
    expect(page.locator("#result")).to_contain_text("£24")

    open_case(page, SCHOOL + "/delegated-approval/")
    for selector in ["#decide", "#quote", "#decide", "#lead", "#issue"]:
        page.locator(selector).click()
    expect(page.locator("#followOrder")).to_be_visible()
    page.locator("#followOrder").click()
    expect(page).to_have_url(re.compile(r"run=[a-f0-9-]+"))
    expect(page.locator("#order")).to_contain_text("PO-SC-18")
    for label in ["Receive ten kits", "Import invoice INV-208", "Raise supplier query",
                  "Supplier sends two kits", "Confirm receipt of two kits", "Post to science budget"]:
        click(page, label)
    page.locator("#inspection").click()
    for label in ["Review the inspection report", "Request a £400 credit", "Post the £400 credit",
                  "Recheck the same credit note"]:
        click(page, label)
    expect(page.locator("#message")).to_contain_text("already posted")
    expect(page.locator("#position")).to_contain_text("£2,000")
    page.locator("#docs summary").click()
    expect(page.locator("#trail")).to_contain_text("CN-210")
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")


if __name__ == "__main__":
    with sync_playwright() as driver:
        browser = driver.chromium.launch(channel=os.environ.get("BROWSER_CHANNEL") or None)
        for width in [1280, 390]:
            context = browser.new_context(viewport={"width": width, "height": 844})
            page = context.new_page()
            errors = []
            page.on("pageerror", lambda error: errors.append(str(error)))
            finance_cases(page)
            check_contract(page)
            school_cases(page)
            assert not errors, errors
            print(f"Passed eight workflow checks at {width}px")
            context.close()
        browser.close()
