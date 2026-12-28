import { init, draw, el, rows, trail, gbp } from "../../assets/desk.mjs";
import { exercises } from "../../assets/exercises.mjs";
import { loadCase, reconcile, credit } from "./bill.mjs";

const choices = [0, 0, 0, 0], log = [], credits = new Map();
const controls = [...exercises["first-bill"].controls,
  ["Service map", "Both linked", "Missing SUB-884"],
  ["Usage trial", "Recurring only", "Round each event", "Round once per month"]];
const active = () => choices.map((i,k) => controls[k][i+1]);
let data;
function render(show = false, outcome = "") {
  const bill = reconcile(data, choices);
  const verdict = bill.held ? "Hold the bill" : "Ready for UK Finance";
  const controlsHtml = controls.map(([label, ...options], k) =>
    "<fieldset><legend>" + label + "</legend>" + options.map((text,i) =>
      '<button class="secondary pick" data-field="' + k + '" data-index="' + i +
      '" aria-pressed="' + (choices[k] === i) + '">' + text + '</button>').join("") + "</fieldset>").join("");
  const map = bill.map.find(r => r.uk_order === "ORD-29");
  const decision = show ? '<div class="outcome ' + (bill.held ? "warn" : "ok") +
    '"><strong class="metric">' + gbp(bill.total) + ' · ' + verdict +
    '</strong>' + (bill.issues.join(" ") || "Group Billing has matched the trial. UK Finance owns release.") + '</div>' : "";
  draw('<p>FH01 · June before VAT. Try the offsetting charge and credit, then clear the queue and reconcile again.</p>' +
    controlsHtml + '<div class="split" id="records"><article><small>UK contract · switch 15 June</small>' +
    '<h2>Charge from activation</h2><p>Ordered 10 June. Activated 16 June. The second circuit runs for 15 of 30 days.</p>' +
    rows(bill.lines.map(l => [l.service + " · " + l.days + " days", gbp(l.expected)])) +
    '<p>ORD-29 → ACT-35 → ' + (map ? map.group_subscription : "missing link") + ' → JUN-02</p></article>' +
    '<article><small>Group trial · before VAT</small><h2>' + gbp(bill.total) + ' awaiting release</h2>' +
    rows([...bill.lines.map(l => [l.service, gbp(l.actual)]), ...(choices[3] ? [["Usage",gbp(bill.billedUsage)]] : [])]) +
    '<p><b>UK queue · ' + bill.pending.length + ' pending · ' + gbp(bill.queued) + ' net</b></p>' +
    (bill.pending.length ? rows(bill.pending.map(r => [r.service, gbp(Math.round(Number(r.gbp)*100))])) +
      '<p>Pending instructions have not been invoiced.</p>' : '<p>Clear. No UK instructions pending.</p>') +
    '</article></div>' +
    (choices[3] ? '<p>Three usage events at £0.005 each. Rounding each gives ' + gbp(bill.rates.separate) +
      '. The contract rounds £0.015 once to ' + gbp(bill.rates.monthly) + '.</p>' : '') +
    '<button id="run">Reconcile June</button><button class="secondary" id="reset">Start again</button>' +
    '<div id="answer" role="status">' + decision +
    (outcome ? '<p>' + outcome + ' INV-JUN / JUN-02 · ' + credits.size + ' credit · <b>' +
      gbp(bill.total - credits.get("UK-CR-40")) + ' net billed.</b> Internal settlement still needs UK and Group Finance review.</p>' : '') +
    '</div>' + (show && !bill.held ?
      '<button id="credit">' + (credits.size ? "Retry UK-CR-40" : "Simulate issue and post £40 credit") + '</button>' : '') +
    '<p>UK Finance owns release. Each selection starts a separate fictional trial. No invoice is sent.</p>' +
    '<div id="history">' + (log.length ? trail(log) : "") + '</div>');
  for (const button of document.querySelectorAll(".pick")) button.onclick = () => {
    const { field, index } = button.dataset;
    choices[field] = Number(index);
    credits.clear();
    render();
    document.querySelector('[data-field="' + field + '"][data-index="' + index + '"]').focus({preventScroll:true});
  };
  el("reset").onclick = () => { choices.fill(0); log.length = 0; credits.clear(); render(); };
  el("run").onclick = () => {
    const text = active().join(" · ") + " → " + gbp(bill.total) + " · " + verdict;
    if (log.at(-1) !== text) log.push(text);
    render(true, credits.size ? "Existing credit retained." : "");
    el("answer").scrollIntoView({block:"nearest"});
  };
  if (el("credit")) el("credit").onclick = () => {
    const outcome = credit(bill,credits);
    if (log.at(-1) !== outcome) log.push(outcome);
    render(true,outcome);
    el("credit").focus();
  };
}
try {
  data = await loadCase(async file => {
    const response = await fetch(file);
    if (!response.ok) throw Error(file);
    return response.text();
  });
  init("first-bill", () => ({ contract: data.contract, selections: active(), bill: reconcile(data,choices),
    usageEvents: data["usage-events"], credits: [...credits], log, amounts: "Amounts in pence except source GBP fields. UK Finance owns release." }));
  render();
} catch {
  el("workspace").textContent = "Hold the bill. Reload to retrieve the missing billing records.";
}
