"""Optional Playwright check. Serve the portfolio from a temporary loopback port."""
import json
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import sync_playwright, expect


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def exercise(page, base, width):
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.set_viewport_size({"width": width, "height": 850})
    page.goto(base + "/operations/")
    page.evaluate("document.fonts.ready")

    def choose(action):
        page.locator(f'button[data-do="{action}"]').click()
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"), action

    choose("both")
    expect(page.get_by_role("alert")).to_contain_text("B10")
    choose("midlands")
    choose("approve")
    choose("late")
    expect(page.locator("#title")).to_contain_text("60,000")
    choose("approve")
    choose("timeout")
    expect(page.locator("#title")).to_contain_text("No confirmation")
    choose("retry")
    choose("retry")
    choose("report")
    expect(page.locator("#paper")).to_contain_text("£905,000")
    with page.expect_download() as result:
        choose("export")
    data = json.loads(result.value.path().read_text(encoding="utf-8"))
    assert data["balanced"] and len(data["tasks"]) == 3 and data["posted"] == 24000000
    page.locator("#audit > summary").click()
    page.get_by_text("Test a different message locally").click()
    page.locator("#probe").fill("do not send a statement")
    expect(page.locator("#guess")).to_contain_text("Documents")
    page.locator("#ai > summary").click()
    assert "B12" in page.locator("#p1").input_value()
    choose("reset")
    choose("midlands")
    choose("approve")
    choose("queue")
    choose("report")
    expect(page.locator("#paper")).to_contain_text("£965,000")
    assert not errors, errors
    print(f"{width}px passed")


if __name__ == "__main__":
    handler = partial(Quiet, directory=str(Path(__file__).resolve().parents[1]))
    with ThreadingHTTPServer(("127.0.0.1", 0), handler) as server, sync_playwright() as pw:
        browser = pw.chromium.launch()
        Thread(target=server.serve_forever, daemon=True).start()
        try:
            for size in (320, 390, 820, 1440):
                tab = browser.new_page()
                exercise(tab, "http://127.0.0.1:" + str(server.server_port), size)
                tab.close()
        finally:
            browser.close()
            server.shutdown()
