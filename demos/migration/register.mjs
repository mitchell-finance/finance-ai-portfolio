import { Wave, roles, scopes } from "./wave.mjs";

export function register() {
  const waves = scopes.map(s => new Wave(s));
  const el = id => document.getElementById(id);
  const selected = () => waves[el("waveScope").selectedIndex];
  const buttons = [];
  function action(parent,title,perform,disabled = () => false) {
    const b = document.createElement("button");
    b.textContent = title;
    b.onclick = () => { perform(selected()); refresh(); };
    el(parent).append(b);
    buttons.push([b, disabled]);
  }
  action("exceptions","Clear both entries and rerun",w=>w.clearQueue(),w=>w.cleared);
  action("exceptions","Recover S102",w=>w.recoverImport());
  action("recovery","Change mapping",w=>w.changeMapping());
  action("recovery","Interrupt interface",w=>w.outage(),w=>!w.online);
  action("recovery","Restore and replay",w=>w.replay());
  action("recovery","Roll back staging",w=>w.rollback());
  for (const role of roles) action("approvers","Sign · " + role,w=>w.sign(role),
    (w,blocked)=>blocked || w.signatures.has(role) ||
    (role === roles.at(-1) && w.signatures.size !== 3));
  action("board","Record board decision",w=>w.decide());
  action("board","Download both decisions",()=>{
    const href = URL.createObjectURL(new Blob([
      "Independent migration exercise · fictional data\n\n",
      waves.map(w=>w.handover()).join("\n\n"),
    ],{type:"text/plain;charset=utf-8"}));
    const a = document.createElement("a");
    a.download = "cutover-decisions.txt";
    a.href = href;
    a.click();
    setTimeout(()=>URL.revokeObjectURL(href),1000);
  });
  function refresh() {
    const w = selected(), {issues,evidence} = w.inspect();
    el("waveStatus").textContent = waves.map(x => x.scope + " v" + x.version + " · " +
      (x.released ? "Released" : "Hold")).join("　/　");
    el("waveEvidence").textContent = [...evidence,...issues].join("\n");
    el("exceptions").hidden = w.scope !== "Subscriptions";
    el("recovery").querySelector("button").textContent =
      w.mapping ? "Change mapping" : "Restore mapping";
    for (const [button,disabled] of buttons) button.disabled = disabled(w,issues.length>0);
    el("approvalStatus").textContent = "Signed · " + ([...w.signatures].join(", ")||"none");
    el("latest").textContent = w.log.at(-1);
    el("waveLog").textContent = w.handover();
  }
  el("waveScope").onchange = refresh;
  const follow = () => { if (location.hash === "#programme") el("programme").open = true; };
  window.addEventListener("hashchange",follow);
  follow();
  refresh();
  return phase=>{waves[0].setCutover(phase);refresh();};
}
