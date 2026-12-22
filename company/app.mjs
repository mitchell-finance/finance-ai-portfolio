import { books, menus, read, save } from "../assets/company.mjs";
import { gbp, rows, el, draw } from "../assets/desk.mjs";
import { prompts, question } from "../assets/tools.mjs";
let events = read();
prompts(el("ai"), (audit) =>
  question(
    audit,
    "Mill Lane Engineering. GBP amounts in pence. Invoice INV-71 is valid once only. Reconcile cash, supplier balance and gross profit.",
    books(events),
  ),
);
function display() {
  const {
    stage,
    balances: b,
    profit,
    forecast,
    exposure,
    journal,
    margin,
  } = books(events);
  const notes = {
    open: "Start with a matched invoice for ten brackets at £45 each, used in goods sold. Use the pre-checked record or start in the invoice desk.",
    posted:
      "The payable reduces forecast cash. The bank has not moved. Try a duplicate that bypasses the normal control.",
    duplicate:
      "Payment blocked. The supplier statement shows £450, but payables show £900. Follow the second entry and reverse it.",
    corrected:
      "The reversal keeps both entries visible. The supplier balance agrees to the statement again.",
    paid: "The bank has fallen by £450. Paying a recorded liability leaves gross profit unchanged.",
    closed:
      "The month is ready for the board. Download the report with its journal references.",
  };
  const text =
    "Mill Lane Engineering · Fictional month-end\nSales £5,000 · Direct costs " +
    gbp(b.Materials) +
    " · Gross profit " +
    gbp(profit) +
    " (" +
    margin.toFixed(1) +
    "%).\nThe £450 cost of ten brackets reduced gross margin from 40% to 31%. " +
    (events.includes("reverse")
      ? "We reversed a duplicate before release. This restored £450 of gross profit. "
      : "") +
    "One supplier payment cleared INV-71. Closing cash " +
    gbp(b.Bank) +
    ". Outstanding supplier balance " +
    gbp(-b.Payables) +
    ".\nAction for Finance: reconcile invoice references and supplier statements before the next run.\n\n" +
    journal
      .map(
        (r) =>
          r.ref + " · Dr " + r.debit + " / Cr " + r.credit + " " + gbp(r.pence),
      )
      .join("\n");
  draw(
    '<ol class="steps">' +
      ["Open", "Invoice", "Payment", "Board"]
        .map(
          (s, i) =>
            '<li class="' +
            (i ===
            (stage === "open"
              ? 0
              : stage === "paid"
                ? 2
                : stage === "closed"
                  ? 3
                  : 1)
              ? "current"
              : "") +
            '">' +
            s +
            "</li>",
        )
        .join("") +
      "</ol>" +
      '<div class="outcome ' +
      (exposure ? "warn" : "") +
      '" role="status">' +
      notes[stage] +
      "</div>" +
      menus[stage]
        .map(
          ([key, label]) =>
            '<button data-event="' + key + '">' + label + "</button>",
        )
        .join("") +
      '<button class="secondary" id="clear">Reset company</button>' +
      '<div class="split"><article><small>Management accounts</small><strong class="metric">' +
      margin.toFixed(1) +
      "% gross margin</strong>" +
      rows([
        ["Sales", "£5,000"],
        ["Materials", gbp(b.Materials)],
        ["Gross profit", gbp(profit)],
      ]) +
      '</article><article><small>Bank after recorded liabilities</small><strong class="metric">' +
      gbp(forecast) +
      "</strong>" +
      rows([
        ["Bank today", gbp(b.Bank)],
        ["Supplier balance", gbp(-b.Payables)],
        ["Duplicate exposure", gbp(exposure)],
      ]) +
      "</article></div>" +
      (stage === "closed"
        ? "<article><h2>Board report</h2><pre>" +
          text +
          '</pre><button id="download">Download board report</button></article>'
        : "") +
      '<h2>Journal · GBP</h2><div class="scroll"><table><thead><tr><th>Reference</th><th>Debit</th><th>Credit</th><th>Value</th></tr></thead><tbody>' +
      journal
        .map(
          (r) =>
            "<tr><td>" +
            r.ref +
            "</td><td>" +
            r.debit +
            "</td><td>" +
            r.credit +
            "</td><td>" +
            gbp(r.pence) +
            "</td></tr>",
        )
        .join("") +
      "</tbody></table></div>" +
      '<p>Review the same company balance in the <a href="../demos/invoice-desk/?company=1">invoice desk</a>, <a href="../demos/payment-run/?company=1">payment run</a> or <a href="../demos/margin-review/?company=1">margin review</a>. Each page keeps its original exercise separate.</p>',
  );
  const update = (next) => {
    try {
      save(next);
      events = next;
      display();
    } catch {
      alert("Enable session storage for this exercise.");
    }
  };
  document
    .querySelectorAll("[data-event]")
    .forEach(
      (btn) => (btn.onclick = () => update([...events, btn.dataset.event])),
    );
  el("clear").onclick = () => update([]);
  if (el("download"))
    el("download").onclick = () => {
      const a = document.createElement("a");
      a.download = "mill-lane-board.txt";
      a.href = URL.createObjectURL(new Blob([text], { type: "text/plain" }));
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    };
}
display();
window.addEventListener("pageshow", () => {
  events = read();
  display();
});
