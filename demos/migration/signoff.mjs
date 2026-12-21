import { control } from "./control.mjs";
const el = (id) => document.getElementById(id);
const pounds = (p) =>
  new Intl.NumberFormat("en-GB", { style: "currency", currency: "GBP" }).format(
    p / 100,
  );
async function read(file) {
  const response = await fetch(file);
  if (!response.ok) throw Error("Could not load " + file);
  const [header, ...lines] = (await response.text()).trim().split(/\r?\n/);
  const fields = header.split(",");
  return lines.map((line) => {
    const row = Object.fromEntries(
      line.split(",").map((value, i) => [fields[i], value]),
    );
    row.pence = Number(row.pence);
    if (!Number.isSafeInteger(row.pence)) throw Error("Invalid amount");
    return row;
  });
}
function differences(before, after, keys) {
  const amounts = new Map();
  for (const [rows, sign] of [
    [before, -1],
    [after, 1],
  ])
    for (const row of rows) {
      const name = keys.map((k) => row[k]).join(" / ");
      amounts.set(name, (amounts.get(name) || 0) + sign * row.pence);
    }
  return [...amounts].filter(([, p]) => p !== 0);
}
function note(text) {
  const item = document.createElement("li");
  item.textContent = text;
  el("record").append(item);
}
async function start() {
  const [closing, original] = await Promise.all([
    read("closing-lines.csv"),
    read("opening-lines.csv"),
  ]);
  const confirmCosts = control(el, note);
  const sources = new Map(closing.map((row) => [row.source_id, row]));
  if (
    sources.size !== closing.length ||
    new Set(original.map((row) => row.line_id)).size !== original.length ||
    original.some((row) => !sources.has(row.source_id)) ||
    closing.some(
      (row) => !original.some((line) => line.source_id === row.source_id),
    ) ||
    differences(closing, original, ["source_id"]).length
  )
    throw Error("Source balances or references require investigation.");
  let current = original.map((row) => ({ ...row })),
    signed = false;
  const exceptions = original.filter(
    (row) => sources.get(row.source_id).project !== row.project,
  );
  const fields = new Map();
  for (const row of exceptions) {
    const source = sources.get(row.source_id),
      label = document.createElement("label"),
      select = document.createElement("select");
    label.textContent =
      row.line_id +
      " · " +
      pounds(row.pence) +
      " " +
      row.account +
      " posted to " +
      row.project +
      ". Closing source " +
      row.source_id +
      " records " +
      source.project +
      ". Replay project ";
    for (const project of new Set(closing.map((r) => r.project)))
      select.add(new Option(project, project));
    select.value = row.project;
    label.append(select);
    el("lines").append(label);
    fields.set(row.line_id, select);
  }
  function inspect() {
    const list = document.createElement("ul");
    let holds = 0;
    for (const [name, keys] of [
      ["Trial balance", []],
      ["By account", ["account"]],
      ["By project", ["project"]],
      ["Account within project", ["project", "account"]],
    ]) {
      const diff = differences(closing, current, keys),
        item = document.createElement("li");
      item.textContent =
        name +
        " · " +
        (diff.length
          ? diff.map(([key, p]) => key + " " + pounds(p)).join(" / ")
          : "Agrees");
      list.append(item);
      holds += diff.length;
    }
    const trace = current.filter((row) =>
      ["account", "project"].some(
        (key) => sources.get(row.source_id)[key] !== row[key],
      ),
    );
    const item = document.createElement("li");
    item.textContent =
      "Source-line exceptions · " +
      (trace.map((row) => row.line_id).join(", ") || "None");
    list.append(item);
    el("checks").replaceChildren(list);
    return holds === 0 && trace.length === 0;
  }
  function status(text) {
    el("decision").textContent = text;
    note(text);
  }
  inspect();
  status(
    "Review opened. Five closing entries reconstruct seven opening postings.",
  );
  el("replay").disabled = false;
  el("sign").disabled = false;
  el("replay").onclick = () => {
    if (signed) return;
    current = original.map((row) => ({
      ...row,
      project: fields.get(row.line_id)?.value ?? row.project,
    }));
    const choices = [...fields]
      .map(([id, field]) => id + " → " + field.value)
      .join(", ");
    status(
      choices +
        ". " +
        (inspect()
          ? "Reconciled. Finance may sign off these project costs."
          : "Hold. Review the remaining differences."),
    );
  };
  el("sign").onclick = () => {
    if (signed) return;
    if (
      !inspect() ||
      current.some(
        (row) =>
          fields.has(row.line_id) &&
          fields.get(row.line_id).value !== row.project,
      )
    ) {
      status(
        "Sign-off held. Replay the supported project mappings and clear all differences.",
      );
      return;
    }
    signed = true;
    confirmCosts();
    for (const field of fields.values()) field.disabled = true;
    el("sign").disabled = true;
    el("replay").disabled = true;
    status(
      "Finance signed off the opening project-cost breakdown. Overall cutover still requires the other finance checks.",
    );
  };
}
el("restart").onclick = () => location.reload();
start().catch((error) => {
  el("checks").textContent = "Review unavailable. " + error.message;
});
