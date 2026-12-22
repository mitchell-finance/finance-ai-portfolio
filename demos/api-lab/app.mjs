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
  source,
  ledger: run?.list(),
  events: run?.events,
  policy:
    "One latest version per invoice. Compare id, amount and customer. The corrected mapping is an authorised v3.",
}));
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
    missing = gaps(records);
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
      explain[i] +
      '</p><div class="split">' +
      card("01 / Order system", source) +
      card("02 / Finance ledger", records) +
      "</div>" +
      '<div role="status" class="outcome ' +
      (!run ? "" : missing.length ? "warn" : "ok") +
      '">' +
      (!run
        ? "Ready to send three fictional invoices."
        : missing.length
          ? "Hold · investigate " +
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
      (run
        ? "<article><small>Request history · simulated transport</small><pre>" +
          run.events.join("\n") +
          "</pre></article>"
        : "") +
      "<p>The two systems run in this browser. The optional local HTTP server uses the same ledger rules. No external records change.</p>",
  );
  el("fault").onchange = (e) => {
    i = Number(e.target.value);
    reset();
  };
  el("reset").onclick = reset;
  el("act").onclick = () => {
    if (run) {
      run.recover();
      confirmed = true;
    } else run = simulation(i);
    render();
  };
}
function reset() {
  run = null;
  confirmed = false;
  render();
}
render();
const local = document.createElement("p");
local.innerHTML =
  '<a href="../../packs/api-lab.zip" download>Download the two-system API lab</a> · Extract it and run <code>python demos/api-lab/local.py</code> with Python 3.11+. Open the printed address to try the persistent Commercial and Accounts views.';
document.querySelector("#workspace").after(local);
