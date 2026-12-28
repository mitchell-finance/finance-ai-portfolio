import { gbp, rows } from "../../assets/desk.mjs";
import { prompts, question } from "../../assets/tools.mjs";
const money = n => gbp(n * 100);
const labels = ["Return enquiry","Authorise SDR-West","Approve handover","Record human outreach","Try excluded L09"];

export function assess(data, actions) {
  const records = data["00"];
  const lead = records.find(r => r.lead_id === "L12");
  let owner = lead.expected_owner, human = Boolean(lead.contacted_at), task = null;
  let reason = "Review L12 before assigning a follow-up.";
  for (const step of actions) {
    if (step === 0) reason = "The same person returned. Keep the existing lead.";
    if (step === 1) {
      owner = "SDR-West";
      if (task) task.owner = owner;
      reason = "Sales Operations authorised the new owner.";
    }
    if (step === 2 || step === 4) {
      const row = step === 4 ? records.find(r => r.lead_id === "L09") : lead;
      if (row.outcome !== "Follow-up overdue" || row.contacted_at || human)
        reason = row.lead_id === "L09" ? "L09 duplicates L01. No new task." : "Human outreach recorded. Do not chase again.";
      else if (task) reason = "Existing task confirmed. No duplicate created.";
      else {
        task = { ref: "FOLLOW-L12", lead: row.lead_id, owner, action: "Call the returning contact" };
        reason = "One task created against L12. No outreach sent.";
      }
    }
    if (step === 3) {
      human = true;
      task = null;
      reason = "Contact logged. Close the task and check commercial evidence before forecasting a sale.";
    }
  }
  return { reason, task, human, rows: [
    ["Latest owner",owner], ["Human outreach", human ? "Yes" : "None"],
    ["Open tasks",task ? "1 · " + task.ref : "0"],
    ["Assigned to", task ? task.owner : "Nobody"],
  ] };
}

async function start() {
  const result = document.querySelector("#challenge #result");
  const controls = document.querySelector("#challenge #controls");
  const actions = [];
  const response = await fetch("browser.json");
  if (!response.ok) throw Error("Records unavailable");
  const data = await response.json();
  const panel = document.querySelector("#challenge details");
  prompts(panel, audit => question(audit, "Who gets the task if the owner changes?", {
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
