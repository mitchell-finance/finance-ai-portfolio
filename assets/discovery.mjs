import { cases, groups } from "./catalogue.mjs";

// Search terms describe the evidence a visitor can inspect. Product names
// point to related work, never to a claim that the simulation is connected.
const topics = {
  "migration": "Xero Business Central ERP finance transformation reconciliation project costs import",
  "margin-review": "board reporting management accounts gross margin variance analysis",
  "invoice-desk": "AI automation machine learning classifier OCR supplier PDF duplicate invoice bank fraud",
  "receipt-review": "AI automation machine learning email classifier receipt reconciliation remittance",
  "finance-control": "finance director fractional FD cash flow forecast finance transformation",
  "api-lab": "API integration reconciliation recovery idempotency",
  "first-bill": "billing invoice VAT telecoms reconciliation credits",
  "variation-review": "commercial construction valuation billing evidence",
  "credit-control": "Xero AI automation debt collections email",
  "contract-review": "AI automation model evaluation contracts rates",
  "data-cleaning": "data cleansing duplicate cleanup master data",
  "import-recovery": "retry reconciliation",
  "lead-handoff": "CRM SQL lead handoff sales automation",
  "proposal-review": "proposal agreement change",
  "crm-review": "CRM order evidence sales",
  billing: "billing revenue leakage",
  aperture: "purchase order goods receipt three way matching supplier",
  "payment-run": "payment supplier reconciliation bank file",
  "cash-reporting": "cash flow reporting bank reconciliation",
  "cost-to-complete": "project cost forecasting reporting",
  "month-end": "reporting accrual management accounts",
  "trip-settlement/": "school trip reconciliation",
  "delegated-approval/": "school purchase approval",
  "science-kits/": "school supplier invoice purchase order",
  "science-kits/inspection.html": "school supplier inspection credit",
};

function words(value) {
  return value.toLowerCase().replace(/\bcashflow\b/g, "cash flow")
    .replace(/\bhand[ -]off\b/g, "handoff").replace(/\breconcil(?:e|ing)\b/g, "reconciliation")
    .match(/[a-z0-9]+/g) || [];
}

export function findCases(query, group = -1) {
  const terms = words(query);
  if (query.trim() && !terms.length) return [];
  const matches = cases.filter(c => {
    if (group !== -1 && c.group !== group) return false;
    const labels = [c.title,c.topic,c.description,groups[c.group],topics[c.id],
      c.group === 5 ? "school" : "Python"].join(" ");
    const tokens = new Set(words(labels));
    return terms.every(t => tokens.has(t) || tokens.has(t + "s"));
  });
  const preferred = {payment:"payment-run",crm:"crm-review",forecast:"finance-control",receipt:"receipt-review",invoice:"invoice-desk",python:"migration",project:"cost-to-complete"}[terms.join(" ")];
  if (preferred) matches.sort((a,b) => Number(b.id === preferred) - Number(a.id === preferred));
  return matches;
}

// Links outside the catalogue never count towards the number of exercises.
const context = [
  ["multi agent agents", "Website demonstration · Multi-agent order review", "https://mitchellfinance.co.uk/order"],
  ["multi agent agents ai automation collections credit control operations", "AI finance operations · Review £1.2m of invoices", "operations/"],
  ["programme transformation group enterprise migration board", "Group transformation · Six companies and three ledgers", "https://mitchellfinance.co.uk/programme"],
  ["xero business central erp finance transformation migration", "Project experience · Xero to Business Central", "https://mitchellfinance.co.uk/business-central"],
  ["crm lead handoff sql", "Source · SQL handoff check", "https://github.com/mitchell-finance/finance-ai-portfolio/blob/main/demos/lead-handoff/handoff.sql"],
  ["python", "Source · Python migration check", "https://github.com/mitchell-finance/finance-ai-portfolio/blob/main/demos/migration/migration.py"],
  ["finance platform", "In development · Request a private demo", "#availability"],
  ["invoice duplicate supplier", "Connected exercise · Trace £450 through the ledger", "company/"],
];
export function related(query) {
  const terms = words(query);
  if (terms.includes("ai") && terms.some(t => ["agent","agents"].includes(t))) terms.splice(terms.indexOf("ai"),1);
  return terms.length ? context.filter(([label]) =>
    terms.every(t => words(label).includes(t))) : [];
}
