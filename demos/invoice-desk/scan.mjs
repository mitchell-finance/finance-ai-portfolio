// Fixed-box digit recognition. No network requests or live supplier data.
const cases = [
  ["Mill Yard Supplies", "MY7 · INV-71", "10 brackets × £45", "450", 450, 0],
  ["Canal Print", "CP8 · CP-18", "25 folders × £15", "375", 375, 1],
  ["Canal Print", "CP8 · CP-19", "25 folders × £15", "395", 375, 1],
  ["Mill Yard Supplies", "MY7 · INV-74", "10 brackets × £45", "45 ", 450, 0],
];
const cell = 32,
  height = 46;
function paint(ctx, digit, x, y, font) {
  ctx.fillStyle = "#10223d";
  ctx.font = font;
  ctx.fillText(digit, x + 4, y + 35);
}
function pixels(ctx, x, y) {
  const d = ctx.getImageData(x, y, cell, height).data;
  return Array.from({ length: cell * height }, (_, i) =>
    d[i * 4] < 145 ? 1 : 0,
  );
}
function templates() {
  const c = document.createElement("canvas");
  c.width = cell;
  c.height = height;
  const ctx = c.getContext("2d", { willReadFrequently: true });
  const bank = [];
  for (const font of ["32px monospace", "bold 32px Arial"]) {
    for (let i = 0; i < 10; i++) {
      ctx.fillStyle = "white";
      ctx.fillRect(0, 0, cell, height);
      paint(ctx, String(i), 0, 0, font);
      bank.push([i, pixels(ctx, 0, 0)]);
    }
  }
  return bank;
}
function read(bits, bank) {
  const scores = bank
    .map(([n, ref]) => {
      let intersection = 0,
        union = 0;
      for (let k = 0; k < bits.length; k++) {
        intersection += bits[k] & ref[k];
        union += bits[k] | ref[k];
      }
      return [n, intersection / (union || 1)];
    })
    .sort((a, b) => b[1] - a[1]);
  const [digit, best] = scores[0],
    gap = best - scores.find(([n]) => n !== digit)[1];
  return {
    digit: best < 0.52 || gap < 0.025 ? "?" : digit,
    score: Math.round(100 * best),
  };
}
function scan(canvas, index, bank) {
  const [name, id, line, digits, expected, layout] = cases[index];
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  ctx.fillStyle = "white";
  ctx.fillRect(0, 0, 520, 210);
  ctx.fillStyle = "#10223d";
  ctx.font = "bold 21px Arial";
  ctx.fillText(name, 20, 34);
  ctx.font = "16px Arial";
  ctx.fillText(id, 20, 63);
  ctx.fillText(line, 20, 98);
  const x = layout ? 128 : 390,
    y = 125;
  ctx.fillText("Total GBP", x - 94, y + 29);
  for (let k = 0; k < 3; k++)
    paint(
      ctx,
      digits[k],
      x + cell * k + (layout ? 1 : 0),
      y,
      layout ? "bold 32px Arial" : "32px monospace",
    );
  ctx.fillStyle = "#ddd";
  ctx.fillRect(x, y + 21, cell * 3, 2);
  // Only the pixels in the three amount boxes are passed to the recogniser.
  const boxes = [0, 1, 2].map((k) => pixels(ctx, x + cell * k, y));
  const recognise = (b) => boxes.map((bits) => read(bits, b));
  const result = recognise(bank);
  return {
    amount: result.map((r) => r.digit).join(""),
    scores: result.map((r) => r.score),
    baseline: recognise(bank.slice(0, 10))
      .map((r) => r.digit)
      .join(""),
    expected,
  };
}
export function attach() {
  const panel = document.createElement("details");
  panel.className = "evidence-panel";
  panel.id = "scan";
  panel.innerHTML =
    '<summary>Try reading a scanned total · two layouts</summary><p>These synthetic raster forms are separate from the PDF posting above. I compare each digit with ten reference shapes in two fonts. The scores measure pixel overlap, not the probability of a correct invoice.</p><label>Document <select id="sample">' +
    cases
      .map(([name, id], i) => '<option value="' + i + '">' + id + "</option>")
      .join("") +
    '</select></label><canvas width="520" height="210" style="width:100%;max-width:520px;border:1px solid #bbc8dc" role="img"></canvas><p id="reading"></p><label>Human review · whole pounds <input inputmode="numeric" maxlength="3" id="manual"></label><button id="compare">Compare with order</button><p id="reviewed" role="status"></p><h3>One font versus two</h3><p id="benchmark"></p><p>Try CP-19 for a price difference or INV-74 for a missing digit. Ask for a new document if the total is incomplete. No entry is posted.</p>';
  const q = (s) => panel.querySelector(s),
    canvas = q("canvas"),
    bank = templates();
  const observations = cases.map((_, i) => scan(canvas, i, bank));
  const complete = observations.slice(0, 3);
  const count = (key) =>
    complete.filter((o, i) => o[key] === cases[i][3]).length;
  q("#benchmark").textContent =
    "Exact reads on the three complete fictional totals · one font " +
    count("baseline") +
    "/3 · two fonts " +
    count("amount") +
    "/3. This tiny comparison uses known layouts and fonts. It cannot predict real supplier accuracy.";
  function show() {
    const i = Number(q("select").value),
      o = scan(canvas, i, bank);
    canvas.setAttribute(
      "aria-label",
      cases[i].slice(0, 4).join(" · ") + " GBP",
    );
    q("#reading").textContent =
      "Read £" +
      o.amount +
      " · digit similarity " +
      o.scores.join("%, ") +
      "%.";
    q("#manual").value = o.amount.includes("?") ? "" : o.amount;
    q("#reviewed").textContent = "";
    q("#compare").onclick = () => {
      const v = q("#manual").value;
      q("#reviewed").textContent = cases[i][3].includes(" ")
        ? "Hold. Obtain a complete invoice. Never fill in a missing digit from the order."
        : v !== cases[i][3]
          ? "Hold. Enter the total printed on this document."
          : Number(v) !== o.expected
            ? "Hold. Printed total differs from the £" + o.expected + " order."
            : "Human review recorded. £" + v + " agrees with the order.";
    };
  }
  q("#manual").oninput = () => (q("#reviewed").textContent = "");
  q("select").onchange = show;
  show();
  document.querySelector("#workspace").before(panel);
}
