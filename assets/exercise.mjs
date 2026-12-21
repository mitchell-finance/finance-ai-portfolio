import { exercises } from "./exercises.mjs";
import { init, el, draw, trail } from "./desk.mjs";
const id = document.body.dataset.demo;
const x = exercises[id],
  log = [];
const choices = x.controls.map(() => 0);
function evidence() {
  return {
    original: x.evidence,
    selected: choices.map(
      (n, i) => x.controls[i][0] + " — " + x.controls[i][n + 1],
    ),
  };
}
init(id, evidence);
function render() {
  draw(
    '<div class="split"><article><small>01 / Source records</small><h2>Review the evidence</h2><p>' +
      x.evidence +
      "</p>" +
      x.controls
        .map(
          ([name, ...options], i) =>
            "<label>" +
            name +
            '<br><select id="field' +
            i +
            '">' +
            options
              .map(
                (s, n) =>
                  '<option value="' +
                  n +
                  '" ' +
                  (choices[i] === n ? "selected" : "") +
                  ">" +
                  (s.length > 36 ? s.slice(0, 32) + "…" : s) +
                  "</option>",
              )
              .join("") +
            "</select></label>" +
            (options.some((s) => s.length > 36)
              ? "<p>" + options[choices[i]] + "</p>"
              : ""),
        )
        .join("") +
      '</article><article><small>02 / Finance decision</small><h2>What would you do?</h2><p>Choose an outcome, then compare your decision with mine.</p><button id="hold">Hold for review</button><button class="secondary" id="pass">Proceed to next step</button><div id="answer" aria-live="polite"></div></article></div><button class="secondary" id="reset">Start again</button><div id="history">' +
      (log.length ? trail(log) : "") +
      "</div><p>Change the evidence to try another outcome. These are independent snapshots. The full workings include the original records and tests.</p>",
  );
  choices.forEach(
    (_, i) =>
      (el("field" + i).onchange = (e) => {
        choices[i] = Number(e.target.value);
        render();
        el("field" + i).focus();
      }),
  );
  el("reset").onclick = () => {
    choices.fill(0);
    log.length = 0;
    render();
  };
  for (const key of ["hold", "pass"])
    el(key).onclick = () => {
      const r = x.review(...choices);
      const match = (key === "hold") === r.hold;
      el("answer").innerHTML =
        '<div class="outcome ' +
        (r.hold ? "warn" : "ok") +
        '"><small>' +
        (match ? "We agree" : "I would decide differently") +
        '</small><strong class="metric">' +
        r.value +
        "</strong><b>" +
        r.decision +
        "</b><p>" +
        r.note +
        "</p></div>";
      const entry =
        evidence().selected.join(" · ") +
        " → " +
        (key === "hold" ? "Hold" : "Proceed") +
        " / " +
        r.decision +
        " · " +
        r.value;
      if (log.at(-1) !== entry) log.push(entry);
      el("history").innerHTML = trail(log);
    };
}
render();
