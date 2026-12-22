import { cases, groups, brief } from "./catalogue.mjs";
import { prompts } from "./tools.mjs";
const filters = document.querySelector("#filters"),
  grid = document.querySelector("#catalogue");
const search = document.querySelector("#search");
let current = -1;
search.oninput = () => show(current);
function show(i) {
  current = i;
  const term = search.value.toLowerCase().trim();
  const visible = cases.filter(
    (c) =>
      (i < 0 || c.group === i) &&
      [c.title, c.topic, c.description, groups[c.group]]
        .join(" ")
        .toLowerCase()
        .includes(term),
  );
  for (const b of filters.children)
    b.setAttribute("aria-pressed", Number(b.value) === i);
  document.querySelector("#count").textContent =
    visible.length === 0
      ? "No matches. Try another term or choose All."
      : visible.length + " of " + cases.length + " examples · Estimated times";
  grid.replaceChildren(
    ...visible.map((c) => {
      const link = document.createElement("a");
      link.href = c.href;
      link.innerHTML =
        "<small>" +
        c.topic +
        "</small><strong>" +
        c.title +
        "</strong><span>" +
        c.description +
        "</span><b>Try it · " +
        c.minutes +
        " min →</b>";
      return link;
    }),
  );
}
["All", ...groups].forEach((label, n) => {
  const b = document.createElement("button");
  b.className = "secondary";
  b.value = n - 1;
  b.textContent = label;
  b.onclick = () => {
    location.hash = n ? "group-" + n : "find-a-worked-example";
    show(n - 1);
  };
  filters.append(b);
});
function restore() {
  const n = Number(location.hash.match(/^#group-([1-6])$/)?.[1] || 0);
  show(n - 1);
  if (n) document.querySelector("#find-a-worked-example").scrollIntoView();
}
window.addEventListener("hashchange", restore);
restore();
prompts(document.querySelector("#overview"), brief);

import { assessment } from "./evidence.mjs";
assessment(
  document.querySelector("#assess"),
  "portfolio",
  "the finance portfolio",
  "https://github.com/mitchell-finance/finance-ai-portfolio/blob/main/",
  "packs/finance.zip",
  "Sample at least one example from each capability in the attached pack. State which files you could not inspect.",
);

import { calculator } from "./benefit.mjs";
calculator(document.querySelector("#business"));
