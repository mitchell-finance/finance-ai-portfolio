"""Render social previews from the public catalogue, without calling external services."""
import html, json, re, subprocess, sys
from pathlib import Path
from playwright.sync_api import sync_playwright
finance=Path.cwd()
school=Path(sys.argv[1]).resolve()
base="https://mitchell-finance.github.io/"
cases=json.loads(subprocess.check_output(["node","-e","import('./assets/catalogue.mjs').then(({cases})=>console.log(JSON.stringify(cases)))"]))
cases.extend([
 dict(href='company/',topic='Invoice investigation',title='Why does a £450 invoice show £900?',description='Trace the duplicate, reverse the cost and reconcile the board report.'),
 dict(href=base+'school-finance-lab/',topic='School Finance Lab',title='From purchase approval to payment',description='Check a delegated order, match the invoice and handle a failed inspection.'),
 dict(href='',topic='Stephen Mitchell',title='Finance Director and software developer',description='Explore finance leadership, systems migration, automation and software through 25 interactive exercises.')])
with sync_playwright() as w:
 b=w.chromium.launch()
 page=b.new_page(viewport={'width':1200,'height':630})
 for row in cases:
  href=row["href"]
  directory=school if href.startswith(base) else finance
  path=href.removeprefix(base+"school-finance-lab/")
  url=href if directory==school else base+"finance-ai-portfolio/"+href
  file=directory/path
  if file.is_dir():file=file/"index.html"
  slug=path.removesuffix(".html").strip("/").replace("/","-") or "home"
  image=directory/"assets"/"previews"/(slug+"-share.jpg")
  image.parent.mkdir(exist_ok=True,parents=True)
  link=base+('school-finance-lab' if directory==school else 'finance-ai-portfolio')+'/assets/previews/'+image.name
  title,desc,topic=(html.escape(row[k]) for k in ("title","description","topic"))
  page.goto((finance/"index.html").as_uri(),wait_until="domcontentloaded") if not page.url.startswith("file:") else None
  page.set_content(f"""<!doctype html><style>
  @font-face{{font-family:Public;src:url('assets/PublicSans.ttf')}}
  body{{margin:0;background:#02152e;font:26px Public;color:white}}
  img{{position:absolute;right:0;top:0;width:550px;height:630px;object-fit:cover;object-position:70% center;mask-image:linear-gradient(90deg,transparent,black 45%)}}
  main{{position:relative;display:flex;flex-flow:column;justify-content:center;padding:0 62px;width:680px;height:630px}}
  small{{color:#9fe7ff;font-size:23px}}h1{{font-size:58px;letter-spacing:-2.4px;line-height:1.07;margin:25px 0}}
  p{{line-height:1.35;color:#e1f4ff;margin:0;font-size:26px}}strong{{margin-top:42px;font-size:24px}}
  </style><img src="assets/signal.webp"><main><small>{topic}　 /　{'Portfolio' if slug=='home' else 'Worked example'}</small><h1>{title}</h1><p>{desc}</p><strong>Mitchell Finance</strong></main>""")
  assert page.evaluate("async()=>{await document.fonts.ready; await document.images[0].decode();return document.documentElement.scrollHeight<=630}")
  page.screenshot(path=str(image),quality=86)
  s=file.read_text('utf8')
  s=re.sub(r'<meta\s+(?:property="og:[^"]+"|name="(?:twitter:[^"]+|description)")[^>]*>|<link rel="canonical"[^>]*>', '',s,flags=re.I)
  tags=f'<meta name="description" content="{desc}"><link rel="canonical" href="{url}"><meta property="og:type" content="website"><meta property="og:url" content="{url}"><meta name="twitter:card" content="summary_large_image">'
  for key,value in [('title',title),('description',desc),('image',link),('image:alt',topic+' · '+title)]:
   tags+=f'<meta property="og:{key}" content="{value}"><meta name="twitter:{key}" content="{value}">'
  assert '</head>' in s
  file.write_text(re.sub(r'\n(?:[ \t]*\n)+','\n',s).replace('</head>',tags+'</head>'),'utf8')
 print(len(cases),'pages')
 b.close()
