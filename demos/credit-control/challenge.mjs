import { gbp, rows } from "../../assets/desk.mjs";
import { prompts, question } from "../../assets/tools.mjs";
const money = n => gbp(n * 100);
const labels = ["Allocate £500","Settle in full","Open dispute","Transfer to factor","Review for approval"];

export function assess(data, actions) {
  const invoice = data.invoices.find(r => r.reference === "DEMO-101");
  const original = invoice.gross_pence - invoice.received_pence;
  let balance = original, state = invoice.status, draft = original, checked = false;
  const events = new Set();
  for (const step of actions) {
    if (step === 4) {
      draft = balance;
      checked = true;
      continue;
    }
    if (events.has(step)) continue;
    events.add(step);
    if (step === 0) balance = Math.max(0, balance - 50000);
    if (step === 1) balance = 0;
    if (step === 2) state = "disputed";
    if (step === 3) state = "factored";
    checked = false;
  }
  const blocked = !balance || state !== "open" || invoice.due_date >= data.checked_at.slice(0,10);
  const ready = checked && !blocked && balance === draft;
  const reason = !balance ? "Settled. Cancel the reminder."
    : state === "disputed" ? "Suppress the draft. The account manager must check the signed job record."
    : state === "factored" ? "Suppress the draft. The factor owns collection."
    : blocked ? "Hold for a review of status and due date."
    : ready ? "Finance can approve the refreshed amount. No message has been sent."
    : draft !== balance ? "Draft superseded. Review the latest balance before approval."
    : "Draft waiting for a fresh ledger check.";
  return { ready, balance, reason, rows: [
    ["Original draft", money(original / 100)], ["Current balance", money(balance / 100)],
    ["Eligible for approval", ready ? money(draft / 100) : "None"],
  ] };
}

async function start() {
  const result = document.querySelector("#challenge #result");
  const controls = document.querySelector("#challenge #controls");
  const actions = [];
  const response = await fetch("data/first-review.json");
  if (!response.ok) throw Error("Records unavailable");
  const data = await response.json();
  const panel = document.querySelector("#challenge details");
  prompts(panel, audit => question(audit, "What if £500 arrives after I write the reminder?", {
    assumptions: document.querySelector("#challenge p").textContent,
    events: actions.map(i => labels[i]), result: assess(data, actions),
  }));
  function render() {
    const check = assess(data, actions);
    result.innerHTML = rows(check.rows) + '<p class="outcome"></p>';
    result.querySelector("p").textContent = check.reason;
    panel.querySelector("textarea").hidden = true;
    panel.querySelector("textarea").value = "";
    panel.querySelector("[role=status]").textContent = "";
  }
  [...labels, "Restart this test"].forEach((label, step) => {
    const button = document.createElement("button");
    button.textContent = label;
    button.className = "secondary";
    button.onclick = () => {
      if (step === labels.length) actions.length = 0;
      else actions.push(step);
      render();
    };
    controls.append(button);
  });
  render();
}
if (typeof document !== "undefined")
  start().catch(() => {
    document.querySelector("#challenge #result").textContent = "Reload to check the source records before proceeding.";
  });
