import { register } from "./register.mjs";
import { approved, gate, paymentCheck } from "./gates.mjs";
export function control(el, note) {
  const updateWave = register();
  const state = {
    phase: "rehearsal",
    signed: false,
    owner: false,
    backup: false,
    file: [approved[0], approved[0], approved[2]],
  };
  function refresh() {
    updateWave(state.phase);
    const checks = [
      ["Project costs", state.signed],
      ["Bank export", paymentCheck(state.file)],
      ["User test", state.owner],
      ["Restore test", state.backup],
    ];
    el("progress").value = checks.filter(([, ok]) => ok).length;
    el("gates").textContent = checks
      .map(([name, ok]) => name + (ok ? " ✓" : " pending"))
      .join(" · ");
    el("bank").textContent = state.file
      .map(([id, p]) => id + " £" + (p / 100).toLocaleString("en-GB"))
      .join(" · ");
    el("switch").disabled = gate(state, "switch") === state.phase;
    el("monitor").hidden = state.phase !== "monitoring";
    el("preflight").disabled = state.phase !== "rehearsal";
  }
  el("fix").onclick = () => {
    state.file = approved;
    el("fix").disabled = true;
    note(
      "Payments rebuilt from the approved list. P02 restored, duplicate P01 removed.",
    );
    refresh();
  };
  for (const k of ["owner", "backup"])
    el(k).onchange = (e) => {
      state[k] = e.target.checked;
      note(
        (k === "owner" ? "User test" : "Restore test") +
          (state[k] ? " confirmed." : " withdrawn."),
      );
      refresh();
    };
  const messages = {
    monitoring:
      "New system active in rehearsal. Keep writes paused until the first batch agrees.",
    restored:
      "Original snapshot restored. Keep the new system closed and investigate the missing posting.",
    complete: "Seven of seven opening lines verified. Rehearsal complete.",
  };
  for (const action of ["switch", "rollback", "verify"])
    el(action).onclick = () => {
      const next = gate(state, action);
      if (next === state.phase) return;
      state.phase = next;
      el("phase").textContent = messages[next];
      note(messages[next]);
      refresh();
    };
  el("batch").onchange = () => {
    el("verify").hidden = el("batch").value !== "7";
    el("rollback").hidden = !el("verify").hidden;
  };
  refresh();
  return () => {
    state.signed = true;
    refresh();
  };
}
