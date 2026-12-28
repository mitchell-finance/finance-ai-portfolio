import { gbp, rows } from "../../assets/desk.mjs";
import { prompts, question } from "../../assets/tools.mjs";
const money = n => gbp(n * 100);
const labels = ["Move to week eight","Add two deliveries","Remove extra freight","Approve current version"];

export function assess(data, actions) {
  const { costing, customer } = data;
  const versions = [{ revision:1, weeks:customer.weeks, deliveries:costing.deliveries }];
  const approvals = new Set([1]);
  for (const step of actions) {
    const current = versions.at(-1);
    if (step === 3) {
      if (current.deliveries === costing.deliveries) approvals.add(current.revision);
      continue;
    }
    const next = { ...current };
    if (step === 0) next.weeks = 8;
    else next.deliveries = step === 1 ? 3 : costing.deliveries;
    if (next.weeks !== current.weeks || next.deliveries !== current.deliveries)
      versions.push({ ...next, revision:current.revision+1 });
  }
  const current = versions.at(-1), extra = current.deliveries - costing.deliveries;
  const cost = costing.cost + extra * costing.extra_freight_each;
  const profit = costing.price - cost;
  const available = current.weeks === 8 ? 8 : 4;
  const ready = !extra && approvals.has(current.revision) && available >= customer.first_batch;
  const reason = extra ? "Hold. Two extra deliveries are outside EST-04. Remove them or obtain a new costing."
    : ready ? "Commercial Finance has signed this version for issue. The remaining eight units still need a schedule."
    : "Hold. Commercial Finance must approve this version again.";
  return { reason, ready, versions, cost, profit, rows: [
    ...versions.map(v => ["V" + v.revision + (approvals.has(v.revision) ? " · signed" : " · draft"),
      "Week " + v.weeks + " · " + v.deliveries + (v.deliveries === 1 ? " delivery" : " deliveries")]),
    ["First batch", customer.first_batch + " of " + available + " slots"],
    ["Freight rate", money(costing.extra_freight_each) + " per extra delivery"],
    ["Cost",money(cost)],["Gross profit",money(profit) + " · " + (100*profit/costing.price).toFixed(1)+"%"],
  ] };
}

async function start() {
  const result = document.querySelector("#challenge #result");
  const controls = document.querySelector("#challenge #controls");
  const actions = [];
  const response = await fetch("quote.json");
  if (!response.ok) throw Error("Records unavailable");
  const data = await response.json();
  const panel = document.querySelector("#challenge details");
  prompts(panel, audit => question(audit, "What happens when week six becomes week eight?", {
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
