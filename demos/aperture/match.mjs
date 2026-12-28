// Identical, dependency-free rule in both repositories so either ZIP runs offline.
// The order approval and the invoice decision bind to different evidence.
export function matchReceipt({revision, approved, receipt, reviewed, accepted, prior, units}) {
  if (![revision, approved, receipt, reviewed, units].every(n=>Number.isSafeInteger(n)&&n>0) ||
      ![accepted,prior].every(n=>Number.isSafeInteger(n)&&n>=0))
    throw Error('Invalid quantity or missing revision');
  const available = Math.max(0,accepted-prior);
  const unsupported = Math.max(0,prior+units-accepted);
  const staleOrder = revision !== approved;
  const staleReceipt = receipt !== reviewed;
  return {available,unsupported,staleOrder,staleReceipt,
    eligible:!staleOrder && !staleReceipt && unsupported===0};
}
