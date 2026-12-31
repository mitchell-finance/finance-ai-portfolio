"""Exercise the buyer routes separately from the 25 smaller catalogue exercises."""
import os
from playwright.sync_api import expect, sync_playwright


home = os.getenv("FINANCE_DEMO_URL", "https://mitchell-finance.github.io/finance-ai-portfolio").rstrip("/") + "/"
programme = "https://mitchellfinance.co.uk/programme"


def check(page):
    page.goto(home)
    expect(page.locator('.bio .button')).to_have_attribute('href','https://mitchellfinance.co.uk/finance-operations/')
    expect(page.locator("#catalogue a")).to_have_count(25)
    expect(page.locator("#work")).to_contain_text("10 working days, down from 20")
    page.keyboard.press("Tab")
    expect(page.locator(".skip")).to_be_focused()
    page.keyboard.press("Enter")
    expect(page).to_have_url(home + "#routes")
    links = page.locator(".routes a")
    assert links.evaluate_all("els => els.map(e => e.href)") == [
        programme, home + "operations/", home + "demos/api-lab/"
    ]
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
    assert page.locator(".trace").first.evaluate("e => getComputedStyle(e).animationName") == "none"
    page.locator("#search").fill("AI agents")
    page.locator('#related a[href="operations/"]').click()
    expect(page).to_have_url(home + "operations/")
    expect(page.locator("h1")).to_be_visible()
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
    page.go_back()
    expect(page.locator("#search")).to_have_value("AI agents")
    page.locator("#clear").click()
    expect(page.locator("#catalogue a")).to_have_count(25)
    page.locator('.routes a[href="demos/api-lab/"]').click()
    expect(page).to_have_url(home + "demos/api-lab/")
    expect(page.locator("h1")).to_be_visible()


with sync_playwright() as driver:
    browser = driver.chromium.launch()
    for width in (320, 768, 1440):
        p = browser.new_page(viewport={"width": width, "height": 850}, reduced_motion="reduce")
        errors = []
        p.on("pageerror", lambda exc: errors.append(str(exc)))
        p.set_default_timeout(10000)
        check(p)
        assert not errors, errors
        p.close()
        print("Portfolio routes passed", width, flush=True)
    browser.close()
