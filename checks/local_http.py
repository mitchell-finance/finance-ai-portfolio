"""Exercise the local two-view HTTP application against fresh SQLite stores."""
from pathlib import Path
import sys
import threading
from tempfile import TemporaryDirectory
from playwright.sync_api import sync_playwright,expect
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'demos/api-lab'))
from local import serve

with sync_playwright() as driver:
    browser=driver.chromium.launch()
    page=browser.new_page(viewport={'width':375,'height':830})
    for mode in ('mapping','missing','duplicate','lost','old','unavailable','normal'):
        with TemporaryDirectory() as folder,serve(folder,0) as server:
            thread=threading.Thread(target=server.serve_forever,daemon=True)
            thread.start()
            try:
                url=f'http://127.0.0.1:{server.server_port}'
                page.goto(url)
                page.locator('select').select_option(mode)
                with page.expect_response('**/send/'+mode):
                    page.locator('#go').click()
                page.goto(url+'/accounts')
                expect(page.locator('#result')).to_contain_text('Hold' if mode in ('mapping','missing','unavailable') else 'Reconciled')
                with page.expect_response('**/send/repair'):
                    page.locator('#retry').click()
                expect(page.locator('#result')).to_contain_text('Reconciled')
                expect(page.locator('#records')).to_contain_text('£3,625.00')
                assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
                print(mode,'confirmed',flush=True)
            finally:
                server.shutdown()
                thread.join()
    browser.close()
