[![Mitchell Finance](../../assets/masthead.svg)](https://mitchell-finance.github.io/finance-ai-portfolio/)

# Which invoices did the customer actually pay?

I built this independent simulation with fictional records. **One £18,450 receipt balances two ways.** Choose the wrong one and the team could chase a paid invoice while clearing a disputed one.

[Try the receipt in your browser](https://mitchell-finance.github.io/finance-ai-portfolio/demos/receipt-review/) · [All finance examples](https://github.com/mitchell-finance/finance-ai-portfolio#find-a-worked-example)

<details>
<summary>Explain this in plain English</summary>

```text
Explain this fictional cash allocation to a business owner in under 120 words. Use only these facts. Why can the bank agree while the customer account is wrong? Which invoices stay open and what should Finance check?

Receipt BR-8041 for £18,450 from C-204 is already in the bank. Open invoices are INV-1042 £12,000, INV-1051 £6,450, INV-1057 £6,800 and INV-1080 £2,350. CN-218 is a £350 credit. The signed remittance RA-64 says to pay 1042 and 1057 less 218, leaving 1051 disputed. Finance must check that the credit is still open. An email classifier suggests actions but cannot approve.
```

</details>

<details>
<summary>Check the evidence independently</summary>

```text
Reconcile this fictional account without running code. Show both exact matches, open items before and after, and the effect of a replay. Explain the decision for each scenario. Challenge one control and give a concrete counterexample.

Bank BR-8041, C-204, GBP 18,450, already recorded once. Open invoices 1042 12,000, 1051 6,450, 1057 6,800 and 1080 2,350. Credit 218 is minus 350. Apply whole documents only. Signed advice RA-64 for that receipt specifies 1042 and 1057 less 218. Keep 1051 disputed. A human must approve. Standard email confirms the advice. Separately consider a fresh ledger where credit 218 was consumed elsewhere and all invoices are unchanged. Finally, start from the original ledger and replace the first email sentence with “We never settled INV-1042 and INV-1057.” A classifier suggests apply in both cases. Explain whether the customer’s wording supports this and why nine correct labels out of ten fictional tests cannot establish production accuracy.
```

</details>

[![Two paths from the same bank receipt to different invoices](receipt.png)](https://mitchell-finance.github.io/finance-ai-portfolio/demos/receipt-review/)

## Try it in two minutes

1. Read the email and compare the suggested actions with the signed payment advice. Try **A** first. It adds up but includes a disputed invoice.
2. Approve **B**, then replay the bank feed. You should still see one posting and £8,800 outstanding.
3. Restart and choose **AI misreads the email**. One word changes the decision. Open **Test the AI** to try your own fictional sentence.

| Scenario | What I would do | Unallocated cash | Net receivable |
| --- | --- | ---: | ---: |
| Standard | Apply £12,000 + £6,800 − £350 once | £0 | £8,800 |
| Credit already used | Hold and request revised instructions. The two invoices now need £18,800. | £18,450 | £9,150 |
| Customer denies payment | Hold and establish why the email contradicts the advice | £18,450 | £8,800 |

The standard account starts with £27,250 of open documents less £18,450 of unapplied cash. Allocation clears the matching documents and the unapplied cash together. It leaves £6,450 disputed and £2,350 open. In the second scenario the refreshed ledger excludes the credit consumed in a separate settlement. The four invoices are unchanged.

## Where the AI failed

I trained a small naïve Bayes classifier in the browser using 36 fictional sentences. It uses words and adjacent word pairs. A separate rule extracts document references. The classifier got **9 of 10** separate test sentences right. It treated “We never settled INV-9010” as confirmation. I kept that failure visible.

I use the same wording in a second test against the worked account. Under **Test the AI**, change only the first sentence. The model can suggest Apply even after a bank reversal. My control accepts only a narrow set of explicit settlement and credit instructions for further checks. Unfamiliar wording goes on hold, even when the customer may have paid. It cannot establish whether a statement is true.

I challenged the same receipt with 13 unsafe messages and three clear confirmations. Before the change, 11 unsafe messages reached the approval step. The revised check held all 13 and let all three confirmations reach Finance. These are targeted regression cases, separate from the ten classifier tests. They do not estimate performance on real correspondence.

In a live process I’d also need authenticated advice, user permissions, a database transaction with a unique receipt key and a much larger independent evaluation.

## Reproduce the checks

From this folder, run the following with Python 3.11+ and Node.js 22+. The first two suites use only their standard libraries.

```sh
python -m unittest -v
node --test engine.test.mjs
python -m http.server 8000 --bind 127.0.0.1 --directory ../..
```

Open [the local example](http://127.0.0.1:8000/demos/receipt-review/). Complete a route and use **Decision history → Download evidence**. Save the file in this folder. In another terminal run the matching command.

```sh
python verify.py standard BR-8041-standard.json
python verify.py stale BR-8041-stale.json
python verify.py negation BR-8041-negation.json
```

The independent Python check compares the final records, allocation and balance with the original fixture. It cannot authenticate the reviewer or prove the history was untouched. The browser keeps state in memory until refresh or restart. No email, bank instruction or live posting is sent.

To run all three browser routes at two screen widths with the local server running, use a Python environment with Playwright and Chromium.

```sh
python -m pip install playwright
python -m playwright install chromium
python browser_check.py
```

[Sample records](case.json) · [Matching and model](engine.mjs) · [Browser tests](browser_check.py) · [Independent check](verify.py) · [Next, who should credit control call?](../credit-control/README.md)
