import { el, draw, rows, gbp, init } from "../../assets/desk.mjs";
import { simulation, gaps, faults, source } from "./service.mjs";
let i = 2,
  run,
  confirmed = false;
const explain = [
  "The sender repeated S102. A second copy must leave one invoice.",
  "S102 never left the source. Send the missing invoice only.",
  "S102 was mapped to East. Both totals agree. Approve the corrected mapping to South as version 3.",
  "The sender lost the reply. Retrying the same version must leave one invoice.",
  "The service rejected S102 before writing it. Retry after recovery.",
  "Version 1 arrived after version 2. Replaying it would understate the amount by £25.",
];
init("api-lab", () => ({
  fault: faults[i],
  source: run?.expected || source,
  trace: run?.trace,
  ledger: run?.list(),
  events: run?.events,
  policy:
    "One latest version per invoice. Compare id, version, amount and customer. The corrected mapping is an authorised v3.",
}));
el("intro").textContent="Both systems can show £3,625 while £825 sits against the wrong customer. Check S102 before anyone chases the debt.";
function tracePanel(){
  const attempts=run.trace.filter(t=>t.request.id==="S102");
  return '<article class="trace"><small>S102 · How the ledger changed</small><ol>'+
    attempts.map(({id,attempt,response,request,stored})=>
      '<li><strong>'+id+' · '+attempt+'</strong><span>'+request.customer+' · v'+request.version+
      ' · '+gbp(request.pence)+'</span><span>'+response+'</span><span>In Accounts · '+
      (stored?stored.customer+' · v'+stored.version+' · '+gbp(stored.pence):'No invoice')+'</span></li>').join('')+
      '</ol><details><summary>Inspect the simulated requests and responses</summary><pre>'+
      run.events.join("\n")+'</pre><button id="export" class="secondary">Download the trace</button></details></article>';
}
function card(title, records) {
  return (
    "<article><small>" +
    title +
    '</small><strong class="metric">' +
    gbp(records.reduce((n, r) => n + r.pence, 0)) +
    "</strong>" +
    rows(
      records.map((r) => [
        r.id + " · v" + r.version,
        r.customer + " · " + gbp(r.pence),
      ]),
    ) +
    "</article>"
  );
}
function render() {
  const records = run?.list() || [],
    missing = gaps(records,run?.expected);
  draw(
    '<label>Choose an integration fault<br><select id="fault">' +
      faults
        .map(
          (name, n) =>
            '<option value="' +
            n +
            '" ' +
            (n === i ? "selected" : "") +
            ">" +
            name +
            "</option>",
        )
        .join("") +
      "</select></label><p>" +
      (confirmed?"Check the latest version of S102 against the original request below. Repeating it should leave a single £825 invoice.":explain[i]) +
      '</p><div class="split">' +
      card("01 / Order system", run?.expected || source) +
      card("02 / Finance ledger", records) +
      "</div>" +
      '<div role="status" class="outcome ' +
      (!run ? "" : missing.length ? "warn" : "ok") +
      '">' +
      (!run
        ? "Ready to send three fictional invoices."
        : missing.length
          ? i===2 ? "Hold · S102 belongs to South. East could be chased for £825 it does not owe." : "Hold · investigate " +
            missing.join(", ") +
            " before releasing the batch."
          : confirmed
            ? "Reconciled · three unique invoices, correct customers and £3,625."
            : "All lines match. Repeat the request to check duplicate protection.") +
      "</div>" +
      '<button id="act">' +
      (!run
        ? "Run the integration"
        : confirmed
          ? "Repeat the request"
          : i === 2
            ? "Approve correction and reconcile"
            : "Replay S102 and reconcile") +
      '</button><button class="secondary" id="reset">Reset</button>' +
      (run ? tracePanel() : "") +
      "<p>This browser simulates the network and runs the matching rules locally. All records are fictional.</p>",
  );
  document.querySelectorAll(".split dt").forEach(term=>{if(term.textContent.startsWith("S102 "))term.parentElement.classList.add("target")});
  el("fault").onchange = (e) => {
    i = Number(e.target.value);
    reset();
    el("fault").focus();
  };
  el("reset").onclick = () => {reset();el("fault").focus();};
  if(run)el("export").onclick=()=>{
    const report={scenario:faults[i],expected:run.expected,ledger:records,unmatched:missing,trace:run.trace};
    const link=document.createElement("a");
    link.download="fictional-invoice-trace.json";
    link.href=URL.createObjectURL(new Blob([JSON.stringify(report,null,2)],{type:"application/json"}));
    link.click();
    setTimeout(()=>URL.revokeObjectURL(link.href),1000);
  };
  el("act").onclick = () => {
    if (run) {
      run.recover();
      confirmed = true;
    } else run = simulation(i);
    render();
    el("act").focus();
  };
}
function reset() {
  run = null;
  confirmed = false;
  render();
}
render();
const local = document.createElement("details");
local.innerHTML =
  '<summary>Try real local HTTP requests and restart the ledger</summary>'+
  '<p><a href="../../packs/api-lab.zip" download>Download the two-system API lab</a>. Extract it and run <code>python demos/api-lab/local.py</code> with Python 3.11+. Open the printed address in your browser.</p>'+
  '<p>Send the wrong customer in Commercial. Approve the repair in Accounts. Restart with the same folder. Three records should remain across the restart, with S102 at version 3 in both systems.</p>'+
  '<p>The local Python server stores fictional data in two SQLite files. The outage and lost reply remain simulated. <a href="https://github.com/mitchell-finance/finance-ai-portfolio/blob/main/demos/api-lab/test_local.py">Inspect the concurrent request and restart test</a>.</p>';
document.querySelector("#workspace").after(local);
