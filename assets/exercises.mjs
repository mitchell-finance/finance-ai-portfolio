// Each exercise starts with a source record and a set of alternative snapshots.
// Values are whole pounds unless marked otherwise.
const money = (n) =>
  (n < 0 ? "−" : "") + "£" + Math.abs(n).toLocaleString("en-GB");
const result = (value, decision, note, hold = false) => ({
  value,
  decision,
  note,
  hold,
});
export const exercises = {
  "first-bill": {
    evidence:
      "FH01 · June before VAT. Both services cost £300 monthly. The second was ordered on 10 June, the switch was on 15 June and activation was on 16 June. Charge from activation inclusive over 30 days. Pending items are not invoiced.",
    controls: [
      [
        "Old system queue",
        "£150 charge",
        "£150 charge and £150 credit",
        "Cleared",
      ],
      [
        "New trial allocation",
        "Main £300 · second £150",
        "Main £450 · second £0",
      ],
    ],
    review(q, b) {
      const expected = 300 + ((30 - 16 + 1) * 300) / 30,
        pending = [1, 2, 0][q];
      return result(
        money(expected) + " expected",
        pending || b ? "Hold the £450 bill" : "Release the recurring bill",
        (b
          ? "Move £150 from the main service to the second and rerun the trial. "
          : "Both service lines agree. ") +
          (pending
            ? pending +
              " pending " +
              (pending === 1 ? "item" : "items") +
              " net to " +
              money(q === 0 ? 150 : 0) +
              ". UK Billing Operations must clear the queue and rerun the check."
            : "The queue is clear. UK Finance owns release."),
        !!(pending || b),
      );
    },
  },
  "payment-run": {
    evidence:
      "Approved file and bank file each contain 18 payments worth £42,600. Sixteen agree. The other two approvals are SUP-01 / INV-101 and SUP-02 / INV-102 for £2,400 each.",
    controls: [
      [
        "Choose the bank export",
        "INV-101 twice",
        "INV-101 only",
        "INV-101 and INV-102",
          "Corrected file plus £100",
      ],
    ],
    review(i, comparison) {
      // The browser supplies the independently counted lines. The fixed
      // snapshots also let a reader run each exercise without loading a file.
      const { total, issues, lines, diff } = comparison ?? {
        total: [4260000, 4020000, 4260000, 4270000][i],
        issues: [2, 1, 0, 1][i],
        lines: [18, 17, 18, 19][i],
      };
      const held = issues !== 0;
      const details = diff
        ? diff.filter(row => row[3] !== row[4]).map(row =>
            row[1] + " has " + row[3] + " in the file and " + row[4] + " approved.",
          ).join(" ")
        : ["Duplicate INV-101 and missing INV-102.", "INV-102 is missing.", "", "INV-999 has no authority."][i];
      return result(
        money(total / 100),
        held ? "Hold the file" : "Ready for authorisation",
        held
          ? (details || "Check the authority file for duplicates.") +
            " Rebuild from approvals and compare every reference."
          : lines + " distinct instructions agree to the approved list.",
        held,
      );
    },
  },
  "cash-reporting": {
    evidence:
      "Thursday opens with £12,000 including the factor’s advance. The factor retains £8,500 of £10,000. A £14,000 supplier run falls due Friday and £5,000 arrives Monday. No overdraft.",
    controls: [
      ["Remaining £1,500 clears", "Thursday", "Following Tuesday"],
      [
        "Friday decision",
        "Pay in full",
        "Defer £2,000 until Tuesday after receipts",
      ],
    ],
    review(late, delay) {
      const fri = 12000 + (late ? 0 : 1500) - 14000 + delay * 2000;
      return result(
        money(fri) + " Friday",
        fri < 0 ? "Funding needed" : "Friday covered",
        "Monday closes at " +
          money(fri + 5000) +
          ". After all receipts and payments Tuesday closes at £4,500. " +
          (delay
            ? "Agree revised terms before deferring payment."
            : "Check the low point before releasing the run."),
        fri < 0,
      );
    },
  },
  "cost-to-complete": {
    evidence:
      "Contract £60,000. The £50,000 forecast includes four weeks of plant at £1,000. Replacement hire costs £1,100 a week. £1,100 already accrued belongs to the replacement period.",
    controls: [
      ["Revised hire period", "Six weeks", "Five weeks", "Seven weeks"],
      [
        "Evidence for revised rate",
        "Approved supplier quote",
        "Unconfirmed verbal estimate",
      ],
    ],
    review(i, unconfirmed) {
      if (unconfirmed)
        return result(
          "£50,000 on file",
          "Hold the revision",
          "Confirm the supplier’s rate and hire dates before replacing the agreed forecast.",
          true,
        );
      const weeks = [6, 5, 7][i],
        forecast = 50000 - 4000 + weeks * 1100;
      return result(
        money(forecast) + " cost",
        money(60000 - forecast) + " forecast margin",
        "Replace the original £4,000 with " +
          money(weeks * 1100) +
          ". With week one accrued, " +
          money((weeks - 1) * 1100) +
          " of the new hire remains to recognise.",
      );
    },
  },
  "month-end": {
    evidence:
      "The October pack showed £42,000 profit after a £6,000 accrual for J17 / W8. INV-47 arrives on 5 November for £8,400 of work completed on 29 October.",
    controls: [
      ["Invoice work reference", "J17 / W8", "J17 / W9", "Missing"],
      ["Period decision", "Review reopening", "October stays closed"],
    ],
    review(ref, closed) {
      if (ref)
        return result(
          "£42,000 issued",
          "Investigate the work reference",
          "Keep the estimate until the work is matched. Check for a separate obligation.",
          true,
        );
      return result(
        closed ? "£42,000 issued" : money(42000 + 6000 - 8400) + " proposed",
        closed ? "Refer the timing decision" : "Seek FD approval",
        "The extra cost is £2,400 after releasing the £6,000 estimate. Keep the original pack and document the period decision.",
        !!closed,
      );
    },
  },
  aperture: {
    evidence:
      "60 units delivered at £45. The supplier bills 36 units. Twelve units have already been billed. Approval covers only the original order revision.",
    controls: [
      ["Cumulative acceptance", "36 after reinspection", "48 originally"],
      ["Order version", "Original", "Revised without approval"],
    ],
    review(i, rev) {
      const capacity = [36, 48][i] - 12,
        excess = 36 - capacity;
      return result(
        money(capacity * 45) + " available",
        excess || rev ? "Hold invoice" : "Eligible for finance review",
        (excess
          ? money(excess * 45) + " exceeds the accepted balance. "
          : "The £1,620 invoice matches. ") +
          (rev
            ? "Obtain approval for this revision."
            : "The original approval applies."),
        !!(excess || rev),
      );
    },
  },
  "credit-control": {
    evidence:
      "Example Works · 26 November. DEMO-101 is overdue £1,200. DEMO-102 £800 disputed, 103 £600 paid, 104 £450 factored and 105 £300 due 1 December. Only undisputed overdue balances managed here can be chased.",
    controls: [
      [
        "Update DEMO-101",
        "No change",
        "£900 allocated",
        "Paid in full",
        "Customer disputes the balance",
      ],
    ],
    review(i) {
      const open = 1200 - [0, 900, 1200, 0][i],
        chase = i === 3 ? 0 : open;
      return result(
        money(chase) + " to chase",
        chase ? "Review draft for DEMO-101" : "Suppress the reminder",
        chase
          ? "Draft for human review — Could you confirm when the remaining " +
              money(chase) +
              " on DEMO-101 will be paid? Check the ledger again before sending."
          : i === 3
            ? "Refer both disputed balances to the office."
            : "DEMO-101 is settled. Keep the £800 dispute with the office.",
        !chase,
      );
    },
  },
  billing: {
    evidence:
      "J103 has a £750 draft D23. Signed report S13 carries the original reference J103 but was filed against J104, already invoiced. Check the original and correct the filing before release.",
    controls: [
      [
        "Office evidence",
        "Report still on J104",
        "Original checked, S13 refiled on J103",
      ],
      ["Draft status", "D23 remains in draft", "D23 already posted"],
    ],
    review(i, p) {
      return result(
        i && !p ? "£750 for review" : "£0 to release",
        p ? "Prevent repeat billing" : i ? "Review D23" : "Hold D23",
        p
          ? "Trace the posted invoice and retain the original evidence. Do not raise a second draft."
          : i
            ? "Use the existing draft. J104 stays billed."
            : "Confirm the signed reference before moving S13. Do not ask site to recreate it.",
        !!(p || !i),
      );
    },
  },
  "crm-review": {
    evidence:
      "OP-17 · Proposal sent. Buyer — “We’ll raise the PO once the board approves it.” Account manager — “I’ll send the board pack on Friday.” The proposed CRM stage is Won.",
    controls: [
      [
        "Order evidence",
        "Empty register",
        "Board approval only",
        "Verified matching purchase order",
      ],
    ],
    review(i) {
      return result(
        i === 2 ? "1 order" : "0 orders",
        i === 2 ? "Review change to Won" : "Keep Proposal sent",
        i === 2
          ? "Check the order value and terms before updating the forecast."
          : "Do not count the opportunity as committed. The account manager owns Friday’s board pack.",
        i !== 2,
      );
    },
  },
  "proposal-review": {
    evidence:
      "The £48,000 costing allows one delivery and £12,000 gross profit. The buyer requested the first four of twelve assemblies within six weeks. The draft promises all twelve within six weeks and three deliveries. Each extra delivery costs £350.",
    controls: [
      [
        "Delivery terms",
        "Three included",
        "One included, extras quoted separately",
      ],
      [
        "Schedule",
        "All twelve promised",
        "First four requested, dates subject to confirmation",
      ],
    ],
    review(i, j) {
      return result(
        money(12000 - (i ? 0 : 700)) + " gross profit",
        i && j ? "Ready for internal review" : "Revise the draft",
        (!i
          ? "Two extra deliveries absorb £700. "
          : "Price allows one delivery. ") +
          (!j
            ? "Operations must confirm dates."
            : "Use conditional wording for all dates."),
        !(i && j),
      );
    },
  },
  "data-cleaning": {
    evidence:
      "M1 and M2 are existing supplier records. Legal identity and verified bank label must corroborate the name. No automatic merges.",
    controls: [
      [
        "Import row",
        "L2 · Name M1, entity and bank M2",
        "L1 · Extra spaces, entity and bank M1",
        "L3 · Same entity, changed bank label",
        "L4 · No corroborating identifiers",
      ],
    ],
    review(i) {
      return result(
        ["Conflict", "Possible M1", "Bank change", "Unmatched"][i],
        i === 1 ? "Propose M1 for review" : "Hold the import",
        [
          "Check the original legal identity. A name match alone could misdirect payment.",
          "Normalise the spacing and case. Ask the owner to confirm M1.",
          "Verify the change independently with a known contact.",
          "Obtain identifiers before creating or merging a record.",
        ][i],
        i !== 1,
      );
    },
  },
  "import-recovery": {
    evidence:
      "Closed batch · S101 North £1,200, S102 South £825 and S103 West £1,600. Staging initially contains only S101 and S103. Each invoice reference must be unique within its batch.",
    controls: [
      [
        "Staging event",
        "Initial import",
        "Replay missing S102",
        "Replay the same S102 twice",
        "Existing S102 names North",
      ],
    ],
    review(i) {
      const rows = new Map([
        ["S101", 1200],
        ["S103", 1600],
      ]);
      for (let n = 0; n < i; n++) rows.set("S102", 825);
      return result(
        money([...rows.values()].reduce((a, b) => a + b, 0)),
        ["Recover S102", "Batch reconciled", "No duplicate", "Hold for review"][
          i
        ],
        rows.size +
          " staged. " +
          [
            "A recent invoice is no proof that earlier ones arrived.",
            "All three records agree to source.",
            "The same key is already present. The balance is unchanged.",
            "Totals agree but the customer must be South. Do not overwrite the conflict.",
          ][i],
        i === 0 || i === 3,
      );
    },
  },
  "lead-handoff": {
    evidence:
      "15:00 UTC · 12 leads. Eight received timely human contact. L09 repeats L01. L10 belongs to an existing account. L11 missed assignment at 10:00. L12 has only an automated email at 09:12 and needed human contact by 13:00.",
    controls: [
      ["L11", "No assignment", "Assigned and contacted at 14:00"],
      ["L12", "Automatic email only", "Personal call at 14:30"],
    ],
    review(a, b) {
      const open = 2 - a - b;
      return result(
        open + " of 10 open",
        open ? open * 10 + "% need attention" : "No open handoffs",
        (!a ? "Marketing Operations should check L11. " : "") +
          (!b ? "Sales should verify outreach on L12. " : "") +
          "Both original deadlines were missed even if resolved later.",
        !!open,
      );
    },
  },
  "contract-review": {
    evidence:
      "Recorded AI pilot · five supported rates and three referrals in eight fictional files. A signed replacement applies only to its phase from its effective date. Conflicting terms need a person.",
    controls: [
      [
        "Evidence",
        "B · Installation 12 May. £70 replaced by £83 for installation from 10 May.",
        "C · Survey 12 May. £69, installation alone changes to £84.",
        "D · Installation 9 May. £71 replaced by £90 from 10 May.",
        "E · Testing 15 May. Signed £80 and £86 both from 1 May, no priority.",
      ],
    ],
    review(i) {
      return result(
        ["£83 / hour", "£69 / hour", "£71 / hour", "No rate"][i],
        i === 3 ? "Refer to contract owner" : "Rate supported",
        [
          "The signed replacement covers installation on 12 May.",
          "A change to installation leaves survey work unchanged.",
          "The work predates the replacement.",
          "Both terms apply. A person must resolve priority.",
        ][i],
        i === 3,
      );
    },
  },
};
