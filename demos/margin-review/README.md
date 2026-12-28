[![Mitchell Finance](../../assets/masthead.svg)](https://mitchell-finance.github.io/finance-ai-portfolio/)

# Sales rose. Why did margin fall?

I built this independent financial controller exercise using fictional records. Sales grew by 10%, but gross profit fell by £40,000. A £12,000 accrual may be duplicating a supplier invoice. Even if Finance releases it, margin only recovers from 20% to 22.18%.

**[Investigate the margin](https://mitchell-finance.github.io/finance-ai-portfolio/demos/margin-review/)** · [Read a sample board paper](board-paper.pdf) · [All examples](../../README.md)

<details>
<summary>Explain this in plain English</summary>

```text
Explain this fictional board decision in under 120 words. Separate reported results, a possible correction and the remaining operating problem. Explain the next check in everyday English.

October sales £500,000 and gross profit £150,000. November sales £550,000 and gross profit £110,000. Volume added £15,000. Mix cost £5,000, higher supplier rates £19,500, overtime £18,500 and an open accrual £12,000. The matching invoice is already in unit costs. The invoice and accrual must refer to the same work and Finance must approve any release. An email blames express orders for overtime. Approved timesheets do not identify the jobs.
```

</details>

<details>
<summary>Check the evidence independently</summary>

```text
Rebuild this fictional gross profit bridge in GBP from the underlying records. Use old mix at new volume, then new mix at old rates. Reconcile both months. Separate actuals, the release proposal and a cost recovery illustration. State what cannot be proved.

SL-10 October 8,000 standard units and 2,000 express. SL-11 November 7,800 standard and 3,200 express. All sell at £50. PC-11 standard cost rises from £34 to £36.50 and express stays £39. OT-11 incremental premiums rise from zero to 740 hours at £25. AC-77 is an additional £12,000 November accrual. AP-381 for £12,000 is already in November standard costs. Same job, supplier, month and currency. Compare a matched work order with a different or missing reference. Gross profit control totals GL-11 are £150,000 and £110,000. OP-12 blames express work for overtime without a job link. After any justified correction, model a £1.25 saving per standard unit and 370 fewer premium hours. What uniform price increase per unit, rounded up to a penny, restores at least 30% margin at unchanged volume and mix? Allow for increased revenue.
```

</details>

[![Gross profit bridge and accrual review](review.png)](https://mitchell-finance.github.io/finance-ai-portfolio/demos/margin-review/)

## Try it in two minutes

1. Select a column to inspect its source. Compare the invoice with the accrual, the estimate made before the invoice arrived.
2. With matching work orders, propose the release. Change the evidence to **Different work order** and the release option disappears. The reported ledger stays unchanged throughout.
3. Open **Test a return to 30% margin**. Try saving £1.25 per standard unit and removing 370 overtime hours. Generate the board paper and use **Print or save PDF**. The paper updates when regenerated. Changing any assumption withdraws the previous draft.

## What I would take to the board

| Movement | Effect on gross profit |
| --- | ---: |
| October | £150,000 |
| Extra 1,000 units at October mix | +£15,000 |
| 1,000 more express units than the old mix implies, at £5 less profit each | −£5,000 |
| 7,800 standard units at £2.50 additional cost | −£19,500 |
| 740 premium hours at £25 | −£18,500 |
| November accrual | −£12,000 |
| **November as reported** | **£110,000** |

The permitted release would bring profit to £122,000. At the old margin, November would have earned £165,000. That leaves £43,000 to investigate. The sample savings recover £19,000. A further £3.12 per unit across 11,000 units would reach 30% if demand and costs held steady. Dividing £24,000 by 11,000 understates the required increase because a higher price also increases sales.

## Can an £18,500 cost escape detection?

Open **Can an £18,500 cost escape detection?** and change the first comparison month from zero to 640 premium hours. This is a sensitivity test on fictional history. No November posting changes.

| Overtime check | Original history | With one busy month |
| --- | ---: | ---: |
| November hours | 740 | 740 |
| Mean distance to three nearest months | 593.33 h | 420 h |
| Alert threshold | 60 h | 493.33 h |
| Model alert | Yes | No |
| Cost confirmed by OT-11 | £18,500 | £18,500 |

One previous peak makes November less unusual to this model. The £40,000 reported movement still reconciles. I would keep the enquiry open until Operations can match the shifts to orders. Generate a new paper to see which comparison the board is reading. Changing the comparison clears any earlier draft.

## What the AI does

A small nearest-neighbour model flags unusual changes in express share, standard cost and premium hours. Each column in the [12 fictional months](records.json) is scored separately, in percentage points, pence or hours. For each measure I compare the average distance to its three closest months with the highest leave-one-out distance in the sample. The model has little history and no seasonal adjustment. It cannot establish a cause.

Accounting rules reconcile the ledger and compare supplier, job, work order, period, currency, value and posting status. The report uses controlled wording populated from the figures, model flags and finance decision. No language model writes the figures, no credentials are needed and no journals are posted. A live implementation would need ledger access controls, evidence of approval and an independent check for later reversals.

## Reproduce the review

Run these from the repository root with Python 3.10+ and Node.js 20+.

```sh
python -m unittest discover -s demos/margin-review
node --test demos/margin-review/model.test.mjs
python -m http.server 8000 --bind 127.0.0.1
```

Open [the local review](http://127.0.0.1:8000/demos/margin-review/). With Playwright and Chromium installed, run this in a second terminal.

```sh
python demos/margin-review/browser_check.py
```

[Calculations and scoring](model.mjs) · [Report generation](review.mjs) · [Browser tests](browser_check.py) · [Related month-end exercise](../month-end/README.md)
