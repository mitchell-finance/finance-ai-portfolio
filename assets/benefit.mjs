export function estimate([
  volume,
  before,
  after,
  exceptions,
  rate,
  annual,
  setup,
  convert,
]) {
  if (
    [volume, before, after, exceptions, rate, annual, setup, convert].some(
      (x) => !Number.isFinite(x) || x < 0 || x > 1e7,
    ) ||
    exceptions > 100 ||
    convert > 100 ||
    !Number.isInteger(volume)
  )
    throw Error("Invalid inputs");
  const hours = (volume * 12 * (before - after) * (1 - exceptions / 100)) / 60;
  const capacity = hours * rate;
  const cash = (capacity * convert) / 100 - annual;
  return {
    hours,
    capacity,
    net: capacity - annual,
    cash,
    year1: cash - setup,
    months: cash > 0 ? (12 * setup) / cash : null,
  };
}
export function calculator(host, kind = "invoice") {
  const opts = {
    invoice: ["invoice", [2000, 8, 3, 0, 25, 6000, 4000, 0]],
    collection: ["account", [400, 12, 5, 20, 25, 2400, 1500, 0]],
    allocation: ["receipt", [1000, 6, 2, 15, 25, 3000, 2500, 0]],
  };
  const [unit, defaults] = opts[kind];
  const labels = [
    "Monthly " + unit + " count",
    "Minutes now",
    "Minutes after automation",
    "Exceptions at original time (%)",
    "Hourly staff cost (£)",
    "Annual software (£)",
    "Implementation (£)",
    "Capacity converted to cash (%)",
  ];
  const panel = document.createElement("details");
  panel.className = "evidence-panel";
  panel.innerHTML =
    "<summary>Estimate the value of " +
    unit +
    ' automation</summary><p>Illustrative assumptions. Change the figures to reflect your team. Exceptions take the original time. Only count cash savings if you can actually reduce costs.</p><form style="display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,180px),1fr));gap:12px">' +
    labels
      .map(
        (s, i) =>
          "<label>" +
          s +
          '<input type="number" required min="0" max="' +
          ([3, 7].includes(i) ? 100 : 10000000) +
          '" step="' +
          (i === 0 ? 1 : "any") +
          '" style="display:block;width:100%;font:inherit;padding:6px;box-sizing:border-box" value="' +
          defaults[i] +
          '"></label>',
      )
      .join("") +
    '</form><div role="status"></div><button class="secondary">Restore illustration</button>';
  const form = panel.querySelector("form"),
    out = panel.querySelector("[role=status]");
  const fmt = (n) =>
    n.toLocaleString("en-GB", {
      style: "currency",
      currency: "GBP",
      maximumFractionDigits: 0,
    });
  function refresh() {
    if (!form.checkValidity()) {
      out.textContent =
        "Enter non-negative figures, whole volumes and percentages from 0 to 100.";
      return;
    }
    const inputs = [...form.elements].map((e) => e.valueAsNumber),
      r = estimate(inputs);
    const downside = estimate(
      inputs.map((n, i) => (i === 3 ? Math.min(n + 15, 100) : n)),
    );
    out.innerHTML =
      "<h3>" +
      r.hours.toLocaleString("en-GB", { maximumFractionDigits: 1 }) +
      " hours of annual capacity change</h3><p>Capacity value " +
      fmt(r.capacity) +
      " · After software " +
      fmt(r.net) +
      "</p><p><b>First-year cash impact " +
      fmt(r.year1) +
      "</b> including implementation. Ongoing annual cash impact " +
      fmt(r.cash) +
      ". " +
      (r.months === null
        ? "No positive annual cash return."
        : "Simple payback " + r.months.toFixed(1) + " months.") +
      "</p><p>At " +
      Math.min(100, inputs[3] + 15) +
      "% exceptions the first-year cash impact would be " +
      fmt(downside.year1) +
      ".</p>";
  }
  form.oninput = refresh;
  form.onsubmit = (e) => e.preventDefault();
  panel.querySelector("button").onclick = () => {
    form.reset();
    refresh();
  };
  host.append(panel);
  refresh();
}
