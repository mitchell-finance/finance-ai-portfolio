# Would you release this payment run?

I built this example with a sample payment run to show how I’d spot two errors that cancel each other out.

**18 approved payments. 18 bank-file lines. £42,600 on both sides. Hold the file.**

| Supplier and invoice | Approved | Bank file | Decision |
| --- | ---: | ---: | --- |
| SUP-01 / INV-101 | £2,400 once | £2,400 twice | Remove the extra instruction when regenerating the file. |
| SUP-02 / INV-102 | £2,400 once | Missing | Restore the omitted instruction. |

Both errors are for the same amount. Counting rows or adding up the pounds gives finance false reassurance. I compare each supplier, invoice and amount, including the number of times that combination appears. The order of the file can change.

**Client work I delivered.** During a finance migration I checked a bank export against the approved payment count and value.

**What you can run here.** In this directory, run `python check.py` to compare the [approved run](approved.csv) and [bank export](bank-export.csv). The program prints both differences and exits with status 1 for a hold. To try the correction yourself, copy the export, replace the second SUP-01 / INV-101 with SUP-02 / INV-102, retain the amount, and run `python check.py --export corrected.csv`. A match exits with status 0. Invalid input exits with status 2. Run `python -m unittest -v` for the checks. [See both runs](expected-output.txt).

The check assumes one GBP payment per approved supplier invoice and an export that retains both references. A match confirms the listed references and amounts. Finance still checks beneficiary details and authorises the actual payment.

**What if both files lost the invoice reference?** In my fictional £2,400 case, the export and approval can agree because the same upstream field contains only spaces. To reproduce it, save these two lines as `missing-ref.csv` and run `python check.py --approved missing-ref.csv --export missing-ref.csv` from this directory.

```csv
supplier,invoice,pence
SUP-01,   ,240000
```

I expect a hold before the comparison starts. The checker prints `HOLD | Invalid payment at line 2` and exits with status 2. I would recover the invoice reference from the approved schedule before regenerating the export.

**What if the bank file matches an approval that lists the same invoice twice?** In this fictional run, I have two instructions for SUP-03 against INV-103. One is £1,400 and the other is £1,000. Even an exact copy of the approval in the bank file should trigger a hold. I would check the underlying invoice and approval history before releasing either amount.

Save the following as `repeat-invoice.csv` and run `python check.py --approved repeat-invoice.csv --export repeat-invoice.csv` in this directory.

```csv
supplier,invoice,pence
SUP-03,INV-103,140000
SUP-03,INV-103,100000
```

I ran this case and got `HOLD | Duplicate supplier/invoice in approved run; review the authority file` (exit status 2). The two amounts differ, but the supplier and invoice reference identify the same obligation. For a genuine staged settlement I would reconcile each instalment against the invoice balance. [See the split-payment example](allocations.md).

**Try the more complex case.** Three transfers settle three invoices, but one invoice is split and another transfer combines invoices. Every invoice and bank transfer adds up, yet two remittance lines identify the wrong supplier. [Trace the £5,000 allocation schedule](allocations.md).

**Possible extensions.** Compare beneficiary identifiers against a separately approved supplier master before release.

[Back to the portfolio](../../README.md)

## Review it yourself

Give your AI tool this page and the [case evidence](approved.csv). Include any comparison files linked above.

> Compare the approved instructions with the linked bank export by supplier, invoice and amount. List the missing and duplicate instructions even if the totals agree. If evidence is missing, say what you would request.
