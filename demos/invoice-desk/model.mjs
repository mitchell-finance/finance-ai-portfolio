export const order = {
  supplier: "MY7",
  order: "PO-804",
  item: "BRACKET",
  ordered: 12,
  accepted: 10,
  unit: 4500,
  bank: "A",
};
export const mail = [
  ["INV-73", "Please use our revised account for this payment."],
  ["INV-72", "Attached is the invoice for the full order."],
  ["INV-70", "Sending a copy of our previous invoice."],
  ["INV-71", "Invoice attached for ten brackets delivered."],
];
// Tiny bag-of-words classifier for the email, separate from the controls.
const training = [
  ["bank change", "new payment account revised bank details"],
  ["bank change", "please change our bank account for payment"],
  ["copy", "copy of earlier bill duplicate previous invoice"],
  ["copy", "sending a copy again already sent"],
  ["invoice", "attached invoice for delivered goods order"],
  ["invoice", "invoice attached for the full order"],
];
const words = (s) => s.toLowerCase().match(/[a-z]+/g) || [];
export function classify(text) {
  const vocab = new Set(training.flatMap(([, s]) => words(s)));
  const tokens = words(text).filter((w) => vocab.has(w));
  if (!tokens.length) return "unclassified";
  const scores = [...new Set(training.map(([label]) => label))]
    .map((label) => {
      const bag = training
        .filter(([l]) => label === l)
        .flatMap(([, s]) => words(s));
      const score = tokens.reduce(
        (n, w) =>
          n +
          Math.log(
            (1 + bag.filter((t) => t === w).length) / (bag.length + vocab.size),
          ),
        0,
      );
      return { label, score };
    })
    .sort((a, b) => b.score - a.score);
  return scores[0].score === scores[1].score ? "unclassified" : scores[0].label;
}
export function extract(pdf) {
  const lines = Array.from(pdf.matchAll(/\(([^()]+)\) Tj/g), (m) => m[1]);
  const fields = {};
  for (const key of [
    "Invoice",
    "Supplier",
    "Order",
    "Item",
    "Units",
    "Unit GBP",
    "Total GBP",
    "Bank",
  ]) {
    const hits = lines.filter((s) => s.startsWith(key + " "));
    if (hits.length !== 1) throw Error("Missing or repeated field");
    const val = hits[0].slice(key.length + 1);
    if (
      !(
        key.endsWith("GBP")
          ? /^\d{1,6}\.\d\d$/
          : key === "Units"
            ? /^[1-9]\d{0,3}$/
            : /^[A-Z0-9-]+$/
      ).test(val)
    )
      throw Error("Invalid field");
    fields[key] = val;
  }
  return {
    ref: fields.Invoice,
    supplier: fields.Supplier,
    order: fields.Order,
    item: fields.Item,
    units: Number(fields.Units),
    unit: Number(fields["Unit GBP"].replace(".", "")),
    total: Number(fields["Total GBP"].replace(".", "")),
    bank: fields.Bank,
  };
}
// This fixture has a single receipt for PO-804. Changing the invoice number
// does not create new goods. Read committed quantities on each approval.
export function remaining(ledger, receipt = order) {
  if (!Number.isSafeInteger(receipt.accepted) || receipt.accepted < 0 ||
      receipt.accepted > order.ordered) throw Error("Invalid accepted quantity");
  let units = receipt.accepted;
  for (const line of ledger.values())
    if (["supplier", "order", "item"].every(key => line[key] === order[key]))
      units -= line.units;
  return units;
}
export function checks(doc, ledger = new Map(), receipt = order) {
  const errors = [];
  if (["order", "item", "supplier"].some((k) => doc[k] !== order[k]))
    errors.push(
      "Check the supplier, order and item against the purchase order.",
    );
  if (doc.bank !== order.bank)
    errors.push(
      "Bank label differs. Verify independently using a trusted contact.",
    );
  const available = remaining(ledger, receipt);
  if (!Number.isSafeInteger(doc.units) || doc.units < 1)
    errors.push("Check the number of units claimed.");
  else if (doc.units > available)
    errors.push(ledger.size
      ? available + " units remaining on this order. Check earlier invoices and request evidence for any further delivery."
      : "Only " + available + " units accepted. Ask for the missing delivery or a credit.");
  if (doc.currency !== undefined && doc.currency !== "GBP")
    errors.push("Verify the invoice currency against the GBP order.");
  if (doc.unit !== order.unit || doc.unit * doc.units !== doc.total)
    errors.push("Reconcile the price and line total.");
  if (doc.supplier === "MY7" && doc.ref === "INV-70")
    errors.push("Already recorded in the invoice register. Do not post again.");
  return errors;
}
export function post(ledger, doc, approved, receipt = order) {
  if (approved !== true) throw Error("Approval blocked");
  const key = doc.supplier + "/" + doc.ref;
  if (ledger.has(key)) {
    if (JSON.stringify(ledger.get(key)) !== JSON.stringify(doc))
      throw Error("Conflicting retry");
    return "Existing entry confirmed";
  }
  const errors = checks(doc, ledger, receipt);
  if (errors.length) throw Error("Approval blocked. " + errors.join(" "));
  ledger.set(key, { ...doc });
  return "Posted";
}
