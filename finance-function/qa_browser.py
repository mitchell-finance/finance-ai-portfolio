"""Exercise a running local Finance Function preview with isolated fictional sessions.

Install playwright and Chromium, then run python qa_browser.py [--base http://127.0.0.1:8876].
Pass --channel msedge for installed Edge, --engine webkit or --engine firefox for
additional engines. Optional --axe path/to/axe.min.js enables local WCAG checks.
"""
import argparse
import json
from pathlib import Path
import re
from urllib.parse import urlparse

from playwright.sync_api import sync_playwright, expect


def reconcile(data, late):
    rows, figures = data["records"], data["metrics"]
    assert len(data["agents"]) == 9 and len(rows) == 12
    assert len({row["company"] for row in rows}) == 6
    assert sum(row["amount"] for row in rows) == 1_200_000
    total = 905_000 if late else 965_000
    assert sum(row["balance"] for row in rows) == total == figures["receivables"]
    assert figures["held"] == 665_000 and figures["review"] == total - 665_000
    assert figures["cash"] == 1_200_000 - total
    assert [p["value"] for p in data["forecast"]] == [
        amount + (60_000 if late else 0) for amount in (420_000, 275_000, 180_000, 80_000, 215_000)
    ]
    assert figures["margin"] == 27 and figures["variance"] == -40_000
    assert all(0 <= row["balance"] <= row["amount"] for row in rows)
    assert any(row["company"] == "North" and row["amount"] == 210_000
               and row["balance"] == 0 for row in rows)
    assert any(row["company"] == "Midlands" and row["balance"] == 120_000 for row in rows)
    assert any(row["company"] == "West" and row["amount"] == 60_000
               and row["balance"] == (0 if late else 60_000) for row in rows)


