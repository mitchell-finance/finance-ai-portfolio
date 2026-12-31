"""Run the tour, decision links and AI assurance workspace. --live uses API credit."""
from playwright.sync_api import sync_playwright,expect
from pathlib import Path
import argparse
p=argparse.ArgumentParser()
p.add_argument('--port',type=int,default=8876)
p.add_argument('--live',action='store_true')
p.add_argument('--capture',type=Path)
p.add_argument('--axe',type=Path)
p.add_argument('--engine',default='chromium')
p.add_argument('--channel')
a=p.parse_args()
base='http://127.0.0.1:'+str(a.port)
if a.capture:a.capture.mkdir(parents=True,exist_ok=True)
with sync_playwright() as pw:
 b=getattr(pw,a.engine).launch(**({'channel':a.channel} if a.channel else {}))
 for w in [1440,390,320]:
    page=b.new_page(viewport=dict(width=w,height=925))
    errors=[]
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.goto(base+'/')
    expect(page.locator('#count')).to_have_text('25,200',timeout=20000)
    expect(page.locator('#cards a')).to_have_count(9)
    def check(name):
        assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
        if a.capture: page.screenshot(path=str(a.capture/f'{name}-{w}.png'))
        if a.axe:
            page.evaluate(a.axe.read_text(encoding='utf8'))
            flags=page.evaluate("""async()=> (await axe.run({runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa']}})).violations.map(x=>[x.id,x.nodes[0].target])""")
            if flags:print(name,flags,flush=True)
    check('home')
    page.locator('#tour').click()
    if page.locator('#pause').inner_text()=='Pause':page.locator('#pause').click()
    for i in range(6):
        expect(page.locator('#step')).to_contain_text(str(i+1)+' of 6')
        page.locator('#next').click()
    expect(page.locator('#walk')).not_to_be_visible()
    page.locator('#launch').click()
    page.get_by_role('button',name='Profit',exact=True).click()
    if a.live and w==1440:
        for key in ['Profit','Cash gap','Board briefing','Payment','Group','Customer reply']:
            page.get_by_role('button',name=key,exact=True).click()
            with page.expect_response(base+'/api/ask',timeout=60000) as reply:
                page.locator('#send').click()
            d=reply.value.json()
            print(key,d.get('error') or d.get('guard') or d.get('decision'),d.get('refs'),flush=True)
    page.locator('#close').click()
    page.goto(base+'/lab.html')
    expect(page.locator('#base')).to_contain_text('30 replies')
    page.locator('#fail').click()
    expect(page.locator('#note')).to_contain_text('Test outage')
    if w==1440 and a.live:
        page.locator('#test').click()
        expect(page.locator('#pred tbody tr')).to_have_count(12,timeout=60000)
    check('lab')
    assert not errors, errors
    print(a.engine,w,'passed',flush=True)
    page.context.close()
 b.close()
