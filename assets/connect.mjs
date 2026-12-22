import { books, read, save } from "./company.mjs";
import { gbp } from "./desk.mjs";
export function connect(id) {
  const section = document.createElement("details");
  section.className = "evidence-panel";
  section.id = "connected";
  const active = new URLSearchParams(location.search).has("company");
  section.open = active;
  const main = document.querySelector("main");
  if (active) main.prepend(section);
  else main.append(section);
  function refresh() {
    const events = read(),
      { stage, profit, margin, balances, forecast } = books(events);
    section.innerHTML =
      "<summary>Connected company · Mill Lane Engineering</summary><p>Separate fictional ledger in this tab. Supplier MY7 · INV-71</p><p>Payables " +
      gbp(-balances.Payables) +
      " · Forecast cash " +
      gbp(forecast) +
      " · Gross profit " +
      gbp(profit) +
      " (" +
      margin.toFixed(1) +
      "%)</p>";
    function act(label, event) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.textContent = label;
      btn.onclick = () => {
        save([...read(), event]);
        refresh();
      };
      section.append(btn);
    }
    if (id === "payment-run") {
      if (stage === "duplicate")
        section.insertAdjacentHTML(
          "beforeend",
          "<p>Blocked. Supplier statement £450, ledger £900. Reverse the replay in the company ledger.</p>",
        );
      if (["posted", "corrected"].includes(stage))
        act("Pay the matched £450 balance", "pay");
    }
    if (id === "margin-review") {
      section.insertAdjacentHTML(
        "beforeend",
        "<p>Starting gross profit £2,000. New cost " +
          gbp(balances.Materials - 300000) +
          ". " +
          (stage === "duplicate" ? "One £450 cost is unsupported." : "") +
          "</p>",
      );
      if (stage === "duplicate") act("Reverse the duplicate cost", "reverse");
      if (stage === "paid") act("Close for the board", "close");
    }
    if (id === "invoice-desk" && stage === "open")
      section.insertAdjacentHTML(
        "beforeend",
        "<p>Choose INV-71 · Lost response. After reconciliation, transfer the matched invoice into this company.</p>",
      );
    section.insertAdjacentHTML(
      "beforeend",
      '<p><a href="../../company/">Open the shared journal and board report →</a></p>',
    );
  }
  refresh();
  window.addEventListener("pageshow", refresh);
}
