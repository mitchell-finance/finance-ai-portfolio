"""Exercise every public catalogue route in clean desktop and mobile contexts."""
import os
from playwright.sync_api import sync_playwright, expect

home = os.getenv("FINANCE_DEMO_URL","https://mitchell-finance.github.io/finance-ai-portfolio").rstrip("/") + "/"
school = os.getenv("SCHOOL_DEMO_URL","https://mitchell-finance.github.io/school-finance-lab").rstrip("/") + "/"

def check(p,width):
    p.set_default_timeout(7000)
    p.goto(home)
    cards=p.locator("#catalogue a")
    expect(cards).to_have_count(25)
    urls=cards.evaluate_all("links=>links.map(a=>a.href)")
    assert len(set(urls))==25
    for i in range(1,7):
        p.locator("#filters button").nth(i).click()
        assert 0<cards.count()<25
    p.locator("#filters button").first.click()
    expect(cards).to_have_count(25)
    assert "body=" in p.locator("#private").get_attribute("href")
    assert p.evaluate("document.documentElement.scrollWidth<=innerWidth")
    p.locator("#overview summary").click()
    p.locator("#overview button").last.click()
    assert "Inspection" in p.evaluate("navigator.clipboard.readText()")
    for url in urls:
        url=url.replace("https://mitchell-finance.github.io/school-finance-lab/",school)
        assert p.goto(url).ok,url
        expect(p.locator("h1")).to_be_visible()
        if url.startswith(home):
            next_link=p.locator(".related-exercise a")
            expect(next_link).to_have_count(1)
            destination=next_link.evaluate("a=>a.href")
            assert destination in urls or destination == home+"company/",destination

        expect(p.locator("footer a[href^='mailto:']")).to_have_count(1)
        assert p.evaluate("document.documentElement.scrollWidth<=innerWidth"),url
        if p.locator("#ai summary,#prompts summary").count():
            p.locator("#ai summary,#prompts summary").click()
        for label in ["Copy explanation prompt","Copy independent check"]:
            p.evaluate("navigator.clipboard.writeText('')")
            p.get_by_role("button",name=label,exact=True).click()
            p.wait_for_function("async()=> (await navigator.clipboard.readText()).length>100")
        if p.locator("#ai summary,#prompts summary").count():
            p.locator("#ai summary,#prompts summary").click()
        panel=p.locator(".evidence-panel").filter(has_text="Copy technical assessment")
        panel.locator('summary').click()
        expect(panel.locator('a[download]')).to_have_count(1)
        panel.get_by_text("Copy technical assessment",exact=True).click()
        p.wait_for_function("async()=> (await navigator.clipboard.readText()).includes('Review the attached evidence pack')")
        assert p.evaluate("document.documentElement.scrollWidth<=innerWidth"),url
        panel.locator('summary').click()
        if p.locator('script[src$="/exercise.mjs"]').count():
            p.locator("#run").click()
            expect(p.locator("#answer strong")).to_be_visible()
            p.locator('[data-field="0"][data-index="1"]').click()
            expect(p.locator("#answer")).to_be_empty()
            p.locator("#run").click()
            expect(p.locator("#answer strong")).to_be_visible()
            expect(p.locator("#log li")).to_have_count(2)
            p.locator("#reset").click()
            expect(p.locator("#log li")).to_have_count(0)
        if "/invoice-desk/" in url:
            for n in range(4):
                p.locator("#case").select_option(str(n))
                p.locator("#next").click()
                expect(p.locator("#next")).to_have_text("Check against records")
                p.locator("#next").click()
                if n<3:
                    expect(p.locator(".warn")).to_contain_text("Hold")
                else:
                    p.locator("#next").click()
                    expect(p.locator(".warn")).to_contain_text("No reply")
                    for _ in range(2):
                        p.locator("#next").click()
                        expect(p.locator(".ok")).to_contain_text("1 new entry")
        if "/api-lab/" in url:
            for n in range(6):
                p.locator("#fault").select_option(str(n))
                p.locator("#act").click()
                if n in (1,2,4):
                    expect(p.locator(".warn")).to_contain_text("S102")
                for _ in range(2):
                    p.locator("#act").click()
                    expect(p.locator(".ok")).to_contain_text("£3,625")
        if "/migration/" in url:
            for rollback in (True,False):
                if not rollback:
                    p.reload()
                p.locator("#lines select").first.select_option("North")
                p.locator("#lines select").last.select_option("South")
                for key in ("replay","sign","fix","owner","backup"):
                    expect(p.locator("#switch")).to_be_disabled()
                    p.locator("#"+key).click()
                p.locator("#switch").click()
                if not rollback:
                    p.locator("#batch").select_option("7")
                p.locator("#rollback" if rollback else "#verify").click()
                expect(p.locator("#phase")).to_contain_text("restored" if rollback else "complete")
        assert p.evaluate("document.documentElement.scrollWidth<=innerWidth"),url
    print(width,"passed all 25 routes",flush=True)

with sync_playwright() as driver:
    browser=driver.chromium.launch()
    for width in [1280,375]:
        errors=[]
        page=browser.new_page(viewport={"width":width,"height":850},permissions=["clipboard-read","clipboard-write"])
        page.on("pageerror",lambda exc:errors.append(str(exc)))
        page.on("console",lambda msg:print(msg.text) if msg.type=="error" else None)
        page.context.tracing.start(screenshots=True, snapshots=True)
        try:
            check(page,width)
            page.context.tracing.stop()
            assert not errors,errors
        except Exception:
            page.context.tracing.stop(path=f"catalogue-{width}.zip")
            print(page.url,errors)
            raise
        finally:
            page.close()
    browser.close()
