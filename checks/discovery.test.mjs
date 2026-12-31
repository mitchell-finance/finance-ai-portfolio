import { test } from "node:test";
import assert from "node:assert/strict";
import { findCases, related } from "../assets/discovery.mjs";

const searches = {
  ai:"invoice-desk","AI automation":"invoice-desk",invoice:"invoice-desk",
  Xero:"migration","Business Central":"migration",ERP:"migration",
  SQL:"lead-handoff",Python:"migration",CRM:"crm-review",API:"api-lab",
  reconciliation:"migration","cash flow":"finance-control",cashflow:"finance-control",
  "machine learning":"invoice-desk","finance director":"finance-control",
  receipt:"receipt-review",VAT:"first-bill","data cleansing":"data-cleaning",
  payment:"payment-run",forecast:"finance-control",school:"trip-settlement/",
  duplicate:"invoice-desk",margin:"margin-review",automation:"invoice-desk",
  reporting:"margin-review",payroll:"finance-control","credit control":"credit-control",
  migration:"migration","finance transformation":"migration",billing:"first-bill",
  supplier:"invoice-desk",handoff:"lead-handoff",proposal:"proposal-review",
  bank:"invoice-desk",board:"margin-review",project:"cost-to-complete",
};
test("Business searches lead to a relevant exercise", () => {
  for(const [query,id] of Object.entries(searches))
    assert.equal(findCases(query)[0]?.id,id,query);
  assert.equal(findCases("  BusineSS    Central  ")[0].id, "migration");
  assert.equal(findCases("cash-flow")[0].id, "finance-control");
  assert.equal(findCases("hand-off")[0].id, "lead-handoff");
});
test("Separate project and evidence links never inflate the result count", () => {
  for(const q of ["Power BI","Excel","agent","finance platform"]) assert.equal(findCases(q).length,0);
  for(const q of ["Power BI","Excel"]) assert.equal(related(q).length,0);
  assert.equal(related("agent")[0][2],"https://mitchellfinance.co.uk/order");
  assert.ok(related("AI agents").some(([, , href])=>href==="operations/"));
  assert.equal(related("group transformation")[0][2],"https://mitchellfinance.co.uk/programme");
  assert.equal(related("finance platform")[0][2],"#availability");
  assert.match(related("Python")[0][2],/migration\.py$/);
  assert.match(related("Xero")[0][2],/business-central$/);
  assert.equal(findCases("AI").length,4);
  assert.equal(findCases("   ").length,25);
  assert.equal(findCases("AI",5).length,0);
  assert.equal(findCases("",5).length,4);
});
