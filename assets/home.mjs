import { cases, groups, brief } from "./catalogue.mjs";
import { prompts } from "./tools.mjs";
const filters = document.querySelector("#filters"),
  grid = document.querySelector("#catalogue");
const search = document.querySelector("#search");
import { findCases, related } from "./discovery.mjs";
const clearButton = document.querySelector("#clear");
let current = -1;
let editing = false;
function saveView(i, replace) {
  const url = new URL(location.href);
  if (search.value.trim()) url.searchParams.set("q",search.value.trim());
  else url.searchParams.delete("q");
  url.hash = i < 0 ? "find-a-worked-example" : "group-" + (i+1);
  if (url.href !== location.href) history[replace ? "replaceState" : "pushState"](null,"",url);
  show(i);
}
search.oninput = () => {
  saveView(current,editing);
  editing = true;
};
search.onblur = () => { editing = false; };
clearButton.onclick = () => {
  search.value = "";
  saveView(-1,false);
  search.focus();
};
function show(i) {
  current = i;
  const query = search.value.trim();
  const visible = findCases(query,i);
  clearButton.hidden = !query && i < 0;
  const links = i < 0 ? related(query) : [];
  document.querySelector("#related").replaceChildren(...links.map(([,label,href])=>{
    const link=document.createElement("a");
    link.href=href;
    link.textContent=label+" →";
    return link;
  }));
  for (const b of filters.children)
    b.setAttribute("aria-pressed", Number(b.value) === i);
  document.querySelector("#count").textContent =
    visible.length === 0
      ? links.length ? "No matching exercises. See the related work below."
        : "No matching exercises. Try migration, cash flow or AI, or clear the filters."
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
  b.onclick = () => saveView(n - 1,false);
  filters.append(b);
});
function restore() {
  const n = Number(location.hash.match(/^#group-([1-6])$/)?.[1] || 0);
  editing = false;
  search.value = new URL(location.href).searchParams.get("q") || "";
  show(n - 1);
  if (n || (search.value && !location.hash)) document.querySelector("#find-a-worked-example").scrollIntoView();
}
window.addEventListener("popstate", restore);
restore();
prompts(document.querySelector("#overview"), brief);

import { assessment } from "./evidence.mjs";
assessment(
  document.querySelector("#assess"),
  "portfolio",
  "the finance portfolio",
  "https://github.com/mitchell-finance/finance-ai-portfolio/blob/main/",
  "packs/finance.zip",
  "Inspect operations/ for the classifier, finance controls, review decision and CRM recovery. Compare these with demos/api-lab/ and at least one other finance exercise. Distinguish tested behaviour from assumed production capability. School workflows require a separate pack. The website transformation programme is outside this ZIP. State which files you could not inspect.",
);

import { calculator } from "./benefit.mjs";
calculator(document.querySelector("#business"));
