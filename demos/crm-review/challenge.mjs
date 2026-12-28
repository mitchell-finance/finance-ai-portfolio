import { gbp, rows } from "../../assets/desk.mjs";
import { prompts, question } from "../../assets/tools.mjs";
const money = n => gbp(n * 100);
const labels = ["Confirm PO8 · £12,000","Revise PO8 · £16,000","Withdraw PO8","Replay first confirmation"];

export function assess(data, actions) {
  const buyer = data.notes.find(n => n.id === data.candidate.stage_evidence);
  const revisions = [
    {version:1, amount:12000, message:"Buyer confirms the first £12,000."},
    {version:2, amount:16000, message:"Buyer replaces the order with £16,000."},
    {version:3, amount:0, message:"Buyer withdraws PO8. Ask Sales for updated scope."},
  ];
  let latest = { version:0, amount:0, message:buyer.quote };
  for (const step of actions) {
    const event = revisions[step === 3 ? 0 : step];
    if (event.version > latest.version) latest = event;
  }
  const booked = latest.amount;
  const reason = latest.message + (latest.version === 0 ? " Request the actual PO before changing stage."
    : booked ? " Only the confirmed portion counts towards order cover." : "");
  return { reason, booked, open: 48000 - booked, revenue: 0, version: latest.version, rows: [
    ["Sales proposal",data.candidate.stage],["Finance evidence",latest.version ? "PO8 v" + latest.version : buyer.id + " · conditional"],
    ["Confirmed orders",money(booked)],["Unconfirmed pipeline",money(48000 - booked)],["Revenue recognised","£0"],
  ] };
}

async function start() {
  const result = document.querySelector("#challenge #result");
  const controls = document.querySelector("#challenge #controls");
  const actions = [];
  const response = await fetch("meeting.json");
  if (!response.ok) throw Error("Records unavailable");
  const data = await response.json();
  const panel = document.querySelector("#challenge details");
  prompts(panel, audit => question(audit, "Can yesterday’s order override today’s withdrawal?", {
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
