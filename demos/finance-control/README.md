# Can we commit £18,000 when the bank shows £77,900?

I built this example using fictional financial records.

[Try the cash decision in your browser](https://mitchell-finance.github.io/finance-ai-portfolio/demos/finance-control/). Change when customers pay and see how the software purchase affects payroll headroom.

**I’d defer the £18,000 software purchase.** If customers pay in week nine, buying now leaves £28,280 at the end of week four, £1,720 below the founder’s minimum. I’d also correct the November pack before it goes to investors. Three adjustments turn a £3,000 draft operating profit into a £12,100 loss.

| Founder’s question | My answer |
| --- | --- |
| What can I tell investors? | November revenue was £25,000. Monthly recurring revenue ended flat at £12,000, but one customer left. Expansion and a new contract offset the churn. |
| Can I release the supplier run? | The approved obligations are £12,000 and US$5,000. One beneficiary differs. The corrected file is ready for independent bank authorisation. |
| How close do we get to the cash floor? | Even if I defer the purchase, late collection leaves just £680 above the £30,000 floor in week eight. I’d chase both invoices now and check daily cash before payroll. |

[Read the financial review below](#how-i-rebuilt-the-close) · [See how I would run the function and hand it over](handover.md) · [Inspect the source balances and assumptions](november.json)

## How I rebuilt the close

The trial balance balanced before I posted these three corrections. In the source file, debits are positive and credits negative.

| November evidence | Proposed journal | Profit movement |
| --- | --- | ---: |
| INV-041 was billed at £12,000 for 12 equal service months starting 1 November. The draft recognised the entire invoice. | Debit revenue and credit deferred income for the eleven undelivered months. The full £12,000 remains collectible. | −£11,000 |
| The contractor delivered November work. US-019 for US$5,000 was omitted. The case uses £0.80 per US dollar for recognition and settlement. | Debit operating costs and credit trade payables. | −£4,000 |
| The statement closes at £77,900. The ledger shows £78,000 and the bank charged a £100 fee. | Debit bank charges and credit cash. There are no other reconciling items in this case. | −£100 |
| **Draft operating profit £3,000** | **Corrected operating loss £12,100** | **−£15,100** |

**My board figures.** Revenue £25,000 less payroll £24,000 and other operating costs £13,100 gives the £12,100 loss. Cash £77,900, receivables £18,000 and prepaid hosting £6,000 give total assets of £101,900. Payables £16,000 and deferred income £35,000 leave net assets of £50,900. Opening equity of £63,000 less the November loss gives the same £50,900. The £35,000 deferred balance consists of £24,000 on other contracts plus £11,000 on INV-041.

I would give the founder and external accountant the journal references, invoice schedules and bank reconciliation before releasing the corrected pack. The check stops if, for example, the bank or receivables schedule is £1 out.

## Why flat subscription revenue deserves a question

All changes in this example took effect on 1 November. Each closing monthly rate therefore earned one full month of November revenue. The remaining £13,000 of revenue came from one-off services delivered in November.

| Customer | Opening monthly rate | Closing monthly rate | What changed |
| --- | ---: | ---: | --- |
| Aster | £6,000 | £6,500 | £500 expansion |
| Birch | £4,500 | £4,500 | Next renewal decision due in December |
| Cedar | £1,500 | £0 | Churn |
| Elm | £0 | £1,000 | New annual agreement, INV-041 |
| **Total** | **£12,000** | **£12,000** | **£144,000 annualised exit run rate** |

Gross revenue retention is £10,500 ÷ £12,000 = **87.5%**. Including Aster’s expansion, the opening cohort retained £11,000 ÷ £12,000 = **91.7%**. I exclude Elm from both retention calculations. Birch represents 37.5% of closing recurring revenue. If it leaves without replacement, the monthly run rate falls to £7,500. I’d ask the account owner for a renewal decision date and written evidence before counting an extension as contracted. Annualised run rate, recognised revenue and cash collected each answer a different board question.

## What I would authorise this week

The two UK invoices total £12,000. The US contractor requires US$5,000, costing £4,000 at the assumed quote, plus a separately identified £20 transfer fee in week one. Both bank files have the right amounts and currencies. The first routes US-019 to DEV-81. Finance approved DEV-18. The check compares invoice, currency, native amount and beneficiary with independent approval records and looks for missing or repeated instructions.

I’d reject the file, have the preparer regenerate it, check the quote is still valid and send the corrected run to the founder for bank authorisation. I’d reconcile the resulting bank debits and fee afterwards. [Compare the first file](payment-trial.csv) and [the corrected file](payment-corrected.csv).

## Thirteen weeks of cash

The model starts on 1 December with reconciled cash of £77,900. It assumes £4,500 of new collections and £2,400 of cash overheads each week, £24,000 payroll in weeks 4, 8 and 13, and settlement of the corrected supplier run in week one. The opening £18,000 receivables are collected once, separately from new collections. Payroll is modelled as an all-in cash envelope. For this illustrative horizon the schedule assumes no additional tax, financing or capital flows. A live forecast would need dated payroll and tax settlements agreed to the ledgers and advisers.

| Scenario | Week 4 | Week 8 | Week 13 | First week below £30,000 |
| --- | ---: | ---: | ---: | --- |
| Existing invoices settle in week 2 | £64,280 | £48,680 | £35,180 | None |
| They settle in week 9 | £46,280 | £30,680 | £35,180 | None |
| Week 9 collection and £18,000 paid upfront in week 1 | £28,280 | £12,680 | £17,180 | Week 4 |
| Opening invoices unpaid throughout, purchase deferred | £46,280 | £30,680 | £17,180 | Week 13 |

The first two scenarios both finish at £35,180. Their week-eight balances differ by £18,000. I’d check daily cash before payroll, review seat usage and ask for monthly software terms. I’d reconsider the purchase once a fresh forecast shows the agreed payment terms keep cash above the floor, including on payroll day.

## Reproduce the review

You can check how I reached the £18,000 spending decision yourself. For a quick second opinion, use the prompt below. To see every week of the cash forecast and check the supplier payments, use the small download.

<a id="quick-check-with-your-ai-tool"></a>

### Review it yourself with your AI tool

1. Open a new chat in your AI tool. Give it [this worked example](https://github.com/mitchell-finance/finance-ai-portfolio/blob/main/demos/finance-control/README.md) and the [source figures](november.json). If it can’t open links, paste the text from both pages.
2. Copy and send this prompt:

> Using only the supplied records, independently calculate November operating profit and week-four closing cash if customers pay in week nine and the software is bought upfront. Show your workings, flag any discrepancy with the README, and identify one assumption you would verify before advising the founder. If an input is missing, name it.

Compare its workings with mine. The three adjustments give a **£12,100 operating loss**. With the purchase paid upfront and customers paying in week nine, week four closes at **£28,280**, or **£1,720 below** the cash minimum.

### Run the full check on your computer

1. [Download just this example (ZIP)](https://github.com/mitchell-finance/finance-ai-portfolio/releases/download/finance-control-v1/finance-control.zip) and extract it.
2. Open the extracted `finance-control` folder, then open a terminal there. On Windows, click the folder’s address bar, type `powershell` and press Enter.
3. With Python 3.10 or later installed, run the commands below one at a time. The first prints the corrected accounts and 13-week forecast. The second shows which payment file to hold and why. The third runs nine checks and should finish with `OK`.

```sh
python review.py
python payments.py
python -m unittest discover
```

[Read the operating handover](handover.md) · [Back to the finance portfolio](../../README.md)
