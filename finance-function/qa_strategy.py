from playwright.sync_api import sync_playwright,expect
from pathlib import Path
import argparse, re
from urllib.parse import urlparse
cli=argparse.ArgumentParser(description='Test the boardroom in fresh local-only sessions. Does not submit questions.')
cli.add_argument('--engine',choices=['chromium','webkit','firefox'],default='chromium')
cli.add_argument('--channel')
cli.add_argument('--base',default='http://127.0.0.1:8876')
cli.add_argument('--capture',type=Path)
cli.add_argument('--axe',type=Path)
cli.add_argument('--widths',nargs='+',type=int,default=[1440,390])
args=cli.parse_args()
if urlparse(args.base).hostname not in ('127.0.0.1','localhost','::1'):
 cli.error('Use a local preview with fictional records.')
out=args.capture
if out:out.mkdir(exist_ok=True,parents=True)
base=args.base.rstrip('/')
with sync_playwright() as p:
 b=getattr(p,args.engine).launch(**({'channel':args.channel} if args.channel else {}))
 for width in args.widths:
  page=b.new_page(viewport=dict(width=width,height=1000))
  page.set_default_timeout(12000)
  errors=[]
  page.on('pageerror',lambda e:errors.append(str(e)))
  def layout(name):
   assert page.evaluate('document.documentElement.scrollWidth<=innerWidth'),name
   if out: page.screenshot(path=str(out/f'{name}{width}.png'))
   if args.axe:
    page.evaluate(args.axe.read_text(encoding='utf8'))
    failures=page.evaluate("""async()=> (await axe.run(document.querySelector('main'),{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa']}})).violations.map(v=>[v.id,v.nodes.map(n=>n.target).slice(0,2)])""")
    assert not failures,failures
  page.goto(base+'/strategy.html')
  page.locator('main h1').wait_for()
  def pdf(name):
   if args.engine=='chromium':
    doc=page.pdf(path=str(out/f'{name}{width}.pdf') if out else None,format="A4",print_background=True)
    assert len(re.findall(rb'/Type\s*/Page\b',doc))==2
  layout('board')
  pdf('draft')
  page.locator('[data-do="brief"]').click()
  expect(page.locator('dialog textarea')).to_have_value('Prepare a board briefing using the current scenario.')
  page.keyboard.press('Escape')
  expect(page.locator('dialog')).not_to_be_visible()
  page.locator('.tabs a[href="#crisis"]').click()
  page.get_by_text('Combine all six').click()
  page.locator('main:not([aria-busy])').wait_for()
  expect(page.locator('#result')).to_contain_text('£204,500')
  layout('crisis')
  page.reload()
  expect(page.locator('#f-tax')).to_have_value('50000')
  page.locator('[data-do="reset"]').click()
  expect(page.locator('#f-tax')).to_have_value('0')
  page.locator('#f-cut').fill('50000')
  page.locator('[type=submit]').click()
  expect(page.locator('#result')).to_contain_text('£30,000')
  page.locator('.tabs a[href="#return"]').click()
  expect(page.locator('#result')).to_contain_text('15 months')
  page.locator('#f-overtime').fill('0')
  page.locator('[type=submit]').click()
  expect(page.locator('#result')).to_contain_text('No payback')
  layout('roi')
  page.locator('.tabs a[href="#board"]').click()
  expect(page.locator('main')).to_contain_text('−£340')
  data=page.request.get(base+'/api/state').json()
  for act in ['run','approve','late','approve','lose','recover','report']:
   data=page.request.post(base+'/api/action',data=dict(action=act,revision=data['revision'])).json()
  page.reload()
  expect(page.locator('main')).to_contain_text('Management update')
  expect(page.locator('main')).to_contain_text('£905,000')
  page.locator('main details').evaluate_all('(ds)=>ds.forEach(el=>el.open=true)')
  assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
  pdf('report')
  assert not errors,errors
  page.context.close()
  print('PASS',width,flush=True)
 b.close()
