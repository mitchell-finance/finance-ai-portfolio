import {books} from "../assets/company.mjs";
import {order, extract, checks, post, remaining} from "../demos/invoice-desk/model.mjs";

const labels = {
  import: "Finance posts INV-71 against the ten accepted brackets",
  duplicate: "A historic import bypasses the check. Finance rejects the payment run",
  reverse: "Controller reverses only the replay. The original invoice remains payable",
  pay: "Treasury approves the £450 balance and pays the supplier once",
  close: "Finance prepares the board report"
};

export function sequence(events) {
  return events.map((event, i) => {
    const {balances, margin, journal} = books(events.slice(0, i+1));
    return {
      label: labels[event],
      ref: event==="close" ? "Board" : journal.at(-1).ref,
      bank: balances.Bank, payable: Math.abs(balances.Payables), margin,
    };
  });
}

// Compare two independent requests in an isolated register. The shared journal
// remains unchanged even if a request fails or the document cannot be read.
export function investigate(pdf, alternative){
  const doc=extract(pdf), register=new Map();
  if(doc.ref!=="INV-71" || doc.units!==order.accepted || checks(doc).length)
    throw Error("The source invoice does not support this case.");
  post(register,doc,true);
  const request={...doc,ref:alternative?"INV-171":doc.ref};
  const issues=alternative?checks(request,register):[];
  const response=issues.length?"Hold":post(register,request,true);
  return {request,response,issues,entries:register.size,unitsLeft:remaining(register),
    originalKey:doc.supplier+"/"+doc.ref,postedPence:register.get("MY7/INV-71").total};
}
