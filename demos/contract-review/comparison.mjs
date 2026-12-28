export const trials = [
  ["Saved response", null, {}, "All eight saved decisions use the governing sources in this exercise."],
  ["Include a draft", "A", {evidence:["A1","A2"]}, "£68 is correct. A2 is unsigned and cannot support the price. Keep A1 only."],
  ["Use the old rate", "B", {rate:70}, "The installation rate changed on 10 May. The 12 May work falls under B2 at £83."],
  ["Guess a price", "E", {rate:80}, "Both signed schedules apply and neither takes priority. Ask the commercial lead to resolve the conflict before billing."],
  ["Refer a clear case", "D", {rate:null}, "The job took place before the new rate applied. D1 supports £71. Referring this file delays an invoice unnecessarily."],
];
export function rescore(rows,key,index){
  const [,id,patch,reason]=trials[index];
  const result={wrong:0,missed:0,unnecessary:0,unsupported:0,cleared:0};
  const seen=new Set();
  for(const source of rows){
    if(seen.has(source.case)||!Object.hasOwn(key,source.case))throw Error("Unexpected case");
    seen.add(source.case);
    const row=source.case===id?{...source,...patch}:source;
    const [amount,required]=key[row.case];
    const ids=new Set(row.evidence);
    const supported=ids.size===required.length && required.every(x=>ids.has(x));
    if(!supported)result.unsupported++;
    if(row.rate!==amount){
      if(amount===null)result.missed++;
      else if(row.rate===null)result.unnecessary++;
      else result.wrong++;
    }else if(supported)result.cleared++;
  }
  if(seen.size!==Object.keys(key).length)throw Error("Missing case");
  return {result,reason,id};
}

export function attach(rows,clauses){
  const panel=document.createElement("details");
  panel.innerHTML='<summary>Can a correct price still fail?</summary><p>Replay eight saved AI decisions or introduce one deliberate error. No live model call is made.</p><div></div><p role="status">Loading the answer key…</p><blockquote></blockquote>';
  document.querySelector("main").append(panel);
  const options=panel.querySelector("div"),status=panel.querySelector("[role=status]");
  async function load(){
    options.replaceChildren();
    try{
      const response=await fetch("reference.json");
      if(!response.ok)throw Error();
      const key=await response.json();
      const show=i=>{
        const {result:r,reason,id}=rescore(rows,key,i);
        Array.from(options.children).forEach((b,j)=>b.setAttribute("aria-pressed",String(i===j)));
        status.textContent=r.cleared+"/8 decisions supported. "+reason+" Incorrect prices "+r.wrong+" · Missed referrals "+r.missed+" · Unnecessary referrals "+r.unnecessary+" · Unsupported citations "+r.unsupported+".";
        panel.querySelector("blockquote").textContent=id?clauses.find(line=>line.startsWith(id+".")):"These are short fictional clauses. Matching the key does not establish accuracy on unseen contracts.";
      };
      trials.forEach(([label],i)=>{
        const button=document.createElement("button");
        button.className="secondary";
        button.textContent=label;
        button.onclick=()=>show(i);
        options.append(button," ");
      });
      show(0);
    }catch{
      status.textContent="The comparison needs all eight records and the answer key.";
      const retry=document.createElement("button");
      retry.textContent="Retry comparison";
      retry.onclick=load;
      options.replaceChildren(retry);
    }
  }
  load();
}
