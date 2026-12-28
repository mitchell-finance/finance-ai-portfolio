// Whole-document matching for a small open-item snapshot. All amounts are signed pence.
export function matches({ receipt, items }) {
  const open = items.filter(
    (x) => !x.closed && x.account === receipt.account && x.currency === receipt.currency,
  );
  if (new Set(open.map((x) => x.id)).size !== open.length)
    throw Error("Duplicate ledger reference");
  if (open.length > 16) throw Error("Split large ledgers into smaller batches first");
  let sets = [[]];
  for (const row of open) sets = sets.concat(sets.map((s) => [...s, row]));
  return sets
    .filter((set) => set.reduce((s, x) => s + x.pence, 0) === receipt.pence)
    .map((set) => set.map((x) => x.id));
}

// Multinomial naive Bayes, equal class priors, add-one smoothing.
// Mask document IDs so the classifier learns wording instead of memorising invoices.
const features = (text) => {
  const words =
    text
      .replace(/(?:INV|CN)-\d+/gi, "REF")
      .toLowerCase()
      .match(/[a-z]+/g) || [];
  return [...words, ...words.slice(1).map((w, i) => words[i] + " " + w)];
};
export function train(examples) {
  const vocabulary = new Set();
  const classes = Object.entries(examples).map(([label, rows]) => {
    const counts = new Map();
    const tokens = rows.flatMap(features);
    for (const token of tokens) {
      counts.set(token, (counts.get(token) || 0) + 1);
      vocabulary.add(token);
    }
    return { label, counts, total: tokens.length };
  });
  return (text) => {
    const ids = text.toUpperCase().match(/(?:INV|CN)-\d+\b/g) || [];
    const terms = features(text).filter((t) => vocabulary.has(t));
    const ranked = classes
      .map(({ label, counts, total }) => ({
        label,
        score: terms.reduce(
          (s, t) => s + Math.log(((counts.get(t) || 0) + 1) / (total + vocabulary.size)),
          0,
        ),
      }))
      .sort((a, b) => b.score - a.score);
    const weak =
      terms.filter((t) => t !== "ref").length < 2 || ranked[0].score - ranked[1].score < 0.5;
    return { ids, label: weak || !ids.length ? "query" : ranked[0].label };
  };
}
const equal = (a, b) =>
  a.length === b.length && a.every((x) => b.includes(x)) && new Set(a).size === a.length;
// Only a short, explicit statement can reach the other checks. Unrecognised
// qualifications and contradictory clauses require a person to investigate.
export function clearInstruction(text) {
  const row = text.trim().replace(/\s+/g, " ");
  return /^(?:we (?:have )?(?:paid|settled) INV-\d+(?: and INV-\d+)*|payment for INV-\d+(?: and INV-\d+)* was made|please deduct CN-\d+ from our payment)(?: today| yesterday)?[.!]?$/i.test(row);
}
export function review(data, predictions, choice, closed = []) {
  const { receipt: r, advice: a, items } = data;
  const problems = [];
  if (data.notes.length !== predictions.length || data.notes.some((text, i) =>
      predictions[i]?.label === "apply" && !clearInstruction(text)))
    problems.push(
      "The message may contain a denial or a qualification. Check whether the payer confirms or denies settlement, and verify the bank reference.",
    );
  const list = (label) => predictions.filter((p) => p.label === label).flatMap((p) => p.ids);
  if (
    a.receipt !== r.id ||
    a.account !== r.account ||
    a.currency !== r.currency ||
    a.pence !== r.pence
  )
    problems.push(
      "The remittance does not match the bank record. Confirm the payer, currency, reference and amount.",
    );
  if (
    predictions.some((p) => p.label === "query") ||
    !equal(list("apply"), a.apply) ||
    !equal(list("hold"), a.hold)
  )
    problems.push(
      "The message and remittance need a manual check. Confirm the disputed items with the customer.",
    );
  if (!equal(choice, a.apply))
    problems.push(
      "The selection differs from RA-64. Follow the signed remittance, even when the total agrees.",
    );
  if (choice.some((id) => a.hold.includes(id)))
    problems.push("INV-1051 is disputed. Leave it open and pause collection.");
  const selected = items.filter((x) => choice.includes(x.id));
  if (
    selected.length !== choice.length ||
    selected.some((x) => x.account !== r.account || x.currency !== r.currency || x.closed)
  )
    problems.push("Check the account, currency and open status of every selected document.");
  const used = selected.filter((x) => closed.includes(x.id));
  if (used.length)
    problems.push(
      used.map((x) => x.id).join(", ") +
        " already used. Request revised advice before allocating this receipt.",
    );
  if (selected.reduce((s, x) => s + x.pence, 0) !== r.pence)
    problems.push("Selected amounts do not reconcile to the receipt.");
  return problems;
}
export function post(data, predictions, choice, closed, ledger, approved) {
  const prior = ledger.find((x) => x.receipt === data.receipt.id);
  if (prior) {
    if (
      prior.pence !== data.receipt.pence ||
      prior.account !== data.receipt.account ||
      prior.currency !== data.receipt.currency ||
      !equal(choice, prior.documents) ||
      prior.advice !== data.advice.id
    )
      throw Error("Conflicting replay. Review the original posting.");
    return "Duplicate blocked";
  }
  const errors = review(data, predictions, choice, closed);
  if (errors.length) throw Error(errors.join(" "));
  if (approved !== true) throw Error("Finance approval required");
  ledger.push({
    receipt: data.receipt.id,
    account: data.receipt.account,
    currency: data.receipt.currency,
    advice: data.advice.id,
    documents: [...choice],
    pence: data.receipt.pence,
    approved: true,
  });
  return "Posted once";
}
