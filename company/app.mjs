import { books, menus, read, save } from "../assets/company.mjs";
import { gbp, rows, el, draw } from "../assets/desk.mjs";
import { prompts, question } from "../assets/tools.mjs";
import { sequence, investigate } from "./trace.mjs";
let events = read();
// Seed only new tabs. An explicit reset is a valid empty journal.
const hold = ["import","duplicate"];
try {
  if(sessionStorage.getItem("mf.sample.company.v1")===null){
    save(hold);
    events=hold;
  }
} catch { /* The existing storage message appears if a visitor tries to post. */ }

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
  const history=sequence(events);
  const settled=stage==="paid" || stage==="closed";
  const trace=history.map(row=>row.ref+" · "+row.label+" · payable "+gbp(row.payable)+" · margin "+row.margin+"% · bank "+gbp(row.bank));
  const notes = {
    open: "Start with a matched invoice for ten brackets at £45 each, used in goods sold. Use the pre-checked record or start in the invoice desk.",
    posted:
      "The payable reduces forecast cash. The bank has not moved. Try a duplicate that bypasses the normal control.",
    duplicate:
      "Payment blocked. Finance must reject this run. Trace the second charge before authorising a reversal.",
    corrected:
      "The controller reversed the duplicate. The statement now agrees. Treasury must approve the corrected £450 before payment.",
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
    "PO-804 · MY7 · 12 ordered, 10 received at £45. Original statement £450. Now settled.\n" +
    trace.join("\n")+"\n\nJournal entries\n"+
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
      '<div class="snapshot"><div><small>'+(settled?'Statement · settled':stage==='open'?'Supplier invoice':'Supplier statement')+'</small><strong>'+gbp(settled?0:45000)+'</strong></div>'+
      '<div><small>Ledger payable</small><strong>'+gbp(-b.Payables)+'</strong></div>'+
      '<div><small>Duplicate exposure</small><strong>'+gbp(exposure)+'</strong></div></div>'+
      '<div class="outcome ' +
      (exposure ? "warn" : "") +
      '" role="status">' +
      notes[stage] +
      "</div>" +
      '<details id="trace"'+(stage==="duplicate"?"":" open")+'><summary>'+(stage==="duplicate"?"Trace the second charge":"Follow the evidence")+'</summary>'+
      '<p><a target="_blank" rel="noopener" href="../demos/invoice-desk/INV-71.pdf">MY7 · INV-71 ↗</a> · PO-804 covers 12 brackets. Ten received at £45 support £450. The other two have no receipt.</p>'+
      '<ol>'+history.map(row=>'<li><b>'+row.ref+'</b> · '+row.label+'<br>Payable '+gbp(row.payable)+' · margin '+row.margin+'% · bank '+gbp(row.bank)+'</li>').join("")+'</ol>'+
      (events.includes("duplicate")?'<p>The same receipt was counted twice. On £5,000 of sales the extra £450 cost took nine percentage points off gross margin. No extra money left the bank.</p>':'')+'</details>'+
      menus[stage]
        .map(
          ([key, label]) =>
            '<button data-event="' + key + '">' + label + "</button>",
        )
        .join("") +
      (stage==='open'?'<button id="held" class="secondary">Open the £900 hold</button>':'')+
      '<button class="secondary" id="clear">Reset company</button>' +
      (stage==='open'?'<p><a href="../demos/invoice-desk/?company=1">Start from the PDF in the invoice desk</a> and transfer the approved invoice back here.</p>':'')+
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
      el("workspace").querySelector(".outcome").tabIndex=-1;
      el("workspace").querySelector(".outcome").focus();
    } catch {
      alert("Enable session storage for this exercise.");
    }
  };
  document
    .querySelectorAll("[data-event]")
    .forEach(
      (btn) => (btn.onclick = () => update([...events, btn.dataset.event])),
    );
  if(el("held"))el("held").onclick=()=>update(hold);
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
async function compare(alternative){
  const buttons=[el("retry"),el("alias")];
  buttons.forEach(button=>button.disabled=true);
  el("payload").textContent="";
  el("finding").textContent="Reading INV-71…";
  try {
    const source=await fetch("../demos/invoice-desk/INV-71.pdf");
    if(!source.ok)throw Error();
    const result=investigate(await source.text(),alternative);
    el("payload").textContent=JSON.stringify(result,null,2);
    el("finding").textContent=result.response+" · "+(alternative?
      "The request key changed, but INV-71 already used all ten accepted units. No quantity remains for INV-171.":
      "The identical request returned the existing MY7/INV-71 posting.")+
      " One entry for "+gbp(result.postedPence)+". No reversal needed.";
  }catch{
    el("finding").textContent="Unable to verify the supplier PDF. Hold the invoice and try again over HTTP.";
  }finally{
    buttons.forEach(button=>button.disabled=false);
  }
}
el("retry").onclick=()=>compare(false);
el("alias").onclick=()=>compare(true);
