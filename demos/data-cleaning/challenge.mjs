import { gbp, rows } from "../../assets/desk.mjs";
import { prompts, question } from "../../assets/tools.mjs";
const money = n => gbp(n * 100);
const labels = ["Approve L1","Try L2","Try L3","Reverse L1"];

export function assess([master, legacy], actions) {
  const crosswalk = new Map();
  let reason = "Select a supplier to review.";
  for (const step of actions) {
    if (step === 3) {
      crosswalk.delete("L1");
      reason = "Alex reversed L1. Its original invoice link and balance are restored.";
      continue;
    }
    const source = legacy.find(x => x.id === "L" + (step + 1));
    const normal = s => s.toLowerCase().trim().replace(/\s+/g, " ");
    const candidates = master.filter(m => normal(m.name) === normal(source.name));
    const target = candidates[0];
    if (candidates.length !== 1 || !source.entity || source.entity !== target.entity)
      reason = "Keep separate. A similar name cannot override different legal entities.";
    else if (!source.account || source.account !== target.account)
      reason = "Hold. Ask Treasury to verify the bank change independently. No account updated.";
    else {
      crosswalk.set(source.id, target.id);
      reason = "Alex approved " + source.id + " → " + target.id + ". The original bank record stays unchanged.";
    }
  }
  const links = legacy.map((row, i) => ({
    invoice: "ABCD"[i], original: row.id, current: crosswalk.get(row.id) || row.id,
    amount: [1200,700,450,90][i], bank: row.account,
  }));
  const balances = {};
  for (const row of links) balances[row.current] = (balances[row.current] || 0) + row.amount;
  return { reason, links, balances, rows: links.map(row =>
    ["Invoice " + row.invoice + " · " + row.original + " → " + row.current, money(row.amount)]) };
}

async function start() {
  const result = document.querySelector("#challenge #result");
  const controls = document.querySelector("#challenge #controls");
  const actions = [];
  const response = await fetch("browser.json");
  if (!response.ok) throw Error("Records unavailable");
  const data = await response.json();
  const panel = document.querySelector("#challenge details");
  prompts(panel, audit => question(audit, "Which invoices would a merge move?", {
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
