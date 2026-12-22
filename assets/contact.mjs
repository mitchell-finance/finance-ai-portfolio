import { assessment } from "./evidence.mjs";
import { contact } from "./tools.mjs";
import { cases } from "./catalogue.mjs";
const c = cases.find((c) => location.pathname.includes("/demos/" + c.id + "/"));
if (c) {
  const footer = document.querySelector("footer");
  const nav = document.createElement("p");
  nav.append(contact(c.topic), " · ");
  const a = document.createElement("a");
  a.href = "../../#find-a-worked-example";
  a.textContent = "Browse all examples";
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
