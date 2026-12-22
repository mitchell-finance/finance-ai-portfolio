// Demonstration ledger. Replay a closed set of events instead of trusting stored amounts.
export const initial = () => [];
export const menus = {
  open: [["import", "Post the matched £450 invoice"]],
  posted: [
    ["duplicate", "Simulate a duplicate bypass"],
    ["pay", "Approve and pay £450"],
  ],
  duplicate: [["reverse", "Reverse the second posting"]],
  corrected: [["pay", "Approve and pay £450"]],
  paid: [["close", "Prepare the board report"]],
  closed: [],
};
export function books(events) {
  const balances = { Bank: 0, Capital: 0, Sales: 0, Materials: 0, Payables: 0 };
  const journal = [];
  function post(ref, debit, credit, pence) {
    journal.push({ ref, debit, credit, pence });
    balances[debit] += pence;
    balances[credit] -= pence;
  }
  post("OPEN", "Bank", "Capital", 1000000);
  post("SALE-01", "Bank", "Sales", 500000);
  post("COST-01", "Materials", "Bank", 300000);
  let stage = "open";
  for (const event of events) {
    if (!menus[stage].some(([key]) => key === event))
      throw Error("Invalid sequence");
    if (event === "import") {
      post("MY7 / INV-71", "Materials", "Payables", 45000);
      stage = "posted";
    }
    if (event === "duplicate") {
      post("MY7 / INV-71 · replay", "Materials", "Payables", 45000);
      stage = "duplicate";
    }
    if (event === "reverse") {
      post("REV · replay", "Payables", "Materials", 45000);
      stage = "corrected";
    }
    if (event === "pay") {
      post("PAY-71", "Payables", "Bank", 45000);
      stage = "paid";
    }
    if (event === "close") stage = "closed";
  }
  const profit = -balances.Sales - balances.Materials;
  return {
    stage,
    journal,
    balances,
    profit,
    margin: (100 * profit) / -balances.Sales,
    forecast: balances.Bank + balances.Payables,
    exposure: stage === "duplicate" ? 45000 : 0,
  };
}
const key = "mf.sample.company.v1";
export function read() {
  try {
    const saved = JSON.parse(sessionStorage.getItem(key) || "[]");
    if (!Array.isArray(saved)) throw Error();
    books(saved);
    return saved;
  } catch {
    return [];
  }
}
export function save(events) {
  books(events);
  sessionStorage.setItem(key, JSON.stringify(events));
}
