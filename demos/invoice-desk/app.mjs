import { attach } from "./scan.mjs";
attach();
import { read, save } from "../../assets/company.mjs";
import { mail, order, classify, extract, checks, post, remaining } from "./model.mjs";
import { el, draw, init, gbp, rows, trail } from "../../assets/desk.mjs";
let selected = 0,
  doc,
  stage = 0,
  error = "",
  ledger = new Map(),
  log = [];
init("invoice-desk", () => ({
  email: mail[selected],
  order,
  priorRegister: ["MY7/INV-70"],
  invoice:
    doc ||
    "Attachment not yet read. Explain what is missing and request extraction before reaching a decision.",
  log,
}));
function render() {
  const [ref, text] = mail[selected],
    reasons = doc ? checks(doc) : [];
  const status = ["Read", "Match", "Approve", "Recover", "Reconciled"];
  const left =
    '<small>Incoming email · simulated inbox</small><h2>Mill Yard Supplies</h2><label>Choose an independent case<br><select id="case">' +
    mail
      .map(
        ([id], i) =>
          '<option value="' +
          i +
          '" ' +
          (selected === i ? "selected" : "") +
          ">" +
          id +
          " · " +
          ["Changed bank", "Short delivery", "Duplicate", "Lost response"][i] +
          "</option>",
      )
      .join("") +
    "</select></label><p>“" +
    text +
    '”</p><a href="' +
    ref +
    '.pdf" target="_blank" rel="noopener">Inspect ' +
    ref +
    ".pdf ↗</a><p>Model suggests <strong>" +
    classify(text) +
    "</strong></p><small>Approved order · PO-804</small>" +
    rows([
      ["Supplier", "MY7 · Bank A"],
      ["Brackets", "12 × £45"],
      ["Accepted · GR-10", "10 units"],
      ["Register includes", "MY7 / INV-70"],
    ]);
  const right =
    (doc
      ? "<small>Extracted from PDF · before VAT</small><h2>" +
        doc.ref +
        " · " +
        gbp(doc.total) +
        "</h2>" +
        rows([
          ["Supplier", doc.supplier + " · Bank " + doc.bank],
          ["Order", doc.order],
          ["Item", doc.item],
          ["Quantity", doc.units + " × " + gbp(doc.unit)],
        ])
      : "<small>Finance review</small><h2>Would you trust the email?</h2><p>Compare the attachment with the approved order, goods received and invoice register. Try the lost response case to post once and recover safely.</p>") +
    (error ? '<p class="outcome warn">' + error + "</p>" : "") +
    (stage === 0
      ? '<button id="next">Extract invoice fields</button>'
      : stage === 1
        ? '<button id="next">Check against records</button>'
        : reasons.length
          ? '<p class="outcome warn"><strong>Hold.</strong> ' +
            reasons.join(" ") +
            '</p><button id="next">Try the next case</button>'
          : stage === 2
            ? '<p class="outcome ok">Matched. My proposed entry is a £450 debit to materials and a £450 credit to payables.</p><button id="next">Approve and post</button>'
            : stage === 3
              ? '<p class="outcome warn">No reply from the ledger. The posting may already exist. Keep the same supplier and reference.</p><button id="next">Retry with the same key</button>'
              : '<p class="outcome ok">Reconciled · ' +
                ledger.size +
                ' new entry · £450 payable. No payment sent.</p><button id="next">Recheck the posting</button>');
  draw(
    '<ol class="steps">' +
      status
        .map(
          (s, i) =>
            '<li class="' +
            (stage === i ? "current" : stage > i ? "done" : "") +
            '">' +
            (i + 1) +
            " · " +
            s +
            "</li>",
        )
        .join("") +
      '</ol><div class="split"><article>' +
      left +
      '</article><article aria-live="polite">' +
      right +
      "</article></div>" +
      trail(log) +
      '<button class="secondary" id="reset">Restart case</button><details><summary>How I built this</summary><p>A small Naive Bayes classifier trained on six fictional messages suggests a category. The PDF reader handles only the supplied text layout. Rules check the figures, a person approves and an in-memory ledger simulates losing the first reply. Changing case clears the ledger. No real email, posting or bank transfer takes place.</p></details>',
  );
  if (
    stage === 4 &&
    doc.ref === "INV-71" &&
    doc.total === 45000 &&
    ledger.size === 1
  ) {
    const transfer = document.createElement("button");
    transfer.id = "transfer";
    transfer.textContent = read().length
      ? "View existing company posting"
      : "Transfer INV-71 to the company ledger";
    transfer.onclick = () => {
      if (!read().length) save(["import"]);
      location.href = "../../company/";
    };
    el("next").after(transfer);
    const challenge = document.createElement("section");
    challenge.innerHTML =
      '<h3>What if the supplier changes the reference?</h3>' +
      '<p>INV-171 claims another ten brackets against PO-804. Try it against the same delivery, then test a further delivery of two units.</p>' +
      '<button class="secondary" id="claim">Check INV-171</button>' +
      '<p role="status" id="balance"></p>';
    transfer.after(challenge);
    el("claim").onclick = () => {
      const second = { ...doc, ref: "INV-171" };
      const failure = checks(second, ledger);
      log.push("INV-171 · " + failure.join(" "));
      el("balance").textContent = "Hold INV-171. " + failure.join(" ") +
        " The ledger still shows " + gbp(ledger.get("MY7/INV-71").total) + " payable.";
      el("claim").textContent = "Try two more accepted units";
      el("claim").onclick = () => {
        const receipt = { accepted: 12 };
        const left = remaining(ledger, receipt);
        const corrected = { ...second, units: left, total: left * order.unit };
        if (checks(second, ledger, receipt).length && !checks(corrected, ledger, receipt).length) {
          el("balance").textContent = "12 accepted less 10 invoiced leaves " + left +
            " units. The £450 claim is still on hold. Request a corrected invoice for " +
            gbp(corrected.total) + " and fresh approval. No extra posting made.";
          log.push("Further delivery simulated · " + gbp(corrected.total) + " eligible for review.");
          el("claim").disabled = true;
        }
      };
    };
  }
  function reset(i) {
    selected = i;
    stage = 0;
    ledger.clear();
    doc = null;
    log = [];
    error = "";
    render();
  }
  el("case").onchange = (e) => reset(Number(e.target.value));
  el("reset").onclick = () => reset(selected);
  el("next").onclick = async () => {
    if (!stage) {
      el("next").disabled = el("case").disabled = el("reset").disabled = true;
      try {
        const r = await fetch(ref + ".pdf");
        if (!r.ok) throw Error();
        doc = extract(await r.text());
        if (doc.ref !== ref) throw Error();
        error = "";
        log.push("Read " + ref + " · " + gbp(doc.total));
        stage++;
      } catch {
        doc = null;
        error = "Attachment unavailable or invalid. Retry before proceeding.";
      }
    } else if (stage === 1) {
      log.push(
        reasons.join(" ") || "Order, receipt, supplier and register checked.",
      );
      stage++;
    } else if (reasons.length) return reset((selected + 1) % mail.length);
    else {
      const result = post(ledger, doc, true);
      log.push(
        stage === 2
          ? "Finance approved · POST MY7/" + ref + " · response lost."
          : result + " · MY7/" + ref + " · " + ledger.size + " new entry.",
      );
      stage = stage === 2 ? 3 : 4;
    }
    render();
  };
}
render();
