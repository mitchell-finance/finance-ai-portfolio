import {gbp,rows} from "../../assets/desk.mjs";
const amount=n=>gbp(n*100);

export function review(verified,posted) {
  return {
    verified, posted,
    entries: posted ? [["D23 · J103",750]] : [],
    reversed:false,
  };
}
export function action(state,step) {
  if (!state.verified) return "Hold. S14 proves work on J104 only. Check S13 against the original J103 job.";
  if (step==="post" && !state.posted) {
    state.entries.push(["D23 · J103",750]);
    state.posted=true;
    return "Posted the existing D23 once. J104 keeps invoice I24.";
  }
  if (step==="reverse" && state.posted && !state.reversed) {
    state.entries.push(["Credit CN23 against D23",-750]);
    state.reversed=true;
    return "Finance approved CN23 following the separate cancellation. The original invoice remains on file.";
  }
  return "No change. D23 cannot be billed again and CN23 can be applied only once.";
}

if(typeof document!=="undefined"){
  const panel=document.querySelector("#follow");
  document.querySelector("#workspace").addEventListener("click",e=>{
    if(e.target.matches("#reset,.pick")){panel.hidden=true;return;}
    if(e.target.id!=="run" || !panel.hidden)return;
    const [verified,posted]=Array.from(document.querySelectorAll(".pick[aria-pressed=true]"),b=>Number(b.dataset.index));
    const state=review(verified,posted);
    panel.hidden=false;
    panel.innerHTML=`<small>J103 · Billing register</small>
      <h2>Can the office release D23?</h2>
      <p>Correct the filing of S13 before posting. A filing correction alone never justifies a credit.</p>
      <button>Post D23</button>
      <div role="status"></div>
      <details><summary>Test a later cancellation</summary>
        <p>Separate fictional event · The customer and commercial lead agree to cancel the full charge. Finance must approve a linked credit. Nothing is deleted.</p>
        <button class="secondary">Approve credit CN23</button>
      </details>`;
    const [post,reverse]=panel.querySelectorAll("button");
    function render(note){
      panel.querySelector("[role=status]").innerHTML="<p>"+note+"</p>"+rows([
        ...state.entries,["Net billed on J103",state.entries.reduce((a,[,v])=>a+v,0)]
      ].map(([label,v])=>[label,amount(v)]));
      if(state.posted)post.textContent="Replay D23";
      reverse.disabled=!state.posted || !state.verified;
      if(state.reversed)reverse.textContent="Replay CN23";
    }
    post.onclick=()=>render(action(state,"post"));
    reverse.onclick=()=>render(action(state,"reverse"));
    render(posted?"Posted earlier. Keep the original billing history.":"Draft D23 · £750");
  });
}
