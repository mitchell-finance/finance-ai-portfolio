import {gbp,rows} from "../../assets/desk.mjs";
const amount = n=>gbp(n*100);

export function revise(pack, invoice, role, closed, prior) {
  const a=pack.accrual;
  const original=pack.revenue_gbp-pack.other_costs_gbp-a.gbp;
  if (prior) {
    if (prior.id!==invoice.invoice || prior.cost!==invoice.net_gbp ||
        prior.work!==invoice.work_ref || prior.job!==invoice.job)
      throw Error("Changed invoice. Refer it to the Finance Director.");
    return prior;
  }
  if (closed || role!=="Finance Director" || !invoice.work_ref ||
      invoice.work_ref!==a.work_ref || invoice.job!==a.job ||
      invoice.work_completed>pack.period_end || invoice.work_completed.slice(0,7)!==pack.period_end.slice(0,7))
    return null;
  const movement=a.gbp-invoice.net_gbp;
  const profit=pack.revenue_gbp-pack.other_costs_gbp-invoice.net_gbp;
  if (profit!==original+movement) throw Error("Reconcile before reissuing");
  return {id:invoice.invoice,job:invoice.job,work:invoice.work_ref,cost:invoice.net_gbp,
    original, movement, profit, released:a.gbp};
}
if (typeof document !== "undefined") {
  const panel=document.querySelector("#follow");
  const json=async filename=>{
    const r=await fetch(filename);
    if(!r.ok) throw Error("No record");
    return r.json();
  };
  let version=0;
  document.querySelector("#workspace").addEventListener("click",async e=>{
    if(!e.target.matches("#reset,.pick,#run"))return;
    if(e.target.id==="run" && !panel.hidden)return;
    const token=++version;
    if(e.target.id!=="run"){panel.hidden=true;return;}
    const [ref,closed]=Array.from(document.querySelectorAll(".pick[aria-pressed=true]"),b=>Number(b.dataset.index));
    panel.hidden=false;
    panel.textContent="Checking the issued pack…";
    try {
      const [pack,invoice]=await Promise.all([json("issued.json"),json("invoice.json")]);
      if(version!==token)return;
      invoice.work_ref=["W8","W9",null][ref];
      let current=null;
      panel.innerHTML=`<small>October reporting · Reissue control</small>
        <h2>Who can replace the issued pack?</h2>
        <p>Version 1 · £42,000. Check the work reference and period above. Only the Finance Director can approve reopening.</p>
        <button class="secondary">Try as preparer</button><button>Approve as Finance Director</button>
        <div role="status"></div>`;
      const [preparer,director]=panel.querySelectorAll("button");
      function attempt(role) {
        const repeat=!!current;
        current=revise(pack,invoice,role,closed,current);
        panel.querySelector("[role=status]").innerHTML=current ?
          (repeat ? "<p>INV-47 already recognised. No further journal.</p>" : "<p>Version 2 is current. Version 1 retained.</p>")+
          rows([["Version 1",amount(current.original)],["Release J17 / W8",amount(current.released)],
          ["Recognise INV-47",amount(-current.cost)],["Movement",amount(current.movement)],
          ["Version 2 · current",amount(current.profit)],["Unexplained",amount(current.original+current.movement-current.profit)]]) :
          "<p>Version 1 stays current. "+(ref?"Work reference missing or different. Keep the accrual.":closed?"October is closed. Refer the timing decision.":"The preparer cannot reopen October.")+"</p>";
        if(current){preparer.disabled=true;director.textContent="Replay INV-47";}
      }
      preparer.onclick=()=>attempt("Preparer");
      director.onclick=()=>attempt("Finance Director");
    } catch { if(version===token) panel.textContent="Could not load the pack. Retry the review."; }
  });
}
