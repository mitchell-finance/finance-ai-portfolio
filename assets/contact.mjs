import { assessment } from "./evidence.mjs";
import { contact } from "./tools.mjs";
import { cases } from "./catalogue.mjs";
const related = {
  "invoice-desk": "company",
  "payment-run": "cash-reporting",
  "receipt-review": "credit-control",
  "contract-review": "proposal-review",
  "cash-reporting": "finance-control",
  "margin-review": "month-end",
  "migration": "import-recovery",
  "first-bill": "api-lab",
  "api-lab": "import-recovery",
  "import-recovery": "migration",
  "data-cleaning": "migration",
  "finance-control": "cash-reporting",
  "credit-control": "receipt-review",
  "month-end": "margin-review",
  "aperture": "invoice-desk",
  "lead-handoff": "crm-review",
  "crm-review": "proposal-review",
  "proposal-review": "contract-review",
  "billing": "variation-review",
  "variation-review": "cost-to-complete",
  "cost-to-complete": "margin-review"
};
const c = cases.find((c) => location.pathname.includes("/demos/" + c.id + "/"));
if (c) {
  const footer = document.querySelector("footer");
  const nav = document.createElement("p");
  nav.append(contact(c.topic), " · ");
  const a = document.createElement("a");
  a.href = "../../#find-a-worked-example";
  a.textContent = "Browse all examples";
  const target=related[c.id];
  const next=document.createElement("a");
  next.href=target==="company" ? "../../company/" : "../"+target+"/";
  next.textContent=target==="company" ? "Follow this invoice to the board report →" : cases.find(x=>x.id===target).title+" →";
  const line=document.createElement("p");
  line.append("Related exercise · ",next);
  line.className="related-exercise";
  footer.before(line);
  nav.append(a);
  footer.append(nav);
}

if (c)
  assessment(
    document.querySelector("main"),
    c.id,
    c.title,
    "https://github.com/mitchell-finance/finance-ai-portfolio/blob/main/demos/" +
      c.id +
      "/",
    "../../packs/" + c.id + ".zip",
    "Look under demos/" + c.id + "/ and assets/.",
  );
import { calculator } from "./benefit.mjs";
const mode = {
  "credit-control": "collection",
  "receipt-review": "allocation",
  "invoice-desk": "invoice",
}[c?.id];
if (mode) calculator(document.querySelector("main"), mode);

import { connect } from "./connect.mjs";
if (["invoice-desk", "payment-run", "margin-review"].includes(c?.id))
  connect(c.id);
