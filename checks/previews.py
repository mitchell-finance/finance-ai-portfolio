"""Recreate catalogue previews from the actual fictional workflows."""
from pathlib import Path
import os
from playwright.sync_api import sync_playwright, expect

root = os.getenv("FINANCE_DEMO_URL","https://mitchell-finance.github.io/finance-ai-portfolio").rstrip("/")
dest = Path("assets/previews")
dest.mkdir(exist_ok=True)
with sync_playwright() as p:
    browser = p.chromium.launch()
    page = browser.new_page(viewport={"width":1220,"height":780})
    for slug,ready in [('margin-review','#flagCount'),('invoice-desk','#case'),('migration','#lines select'),('api-lab','#act')]:
        assert page.goto(f"{root}/demos/{slug}/").ok
        expect(page.locator(ready).first).to_be_visible()
        if slug=='invoice-desk':
            page.locator('#next').click()
            expect(page.locator('#next')).to_have_text("Check against records")
        if slug=='api-lab':
            page.locator('#act').click()
        page.evaluate("document.fonts.ready")
        page.screenshot(path=dest/(slug+'.jpg'),quality=88,animations='disabled')
    browser.close()
