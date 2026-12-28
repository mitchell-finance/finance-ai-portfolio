import {gbp,rows} from "../../assets/desk.mjs";
const amount = n=>gbp(n*100);
export function plan(late,delay) {
  const payments = delay ? [12000,2000] : [14000,0];
  const opening = 12000, settlement = 10000-8500;
  const friday = opening + (late ? 0 : settlement) - payments[0];
  const monday = friday + 5000;
  const tuesday = monday + (late ? settlement : 0) - payments[1];
  return {payments,opening,settlement,friday,monday,tuesday};
}
if (typeof document !== "undefined") {
  const panel = document.querySelector("#follow");
  document.querySelector("#workspace").addEventListener("click",e=>{
    if (e.target.id !== "run") {if (e.target.matches("#reset,.pick")) panel.hidden=true;return;}
    const [late,delay] = Array.from(document.querySelectorAll(".pick[aria-pressed=true]"), button=>Number(button.dataset.index));
    const p=plan(late,delay);
    panel.hidden=false;
    panel.innerHTML='<small>Treasury · Release schedule</small><h2>' +
      (p.friday < 0 ? "Friday needs " + amount(-p.friday) + " more" : "Friday fits the available funds") + "</h2>" +
      rows([
        ["Cleared at opening",amount(p.opening)],
        ["Factor settlement · "+(late?"Tuesday":"Thursday"),amount(p.settlement)],
        ["Friday supplier payment",amount(-p.payments[0])],
        ["Friday close",amount(p.friday)],
        ["Monday collection",amount(5000)],
        ["Tuesday supplier payment",amount(-p.payments[1])],
        ["Tuesday close",amount(p.tuesday)],
      ]) + "<p>" + (p.friday<0 ? "Hold the run. Agree a £2,000 deferral with the supplier before Friday." :
        "Confirm the supplier agrees to defer £2,000 and verify cleared balances before paying.")+
      " The £4,500 Tuesday balance cannot fund an earlier shortfall.</p>";
  });
}
