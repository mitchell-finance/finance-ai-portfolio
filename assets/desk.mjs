import { cases } from "./catalogue.mjs";
import { prompts, question } from "./tools.mjs";
export const el = (id) => document.getElementById(id);
export const gbp = (p) =>
  new Intl.NumberFormat("en-GB", {
    style: "currency",
    currency: "GBP",
    minimumFractionDigits: p % 100 ? 2 : 0,
  }).format(p === 0 ? 0 : p / 100);
export const rows = (items) =>
  "<dl>" +
  items
    .map(([a, b]) => "<div><dt>" + a + "</dt><dd>" + b + "</dd></div>")
    .join("") +
  "</dl>";
export function init(id, read) {
  const c = cases.find((x) => x.id === id);
  el("topic").textContent = c.topic;
  el("intro").textContent = c.description;
  prompts(el("ai"), (audit) => question(audit, c.title, read()));
}
export function draw(html) {
  el("workspace").innerHTML = html;
  const ai = el("ai");
  ai.querySelector("textarea").hidden = true;
  ai.querySelector("textarea").value = "";
  ai.querySelector("[role=status]").textContent = "";
}
export function trail(entries) {
  return (
    '<h2>Decision history</h2><ol id="log">' +
    entries.map((e) => "<li>" + e + "</li>").join("") +
    "</ol>"
  );
}
