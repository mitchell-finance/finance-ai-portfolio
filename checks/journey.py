"""Playwright acceptance for packs, commercial value, recognition and ledger continuity."""
import os
from playwright.sync_api import sync_playwright,expect
home=os.getenv('FINANCE_DEMO_URL','https://mitchell-finance.github.io/finance-ai-portfolio').rstrip('/')+'/'
with sync_playwright() as driver:
    b=driver.chromium.launch()
    for w in (1280,375):
        p=b.new_page(viewport={"width":w,"height":840},permissions=["clipboard-read","clipboard-write"])
        p.set_default_timeout(9000)
        errors=[]
        p.on('pageerror',lambda e:errors.append(str(e)))
        q=p.locator
        p.goto(home)
        assert p.evaluate("Promise.all([...document.querySelectorAll('.showcase img')].map(x=>{x.loading='eager';return x.decode()})).then(()=>true)")
        q('#search').fill('payroll')
        expect(q('#catalogue a')).to_have_count(1)
        q('#business summary').click()
        expect(q('#business')).to_contain_text('£44,000')
        expect(q('#business')).to_contain_text('-£10,000')
        q('#business input').last.fill('100')
        expect(q('#business')).to_contain_text('£40,000')
        q('#assess summary').click()
        q('#assess textarea').first.fill('Assess invoice controls.')
        q('#assess button').last.click()
        p.wait_for_function("async()=> (await navigator.clipboard.readText()).includes('Assess invoice controls.')")
        assert p.evaluate('document.documentElement.scrollWidth<=innerWidth')
        p.goto(home+'demos/invoice-desk/')
        q('#scan summary').click()
        print(w,q('#benchmark').inner_text(),flush=True)
        for i in range(4):
            q('#sample').select_option(str(i))
            q('#manual').fill(['450','375','395','450'][i])
            q('#compare').click()
            expect(q('#reviewed')).to_contain_text('Hold' if i>1 else 'Human review')
        q('#case').select_option('3')
        for n in range(4):
            q('#next').click()
        q('#transfer').click()
        expect(q('#workspace')).to_contain_text('31.0%')
        q('[data-event=duplicate]').click()
        p.reload()
        expect(q('#workspace')).to_contain_text('22.0%')
        assert q('[data-event=pay]').count()==0
        p.goto(home+'demos/payment-run/?company=1')
        expect(q('#connected')).to_contain_text('Blocked')
        p.goto(home+'demos/margin-review/?company=1')
        q('#connected button').click()
        expect(q('#connected')).to_contain_text('31.0%')
        p.goto(home+'demos/payment-run/?company=1')
        q('#connected button').click()
        q('#connected a').click()
        q('[data-event=close]').click()
        expect(q('#workspace')).to_contain_text('£11,550')
        with p.expect_download() as dl:q('#download').click()
        assert 'REV · replay' in dl.value.path().read_text(encoding='utf8')
        assert p.evaluate('document.documentElement.scrollWidth<=innerWidth')
        assert not errors,errors
        print('Connected journey passed',w,flush=True)
        p.close()
    b.close()
