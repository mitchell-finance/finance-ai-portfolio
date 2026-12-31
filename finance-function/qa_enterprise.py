"""Repeatable browser checks for the local group workspace. No external accounts."""
import argparse
from urllib.parse import urlparse
from pathlib import Path
from playwright.sync_api import sync_playwright, expect


def check(b, args, w):
    url = args.base.rstrip('/')+'/enterprise.html#'
    p=b.new_page(viewport=dict(width=w,height=850))
    errs=[]
    p.on('pageerror',lambda e:errs.append(str(e)))
    p.set_default_timeout(12000)
    if args.axe:
        p.add_init_script(path=args.axe)
    p.goto(url+'ledger')
    l=p.locator
    def submit(css):
        with p.expect_response('**/api/enterprise') as task:
            l(css).first.click()
        r=task.value
        assert r.status==200,r.text()
        l('#ops main:not([aria-busy])').wait_for()
        assert not l('#ops-banner').inner_text(),l('#ops-banner').inner_text()
        return r.json()
    def nav(v):
        l('nav [href="#'+v+'"]').first.click()
        l('nav [href="#'+v+'"][aria-current]').wait_for()
    def run(action):
        return submit('[data-run="'+action+'"]')
    def switch(role):
        return submit('[data-switch="'+role+'"]')
    l('main h1').wait_for()
    if args.axe:
        for section in ['documents','roles','close','network','agents','audit','ledger']:
            nav(section)
            result=p.evaluate('async()=> (await axe.run("#ops",{runOnly:["wcag2a","wcag2aa","wcag21aa"]})).violations.map(v=>[v.id,v.nodes.length,v.nodes[0].target])')
            assert not result,(w,section,result)
            assert p.evaluate('document.body.scrollWidth<=innerWidth'),section
    assert submit('[data-scope]')['ledger']['total']==12
    l('input[name="q"]').fill('1068')
    assert submit('#filter .cta')['ledger']['total']==2
    submit('button.row')
    l('#ops-detail[open]').wait_for()
    submit('[data-cross]')
    submit('[data-clear]')
    assert submit('[data-page="2"]')['ledger']['page']==2
    nav('documents')
    for i in range(4):l('[data-doc="'+str(i)+'"]').click()
    l('[data-checks]').click()
    assert run('prepare')['stage']=='blocked'
    l('[data-run="challenge"]').wait_for()
    assert "Blocked" in run('challenge')['audit'][-1]['event']
    switch('controller')
    assert run('correct')['stage']=='corrected'
    assert run('verify')['stage']=='verified'
    assert run('check')['stage']=='checked'
    switch('director')
    assert run('approve')['stage']=='approved'
    nav('close')
    switch('controller')
    for i in range(8):
        l('.choices [data-exception="'+str(i)+'"]').click()
        assert submit('[data-resolve]')['close'][i]['resolved']
        assert p.evaluate('document.body.scrollWidth<=innerWidth')
    switch('director')
    assert run('sign')['signed']
    switch('auditor')
    assert run('audit')['audited']
    nav('network')
    l('[data-pause]').click()
    l('[data-expand]').click()
    for i in range(8):
        l('button[data-edge="'+str(i)+'"]').click()
        expect(l('button[data-edge="'+str(i)+'"]')).to_have_attribute('aria-pressed','true')
    l('#readback details summary').click()
    l('[data-expand]').click()
    switch('admin')
    run('scan')
    nav('agents')
    for i in range(9):
        l('main [data-agent="'+str(i)+'"]').click()
        l('#ops-body button[data-agent]').click()
        l('#ops-detail .cross').click()
    nav('audit')
    with p.expect_download() as dl:l('[data-export]').click()
    assert '"audited": true' in Path(dl.value.path()).read_text(encoding='utf-8')
    l('[data-restart]').click()
    assert run('reset')['stage']=='inbox'
    assert not errs,errs
    print(w,'passed supplier, ledger, role, close, network, controls, export and restart',flush=True)
    p.close()


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--base', default='http://127.0.0.1:8876')
    parser.add_argument('--channel')
    parser.add_argument('--engine', choices=['chromium','firefox','webkit'], default='chromium')
    parser.add_argument('--widths', type=int, nargs='+', default=[1440,390])
    parser.add_argument('--axe', type=Path)
    args=parser.parse_args()
    if urlparse(args.base).hostname not in ('127.0.0.1','localhost'):
        parser.error('Test only a private local preview.')
    with sync_playwright() as pw:
        browser=getattr(pw,args.engine).launch(**({'channel':args.channel} if args.channel else {}))
        try:
            for width in args.widths:
                check(browser,args,width)
        finally:
            browser.close()
