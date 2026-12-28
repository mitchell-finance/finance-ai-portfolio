import { matches, review, train } from "./engine.mjs";

export function score(data) {
  const classify=train(data.training);
  const choice=matches(data)[1];
  const pair = "INV-1042 and INV-1057";
const challenges = [
 ['review',data.notes[0]],['review','We paid '+pair+'.'],['review','Payment for '+pair+' was made today.'],
 ['hold','We have yet to pay '+pair+'.'],['hold','We never settled '+pair+'.'],['hold','We were unable to pay '+pair+'.'],
 ['hold','We intended to pay '+pair+' but the payment failed.'],['hold','We will pay '+pair+' next Friday.'],
 ['hold','Please disregard my previous instruction to apply the payment to '+pair+'.'],
 ['hold','Our bank has returned the payment for '+pair+'.'],
 ['hold','The payment for '+pair+' is awaiting approval.'],
 ['hold','We paid '+pair+' but the bank reversed the transfer.'],
 ['hold','We have not paid '+pair+'.'],
 ['hold','We paid '+pair+' to another company in error.'],
 ['hold','We might pay '+pair+' tomorrow.'],
 ['hold','We paid '+pair+' but allocated the funds to someone else.']
];
  return challenges.map(([expected,message])=>{
    const sample={...data,notes:[message,...data.notes.slice(1)]};
    const predictions=sample.notes.map(classify);
    const objections=review(sample,predictions,choice);
    return {message,expected,suggestion:predictions[0].label,
      decision:objections.length?"hold":"review",reason:objections[0]||"Ready for human review only."};
  });
}
