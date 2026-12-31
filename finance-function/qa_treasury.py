"""Check both cash paths and model interaction on the running private preview."""
import argparse
from playwright.sync_api import sync_playwright,expect
from pathlib import Path

def test_browser(browser, base, width, capture):
    page=browser.new_page(viewport=dict(width=width,height=925))
    errors=[]
    page.on("pageerror",lambda e:errors.append(str(e)))
    page.goto(base+'/desk.html')
    expect(page.locator('[data-action="run"]').first).to_be_attached()
    page.locator('a[href="/treasury.html"]').first.click()
    expect(page.locator('#odds')).to_have_text('67%')
    expect(page.locator('#low')).to_have_text('£80,000')
    expect(page.locator('#best')).to_have_text('£215,000')
    page.locator('#bill').check()
    expect(page.locator('#decision')).to_contain_text('£68,000')
    page.locator('#kept').press('Home')
    expect(page.locator('#odds')).to_have_text('20%')
    page.locator('#kept').press('End')
    expect(page.locator('#odds')).to_have_text('73%')
    page.locator('#reset').click()
    expect(page.locator('#odds')).to_have_text('67%')
    page.locator('summary').click()
    expect(page.locator('#peers tbody tr')).to_have_count(15)
    assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
    if capture:
        page.screenshot(path=str(capture/f'treasury-{width}.png'))
    state=page.request.get(base+'/api/state').json()
    assert state['phase']=='morning'
    for action in ['run','approve','late']:
        state=page.request.post(base+'/api/action',data=dict(revision=state['revision'],action=action)).json()
    page.reload()
    expect(page.locator('#low')).to_have_text('£140,000')
    expect(page.locator('#decision')).to_contain_text('£40,000')
    page.locator('#bill').check()
    expect(page.locator('#decision')).to_contain_text('£8,000')
    page.locator('header a').click()
    expect(page.locator('[data-action="approve"]').first).to_be_attached()
    assert not errors,errors
    page.context.close()
    print('PASS',width,flush=True)

if __name__=='__main__':
    ap=argparse.ArgumentParser()
    ap.add_argument('--capture',type=Path)
    ap.add_argument('--port',type=int,default=8876)
    ap.add_argument('--engine',default='chromium')
    ap.add_argument('--channel')
    args=ap.parse_args()
    if args.capture:args.capture.mkdir(parents=True,exist_ok=True)
    with sync_playwright() as pw:
        b=getattr(pw,args.engine).launch(**({'channel':args.channel} if args.channel else {}))
        for width in [1360,390,320]:
            test_browser(b,f'http://127.0.0.1:{args.port}',width,args.capture)
        b.close()