def check_browser(browser, args, width):
    errors, findings = [], []
    ctx = browser.new_context(viewport={"width": width, "height": 840},
                              has_touch=width < 600, reduced_motion="reduce", locale="en-GB")
    ctx.set_default_timeout(15000)
    page = ctx.new_page()
    page.on("pageerror", lambda exc: errors.append(str(exc)))
    page.on("response", lambda res: errors.append((res.status, res.url)) if res.status >= 400 else None)
    page.on("request", lambda r: errors.append(r.url) if not r.url.startswith(args.base + "/") else None)
    page.on("requestfailed", lambda r: errors.append((r.url, r.failure)))
    print(args.engine, width, flush=True)

    def layout(stage, audit=False):
        page.evaluate("document.fonts.ready.then(() => true)")
        page.evaluate("new Promise(done => requestAnimationFrame(() => requestAnimationFrame(() => done(true))))")
        extra = page.evaluate("document.documentElement.scrollWidth - innerWidth")
        assert extra <= 1, (stage, width, extra)
        if args.capture:
            page.screenshot(path=args.capture / f"{args.engine}-{width}-{stage}.png", full_page=True)
        if audit and args.axe:
            if not page.evaluate("!!window.axe"):
                page.evaluate(args.axe.read_text(encoding="utf-8") + "\n;void 0")
            violations = page.evaluate("""async () => (await axe.run(document,{
                runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa']},
                resultTypes:['violations']
            })).violations.map(v => [v.id,v.nodes.length,v.nodes.slice(0,5).map(n=>[n.target,n.failureSummary])])""")
            if violations:
                findings.append((stage, violations))
                print(stage, violations, flush=True)

    def go(name):
        page.locator(f'#nav [data-page="{name}"]').click()

    def action(name, expected):
        with page.expect_response(args.base + "/api/action") as response:
            page.locator(f'[data-action="{name}"]:visible').first.click()
        assert response.value.ok, response.value.text()
        result = response.value.json()
        assert result["phase"] == expected, (name, result)
        if expected not in ("morning", "reported") and name != "hold":
            expect(page.locator("body")).to_contain_text(result["headline"])
        return result

    def export(name):
        with page.expect_download() as download:
            page.locator(f'a[href="/api/{name}"]:visible').first.click()
        return json.loads(download.value.path().read_text(encoding="utf-8"))

    def dialog(control):
        control.focus()
        control.press("Enter")
        panel = page.get_by_role("dialog")
        expect(panel).to_be_visible()
        expect(panel).to_have_accessible_name(re.compile(r".+"))
        assert panel.evaluate("d => d.scrollWidth <= d.clientWidth + 1")
        page.keyboard.press("Escape")
        expect(panel).to_be_hidden()
        expect(control).to_be_focused()

    assert page.goto(args.base + "/desk.html").ok
    expect(page.locator('[data-action="run"]:visible').first).to_be_visible()
    expect(page.locator("body")).to_contain_text(re.compile("fictional", re.I))
    layout("morning", True)
    dialog(page.locator("[data-info]"))
    dialog(page.locator("[data-reset]"))
    dialog(page.locator("svg [data-agent=controller]"))
    review = action("run", "review")
    reconcile(review, False)
    layout("review", True)
    go("agents")
    layout("agents", True)
    cards = page.locator("#content [data-agent]:visible")
    expect(cards).to_have_count(9)
    for card in cards.all():
        dialog(card)
    page.locator("#content button[data-agent=ap]").click()
    blocked = action("hold", "review")
    assert not any(a["id"] == "hold" for a in blocked["actions"])
    assert blocked["metrics"] == review["metrics"]
    assert blocked["source"]["payables"]["quarantined"] and blocked["source"]["payables"]["blocked"]
    page.keyboard.press("Escape")
    go("invoices")
    layout("invoices", True)
    records = page.locator("#content button[data-record]")
    expect(records).to_have_count(12)
    for item in records.all():
        dialog(item)
    go("ai")
    layout("ai", True)
    page.locator("[data-example]").first.click()
    field = page.locator("#challenge")
    field.fill("We dispute the delivery charge and need a credit.")
    with page.expect_response(args.base + "/api/classify") as r:
        field.locator("xpath=ancestor::form").locator("button[type=submit]").click()
    result = r.value.json()
    assert r.value.ok and result["label"] and result["decision"]
    expect(page.locator("body")).to_contain_text(result["decision"])
    ev = export("evaluation")
    labels, stats = ev["results"], ev["summary"]
    assert stats["total"] == len(labels)
    assert stats["correct"] == sum(row["expected"] == row["label"] for row in labels)
    assert stats["missed"] == sum(row["expected"] != "Documents" and row["decision"] != "Hold" for row in labels)
    layout("prediction", True)
    go("overview")
    approved = action("approve", "approved")
    layout("approved")
    previous = ctx.new_page()
    previous.goto(args.base + "/desk.html")
    expect(previous.locator('[data-action="late"]:visible').first).to_be_visible()
    page.reload()
    expect(page.locator('[data-action="late"]:visible').first).to_be_visible()
    revised = action("late", "revised")
    reconcile(revised, True)
    assert revised["revision"] > approved["revision"] and not revised["metrics"]["approved"]
    with previous.expect_response(args.base + "/api/action") as old:
        previous.locator('[data-action="send"]:visible').first.click()
    assert old.value.status in (400, 409) and old.value.json()["error"]
    previous.close()
    layout("revised", True)
    action("approve", "approved")
    lost = action("lose", "lost")
    assert all(a["id"] != "report" for a in lost["actions"])
    assert not lost["metrics"]["tasks"] and len(lost["integration"]["tasks"]) == 3
    assert not lost["integration"]["confirmed"]
    layout("lost", True)
    page.reload()
    expect(page.locator('[data-action="recover"]:visible').first).to_be_visible()
    confirmed = action("recover", "confirmed")
    replay = action("replay", "confirmed")
    assert replay["metrics"] == confirmed["metrics"] and replay["metrics"]["tasks"] == 3
    assert lost["integration"]["tasks"] == replay["integration"]["tasks"]
    assert replay["integration"]["confirmed"] and len(replay["integration"]["attempts"]) == 3
    layout("confirmed")
    go("board")
    expect(page.locator("#content h1")).to_have_text("Ready to prepare the board report")
    final = action("report", "reported")
    expect(page.locator("#content h1")).to_have_text("Board update")
    reconcile(final, True)
    go("activity")
    layout("activity", True)
    go("board")
    layout("board", True)
    board = export("export")
    assert board["metrics"] == final["metrics"] and board["records"] == final["records"]
    assert board["report"] and board["audit"] and board["ai"]
    assert sorted(r["amount"] for r in board["confirmed"]) == [45_000, 75_000, 120_000]
    assert len({r["key"] for r in board["confirmed"]}) == 3
    page.emulate_media(media="print")
    paper = page.locator("body").inner_text()
    assert "905,000" in paper and "240,000" in paper and "665,000" in paper, paper
    if args.engine == "chromium":
        pdf = page.pdf(format="A4", print_background=True)
        assert pdf.startswith(b"%PDF") and len(pdf) > 2000
        if args.capture:
            (args.capture / f"board-{width}.pdf").write_bytes(pdf)
    page.emulate_media(media="screen")
    fresh = browser.new_context()
    independent = fresh.new_page()
    independent.goto(args.base + "/desk.html")
    expect(independent.locator('[data-action="run"]:visible').first).to_be_visible()
    fresh.close()
    page.locator("[data-reset]").click()
    action("reset", "morning")
    action("run", "review")
    action("approve", "approved")
    sent = action("send", "confirmed")
    assert sent["metrics"]["tasks"] == 4
    clean = action("report", "reported")
    reconcile(clean, False)
    assert not errors, errors
    assert not findings, findings
    ctx.close()
    print("PASS both routes, 9 agent panels, classification, approval, refresh, recovery, "
          "replay, report, exports, print, layout and isolated session", flush=True)


if __name__ == "__main__":
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--base", default="http://127.0.0.1:8876")
    ap.add_argument("--engine", choices=["chromium", "webkit", "firefox"], default="chromium")
    ap.add_argument("--channel")
    ap.add_argument("--widths", type=int, nargs="+", default=[1440, 390])
    ap.add_argument("--axe", type=Path)
    ap.add_argument("--capture", type=Path)
    opts = ap.parse_args()
    opts.base = opts.base.rstrip("/")
    if urlparse(opts.base).hostname not in ("127.0.0.1", "localhost", "::1"):
        ap.error("Use a local preview with fictional records.")
    if opts.capture:
        opts.capture.mkdir(exist_ok=True, parents=True)
    with sync_playwright() as pw:
        b = getattr(pw, opts.engine).launch(**({"channel": opts.channel} if opts.channel else {}))
        try:
            for px in opts.widths:
                check_browser(b, opts, px)
        finally:
            b.close()
