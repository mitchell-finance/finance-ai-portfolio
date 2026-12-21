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
