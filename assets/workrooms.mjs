import { gbp, rows } from "./desk.mjs";
const money = (n) => gbp(n * 100);
const short = (s) => s?.slice(11, 16) || "—";
const box = (name, body) =>
  "<article><small>" + name + "</small>" + body + "</article>";
const table = (head, body) =>
  '<div class="scroll"><table><thead><tr>' +
  head.map((v) => "<th>" + v + "</th>").join("") +
  "</tr></thead><tbody>" +
  body
    .map(
      (row) => "<tr>" + row.map((v) => "<td>" + v + "</td>").join("") + "</tr>",
    )
    .join("") +
  "</tbody></table></div>";
const pair = (a, b) => '<div class="split">' + a + b + "</div>";
const json = async (name) => {
  const r = await fetch(name);
  if (!r.ok) throw Error(name);
  return r.json();
};
export async function source(id) {
  if (["payment-run", "lead-handoff", "data-cleaning"].includes(id))
    return json("browser.json");
  if (id === "credit-control") return json("data/first-review.json");
  if (id === "contract-review")
    return [
      await json("observed.json"),
      (await (await fetch("prompt.txt")).text()).trim().split(/\r?\n/).slice(2),
    ];
  if (id === "crm-review") return json("meeting.json");
  return null;
}
export function compareBank(data, i) {
  const [approved, raw] = data,
    bank = [raw, raw.slice(1), approved][i];
  const key = (r) => [r.supplier, r.invoice, r.pence].join("/");
  const counts = new Map();
  for (const r of bank) counts.set(key(r), (counts.get(key(r)) || 0) + 1);
  const diff = approved.map((r) => [
    r.supplier,
    r.invoice,
    gbp(+r.pence),
    counts.get(key(r)) || 0,
  ]);
  return {
    diff,
    lines: bank.length,
    total: bank.reduce((s, r) => s + Number(r.pence), 0),
    issues: diff.filter((r) => r[3] !== 1).length,
  };
}
export function view(id, [i, j], data) {
  switch (id) {
    case "payment-run": {
      const { diff, lines, total, issues } = compareBank(data, i);
      return box(
        "Bank export · " + lines + " instructions",
        "<h2>" +
          gbp(total) +
          " · " +
          issues +
          " exceptions</h2>" +
          table(
            ["Supplier", "Reference", "Approved", "Bank lines"],
            diff.slice(0, 2),
          ) +
          "<details><summary>Inspect the remaining 16 instructions</summary>" +
          table(
            ["Supplier", "Reference", "Approved", "Bank lines"],
            diff.slice(2),
          ) +
          "</details>",
      );
    }
    case "credit-control": {
      const grid = data.invoices.map((r, k) => [
        r.reference,
        r.due_date.slice(8) +
          " " +
          (r.due_date.includes("-11-") ? "Nov" : "Dec"),
        gbp(
          k ? r.gross_pence - r.received_pence : [120000, 30000, 0, 120000][i],
        ),
        k
          ? k === 4
            ? "Not due"
            : r.status
          : ["Call", "Part paid", "Paid", "Disputed"][i],
      ]);
      return box(
        "Customer account · 26 November",
        "<h2>" +
          data.customers[0].name +
          "</h2>" +
          table(["Invoice", "Due", "Open", "Queue"], grid),
      );
    }
    case "first-bill":
      return pair(
        box(
          "FH01 / June · before VAT",
          table(
            ["Service", "Expected", "Trial"],
            [
              ["Main", "£300", j ? "£450" : "£300"],
              ["Second · 15 days", "£150", j ? "£0" : "£150"],
              ["Total", "£450", "£450"],
            ],
          ),
        ),
        box(
          "Old system · pending instructions",
          "<h2>" +
            ["One item", "Two items", "Clear"][i] +
            "</h2>" +
            rows([
              ["Second circuit", i === 2 ? "—" : "+£150"],
              ["Credit", i === 1 ? "−£150" : "—"],
              ["Net pending", i === 0 ? "£150" : "£0"],
            ]),
        ),
      );
    case "contract-review": {
      const doc = data[1][i + 1],
        observed = data[0][i + 1];
      const text = doc.split(/ (?=[A-H]\d:)/);
      return pair(
        box(
          "Signed terms · " + observed.case,
          "<h2>" +
            text.shift() +
            "</h2>" +
            text
              .map(
                (t) =>
                  "<p>" +
                  (observed.evidence.includes(t.slice(0, 2))
                    ? "<mark>" + t + "</mark>"
                    : t) +
                  "</p>",
              )
              .join(""),
        ),
        box(
          "Recorded model response",
          "<h2>" +
            (observed.rate ? money(observed.rate) + " per hour" : "Referral") +
            "</h2><p>Highlighted references · " +
            observed.evidence.join(", ") +
            '</p><p>Compare the work date and scope with the signed clauses before using this rate.</p><a href="observed.json">Inspect all eight recorded decisions</a>',
        ),
      );
    }
    case "data-cleaning": {
      const [master, legacy] = data,
        selected = legacy[[1, 0, 2, 3][i]];
      const record = (r) => [r.id, r.name, r.entity || "—", r.account || "—"];
      return box(
        "Import crosswalk · selected row and targets",
        table(
          ["ID", "Name", "Entity", "Bank"],
          [selected, ...master].map(record),
        ) +
          "<p>Normalised name · " +
          selected.name.trim().replace(/\s+/g, " ").toLowerCase() +
          "</p>",
      );
    }
    case "lead-handoff": {
      const list = data[String(i) + j];
      const grid = list.map((r) => [
        r.lead_id,
        short(r.assigned_at),
        short(r.contacted_at),
        r.outcome,
      ]);
      return box(
        "SQL snapshot · 15:00 UTC",
        "<h2>" +
          list.filter((r) => r.outcome.endsWith("overdue")).length +
          " open · " +
          list.filter((r) => r.outcome === "Completed late").length +
          " completed late</h2>" +
          table(["Lead", "Assigned", "Contact", "Outcome"], grid.slice(8)) +
          "<details><summary>Eight on-time leads and source query</summary>" +
          table(["Lead", "Assigned", "Contact", "Outcome"], grid.slice(0, 8)) +
          '<a href="handoff.sql">Inspect SQL</a></details><p>These four snapshots were calculated in SQLite. Choosing a later event changes the result shown.</p>',
      );
    }
    case "month-end":
      return pair(
        box(
          "October · management accounts",
          rows([
            ["Issued profit", "£42,000"],
            ["Release accrual", i ? "Unverified" : "+£6,000"],
            ["Invoice INV-47", "−£8,400"],
            ["Proposed October profit", i || j ? "Unchanged" : "£39,600"],
          ]),
        ),
        box(
          "Journal preview",
          i || j
            ? "<p>No October entry. Keep the issued figures and refer the work or period.</p>"
            : table(
                ["Account", "Debit", "Credit"],
                [
                  ["Accrual", "£6,000", "—"],
                  ["Cost", "£2,400", "—"],
                  ["Payable", "—", "£8,400"],
                ],
              ) + "<p>Subject to approval. Original pack retained.</p>",
        ),
      );
    case "aperture":
      return box(
        "Order → inspection → accounts payable",
        table(
          ["Stage", "Units", "Value"],
          [
            ["Delivered", 60, "£2,700"],
            ["Accepted", i ? 48 : 36, i ? "£2,160" : "£1,620"],
            ["Already billed", 12, "£540"],
            ["Available", i ? 36 : 24, i ? "£1,620" : "£1,080"],
            ["Invoice", 36, "£1,620"],
          ],
        ) +
          "<p>Approval · " +
          (j ? "New version outstanding" : "Original version on file") +
          "</p>",
      );
    case "cash-reporting": {
      const fri = 12000 + (i ? 0 : 1500) - (j ? 12000 : 14000);
      return box(
        "Bank balance · no overdraft",
        [
          ["Thursday", 12000 + (i ? 0 : 1500)],
          ["Friday", fri],
          ["Monday", fri + 5000],
          ["Tuesday", 4500],
        ]
          .map(
            ([label, v]) =>
              '<div class="balance"><strong>' +
              label +
              '</strong><meter min="0" max="13500" value="' +
              Math.abs(v) +
              '"></meter><b style="color:' +
              (v < 0 ? "#a13314" : "#123857") +
              '">' +
              money(v) +
              "</b></div>",
          )
          .join(""),
      );
    }
    case "cost-to-complete": {
      const cost = [6, 5, 7][i] * 1100;
      return pair(
        box(
          "Forecast bridge",
          rows([
            ["Latest estimate", "£50,000"],
            ["Remove original", "−£4,000"],
            ["Replacement", money(cost)],
            ["Revised cost", money(46000 + cost)],
          ]),
        ),
        box(
          "Margin on £60,000",
          '<strong class="metric">' +
            ((14000 - cost) / 600).toFixed(2) +
            "%</strong><p>" +
            (j ? "Sensitivity only · quote pending" : "Quote supported") +
            "</p><p>£1,100 already accrued. " +
            money(cost - 1100) +
            " remains.</p>",
        ),
      );
    }
    case "billing":
      return box(
        "J103 / Site evidence",
        rows([
          ["Signed report S13", "Job J103"],
          ["Filed on", i ? "J103" : "J104"],
          ["D23 · £750", j ? "Posted" : "Draft"],
          ["J104", "Already invoiced"],
        ]),
      );
    case "crm-review":
      return pair(
        box(
          "Meeting note · " + data.opportunity,
          data.notes
            .map((n) => "<p><b>" + n.speaker + "</b><br>“" + n.quote + "”</p>")
            .join(""),
        ),
        box(
          "Pipeline",
          rows([
            ["Current", data.stage],
            ["Suggested", data.candidate.stage],
            ["Verified orders", i === 2 ? "1" : "0"],
            ["Owner", data.candidate.owner],
          ]),
        ),
      );
    case "proposal-review":
      return pair(
        box(
          "Customer request",
          "<p>First four assemblies within six weeks. Confirm the remaining eight.</p><b>Approved price · £48,000</b>",
        ),
        box(
          "Proposal preview",
          "<p>" +
            (j
              ? "We’ll confirm the requested date for the first four and agree the schedule for the remaining eight."
              : "We will deliver all twelve within six weeks.") +
            "</p><p>" +
            (i
              ? "One delivery included. We’ll quote for extra deliveries."
              : "Three deliveries included.") +
            "</p><b>Gross profit · " +
            money(i ? 12000 : 11300) +
            "</b>",
        ),
      );
    case "import-recovery":
      return box(
        "Closed batch · source to staging",
        table(
          ["ID", "Source", "Staged customer", "Staged"],
          [
            ["S101", "North", "North", "£1,200"],
            [
              "S102",
              "South",
              i === 3 ? "North" : i ? "South" : "—",
              i ? "£825" : "—",
            ],
            ["S103", "West", "West", "£1,600"],
          ],
        ) +
          '<p><a href="../api-lab/">Trace these same records through the API →</a></p>',
      );
  }
}
export const actions = {
  "payment-run": "Compare the bank file",
  "first-bill": "Reconcile June",
  "credit-control": "Prepare the call list",
  "data-cleaning": "Check this supplier",
  "lead-handoff": "Route outstanding leads",
  "month-end": "Prepare the board note",
  "contract-review": "Check the rate",
  aperture: "Match the invoice",
  billing: "Check draft D23",
  "proposal-review": "Check the promise",
  "crm-review": "Review forecast stage",
  "cost-to-complete": "Recalculate the forecast",
  "cash-reporting": "Check funding",
  "import-recovery": "Reconcile the batch",
};
