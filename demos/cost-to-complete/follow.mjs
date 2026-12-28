import {gbp,rows} from "../../assets/desk.mjs";
const amount=n=>gbp(n*100);

export function report(original,weeks,verified,match,labourRate,late) {
  if (!verified || !match) return null;
  if(![5,6,7].includes(weeks) || ![0,750].includes(labourRate)) throw Error("Unsupported option");
  const base=original.previous_allowance;
  const delay=weeks-base.weeks;
  const extraLabour=delay*labourRate;
  const hire=weeks*original.revised_quote.weekly_rate;
  const plantChange=hire-base.weeks*base.weekly_rate;
  const cost=original.previous_forecast+extraLabour+plantChange;
  return {cost,delay,extraLabour,plantChange,margin:original.contract-cost,
    outstanding:hire-original.ledger[0].amount,
    cash:extraLabour+plantChange+(late ? 6000:0)};
}
if(typeof document!=="undefined"){
  const panel=document.querySelector("#follow");
  let version=0;
  document.querySelector("#workspace").addEventListener("click",async e=>{
    if(e.target.matches("#reset,.pick")){panel.hidden=true;version++;return;}
    if(e.target.id!=="run" || !panel.hidden)return;
    const token=++version;
    const [period,unconfirmed]=Array.from(document.querySelectorAll(".pick[aria-pressed=true]"),b=>Number(b.dataset.index));
    const weeks=[6,5,7][period];
    panel.hidden=false;
    panel.textContent="Checking the signed forecast…";
    try {
      const r=await fetch("forecast.json");
      if(!r.ok)throw Error();
      const base=await r.json();
      if(token!==version)return;
      panel.innerHTML=`<small>Project review · Board scenario</small>
        <h2>Will the delay affect cash as well as profit?</h2>
        <p>Version 1 · £50,000 cost, £10,000 margin. Test additional fictional assumptions. The contract value stays at £60,000.</p>
        <label>Supplier quote covers
          <select id="scope"><option value="same">Same hire and work</option><option value="other">Other work</option></select>
        </label>
        <label><input type="checkbox" id="labour"> Pay extra labour at £750 per additional week</label>
        <label><input type="checkbox" id="acceptance"> Move the final £6,000 receipt beyond this month</label>
        <button>Prepare board revision</button>
        <div role="status"></div>`;
      const result=panel.querySelector("[role=status]");
      panel.onchange=()=>{result.textContent="Assumptions changed. Rebuild from version 1.";};
      panel.querySelector("button").onclick=()=>{
        const late=panel.querySelector("#acceptance").checked;
        const revised=report(base,weeks,!unconfirmed,panel.querySelector("#scope").value==="same",
          panel.querySelector("#labour").checked?750:0,late);
        if(!revised){result.textContent="Hold version 1. Confirm both the work and the supplier quote.";return;}
        result.innerHTML="<h3>Version 2 · Proposed for approval</h3>"+rows([
          ["Original cost",amount(base.previous_forecast)],
          ["Extra weeks",revised.delay],
          ["Net change in hire",amount(revised.plantChange)],
          ["Extra labour",amount(revised.extraLabour)],
          ["Revised cost",amount(revised.cost)],
          ["Revised margin",amount(revised.margin)],
          ["Hire still to recognise",amount(revised.outstanding)],
          ["Additional cash needed this month",amount(revised.cash)],
        ]) + "<p>Assumes all incremental costs are paid this month. " +
          (late ? "Commercial lead · agree acceptance dates before month-end. The delayed receipt affects cash only."
            : "Commercial lead · confirm acceptance before relying on the final receipt.")+" Rebuilding replaces the proposal.</p>";
      };
    } catch {if(token===version)panel.textContent="Forecast unavailable. Reset and retry.";}
  });
}
