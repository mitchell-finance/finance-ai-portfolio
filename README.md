# Finance systems and AI portfolio

Stephen Mitchell · Finance Director and software developer

**Mitchell Finance & Technology Ltd · Liverpool · Available for fractional FD work, contract roles and finance systems projects across the UK**

My work spans finance leadership, systems migration and software development. I work with management teams on financial planning and control, build integrations and use AI to automate processes. That work is shaping the finance platform I’m developing. [Request a private demo](mailto:stephen@mitchellfinance.co.uk?subject=Finance%20platform%20demo&body=Hi%20Stephen%2C%0D%0A%0D%0AI%E2%80%99d%20like%20a%20private%20walkthrough%20of%20your%20finance%20platform.%20Could%20you%20suggest%20a%20couple%20of%20times%20that%20would%20work%3F%0D%0A%0D%0AMany%20thanks.).

**Client delivery.** My work includes a utilities billing changeover and finance systems migration. [Read the migration case](demos/migration/README.md).

**Independent telecoms demonstration — [Who can release the first bill after migration?](demos/first-bill/README.md)** I follow one fictional UK account across a billing changeover. A £450 trial bill looks right, but £150 is still queued in the old system. I compare three migration options, trace the second circuit across UK and Group records, and check what happens when a £40 credit arrives twice.

I use sample records and figures throughout the walkthroughs so you can follow the decisions I describe.

**Independent financial control demonstration — [Can we commit £18,000 when the bank shows £77,900?](demos/finance-control/README.md)** I rebuild a subscription business’s close, check a foreign-currency payment and show the founder how a late collection affects the cash available for payroll.

## Try a decision in your browser

- **Cash before payroll.** Move the collection date and decide whether to pay £18,000 upfront. See the first cash shortfall and trace all thirteen weekly balances. [Try the founder’s cash decision](https://mitchell-finance.github.io/finance-ai-portfolio/demos/finance-control/).

- **Migration sign-off.** Every project total agrees, but two postings have moved costs between labour and materials. Decide whether to authorise cutover. [Review the migration](https://mitchell-finance.github.io/finance-ai-portfolio/demos/migration/).
- **Construction billing.** The site installed 110 metres. Follow the certificate, choose whether to post the invoice and trace the receipt to the job. [Follow the billing workflow](https://mitchell-finance.github.io/finance-ai-portfolio/demos/variation-review/).

## Find a worked example

| Finance question | Worked examples |
| --- | --- |
| Can I sign off a systems change? | [Project-cost migration](demos/migration/README.md) · [First bill after migration](demos/first-bill/README.md) |
| Can I trust the records I’m importing? | [Clean the supplier master](demos/data-cleaning/README.md) · [Recover a missed invoice import](demos/import-recovery/README.md) |
| Which qualified leads need follow-up? | [Reconcile 12 handoffs and review the two draft tasks](demos/lead-handoff/README.md) · [See Playwright catch a wrong-owner assignment](demos/lead-handoff/browser/README.md) |
| What did the customer agree to buy? | [Proposal amendments](demos/proposal-review/README.md) · [CRM order evidence](demos/crm-review/README.md) · [Contract rate review](demos/contract-review/README.md) |
| What can I bill and collect? | [Unbilled jobs](demos/billing/README.md) · [Construction valuations](demos/variation-review/README.md) · [Credit-control call list](demos/credit-control/README.md) |
| Can I approve this purchase or payment? | [Aperture receiving and invoice matching](demos/aperture/README.md) · [Payment-run reconciliation](demos/payment-run/README.md) |
| What should I report or forecast? | [Cash available for Friday’s supplier run](demos/cash-reporting/README.md) · [Project cost to complete](demos/cost-to-complete/README.md) · [Month-end profit movement](demos/month-end/README.md) |
| How do I take control of a growing finance function? | [Founder’s decision, management figures and 13-week forecast](demos/finance-control/README.md) · [Operating handover](demos/finance-control/handover.md) |

For school trusts, I keep the interactive trip settlement and science purchase workflows together in the [School Finance Lab](https://mitchell-finance.github.io/school-finance-lab/).

## Review it yourself

Each worked example includes the source records and a question you can check independently. For a quick start, [rebuild the founder’s cash decision](demos/finance-control/README.md#reproduce-the-review) or [check which two leads need follow-up](demos/lead-handoff/README.md#review-it-yourself).

## Where I use AI

I built a Claude workflow to prepare credit-control call lists from Xero and draft Outlook chasers for finance to review. In the public [contract review pilot](demos/contract-review/README.md), you can inspect the actual model response: it selected five supported rates and referred three unresolved files in one eight-case exercise. For commercial teams, the [proposal](demos/proposal-review/README.md) and [CRM](demos/crm-review/README.md) examples show the checks I would apply before a suggested change reaches a customer or a sales forecast.

## Working with a team

For a utilities contractor, I ran an in-person workshop with four office staff and managers using a completed job. A colleague went on to cost jobs independently and I checked their figures.

For a billing changeover, I’d use the same handover test: give a colleague the contract, the activation record, the trial invoice and the old system’s queue. Ask them to explain the customer’s first bill and decide whether to release it. I’d review their reasoning against the evidence. [Try that decision with fictional records](demos/first-bill/README.md).

For a credit-control pilot, I’d agree with finance which invoices can be chased, then test a call list against a recent ledger extract. I’d hand over the call list, draft reminders and a guide to the exceptions. To check the handover, a colleague would run a fresh extract and explain which invoices they’d hold and why. [Discuss a project with me](https://mitchellfinance.co.uk/).

## Run the examples

Local test results on Windows:

- **Python:** On 10 December 2026, 136 tests passed across 17 demos using Python 3.13.14. [Portfolio test runner](run_tests.py).
- **TypeScript and Playwright:** On 8 December 2026, all four Salesforce handoff tests passed in Chromium. [Run the handoff tests and open the report](demos/lead-handoff/browser/README.md#test-it-yourself).

From the repository folder, use Python 3.10 or later. The checks run offline with the standard library.

```sh
python run_tests.py
python demos/credit-control/credit_review.py
python demos/contract-review/evaluate.py
```

For the signed-out desktop and phone-width workflow checks, install Playwright in a Python environment, install its Chromium browser, then run the browser suite. It opens the public demos and compares the cash table with the Python forecast. To test local previews, set FINANCE_DEMO_URL and SCHOOL_DEMO_URL to their server roots.

```sh
python -m pip install playwright
python -m playwright install chromium
python checks/browser_workflows.py
```
