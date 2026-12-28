import { exercises } from "./exercises.mjs";
import { init, el, draw, trail } from "./desk.mjs";
import { actions, source, view, compareBank } from "./workrooms.mjs";
const id = document.body.dataset.demo,
  x = exercises[id],
  choices = x.controls.map(() => 0),
  log = [];
const evidence = () => ({
  original: x.evidence,
  selected: choices.map(
    (n, i) => x.controls[i][0] + " — " + x.controls[i][n + 1],
  ),
  records: el("records")?.innerText,
});
init(id, evidence);
async function run() {
  const panel=el("ai");
  const buttons=panel.querySelectorAll(".copy-panel button");
  buttons.forEach(b=>b.disabled=true);
  panel.querySelector("[role=status]").textContent="Loading the records for both prompts…";
  const data = await source(id);
  function render() {
    const controls = x.controls
      .map(
        ([label, ...options], k) =>
          "<fieldset><legend>" +
          label +
          "</legend>" +
          options
            .map(
              (s, i) =>
                '<button class="secondary pick" data-field="' +
                k +
                '" data-index="' +
                i +
                '" aria-pressed="' +
                (choices[k] === i) +
                '">' +
                (id === "contract-review" ? s.split(".")[0] : s) +
                "</button>",
            )
            .join("") +
          "</fieldset>",
      )
      .join("");
    draw(
      "<p>" +
        x.evidence +
        "</p>" +
        controls +
        '<div id="records">' +
        view(id, choices, data) +
        '</div><button id="run">' +
        actions[id] +
        '</button><button class="secondary" id="reset">Start again</button><div id="answer" role="status"></div><div id="history">' +
        (log.length ? trail(log) : "") +
        "</div><p>Change the inputs to compare scenarios. Each starts from the original fictional records.</p>",
    );
    for (const btn of document.querySelectorAll(".pick"))
      btn.onclick = () => {
        const { field, index } = btn.dataset;
        choices[field] = Number(index);
        render();
        document
          .querySelector(
            '[data-field="' + field + '"][data-index="' + index + '"]',
          )
          .focus({ preventScroll: true });
      };
    el("reset").onclick = () => {
      choices.fill(0);
      log.length = 0;
      render();
    };
    el("run").onclick = () => {
      const r = id === "payment-run"
        ? x.review(choices[0], compareBank(data, choices[0]))
        : x.review(...choices);
      el("answer").innerHTML =
        '<div class="outcome ' +
        (r.hold ? "warn" : "ok") +
        '"><strong class="metric">' +
        r.value +
        "</strong><b>" +
        r.decision +
        "</b><p>" +
        r.note +
        "</p></div>";
      const entry =
        evidence().selected.join(" · ") + " → " + r.decision + " · " + r.value;
      if (log.at(-1) !== entry) log.push(entry);
      el("history").innerHTML = trail(log);
      el("answer").scrollIntoView({ block: "nearest" });
    };
  }
  render();
  if(id==="contract-review"){
    const {attach}=await import("../demos/contract-review/comparison.mjs");
    attach(...data);
  }
  buttons.forEach(b=>b.disabled=false);
}
run().catch(() => {
  el("ai").querySelector("[role=status]").textContent="Prompts need the complete records. Reload to try again.";
  el("workspace").textContent =
    "Could not read the sample records. Reload or open the workings below.";
  const retry=document.createElement("button");
  retry.textContent="Try again";
  retry.onclick=()=>{retry.disabled=true;run()};
  el("workspace").append(retry);
});
