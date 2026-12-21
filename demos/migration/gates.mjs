export const approved = [
  ["P01", 240000],
  ["P02", 240000],
  ["P03", 57000],
];
export function paymentCheck(file) {
  const serial = (rows) =>
    JSON.stringify(rows.map(([id, p]) => id + "/" + p).sort());
  return serial(file) === serial(approved);
}
export function gate({ signed, owner, backup, file, phase }, action) {
  if (
    action === "switch" &&
    phase === "rehearsal" &&
    signed &&
    owner &&
    backup &&
    paymentCheck(file)
  )
    return "monitoring";
  if (action === "rollback" && phase === "monitoring") return "restored";
  if (action === "verify" && phase === "monitoring") return "complete";
  return phase;
}
