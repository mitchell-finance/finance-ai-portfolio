import {matchReceipt} from './match.mjs';

// One commercial claim. The order and the receiving decision have separate revisions.
export function correction({changed=false,accepted=36,posted=false}={}){
  if(![36,48].includes(accepted) || (posted && changed)) throw Error("Unsupported posting");
  const revision=changed?4:3, receipt=accepted===36?2:1;
  const rule=matchReceipt({revision,approved:3,receipt,reviewed:1,accepted,prior:12,units:36});
  const claim=posted?rule.unsupported*4500:0;
  return {rule,receipt,postedPence:posted?162000:0,claim,credit:0,
    history:[posted?"AP-47 posted 36 units against 48 accepted, less 12 already billed.":"AP-47 remains a draft.",
      "Receipt v"+receipt+" · "+accepted+" accepted · "+rule.available+" available for this invoice."]};
}
export function credit(state){
  if(!state.claim || state.credit) return false;
  state.credit=state.claim;
  state.claim=0;
  state.history.push("CN-47 · Finance posted the £540 credit against AP-47. The original entry remains.");
  return true;
}
