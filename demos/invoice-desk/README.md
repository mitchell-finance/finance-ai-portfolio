# Would you post this invoice?

I built a fictional inbox to show why a plausible email alone cannot authorise a posting. [Open the invoice desk](https://mitchell-finance.github.io/finance-ai-portfolio/demos/invoice-desk/). Use **Review with AI** at the top to copy an explanation or an independent check.

Read the attachment and check it against PO-804. A changed bank label needs independent verification, two undelivered units need a query and INV-70 is already registered. Choose **Lost response** for the matched invoice. Approve £450, lose the response and retry. One payable remains.

**Try a second claim.** Select **Check INV-171**. The new reference passes the reference check but the first invoice used all ten accepted units. Then select **Try two more accepted units**. Even with all 12 brackets delivered, only £90 is eligible for a fresh approval. This what-if calculation leaves the original £450 ledger intact.

I use a six-message Naive Bayes training set for routing, a reader limited to the four supplied PDF layouts and separate matching rules. Each case starts afresh. The inbox and ledger run locally in memory. A live system would need authenticated approvals, a persistent transaction to reserve units across simultaneous users, secure document processing and a verified supplier register. No VAT, live email or payments are involved.

From the repository root run `node --test demos/invoice-desk/model.test.mjs` and `python run_tests.py`. [Inspect the checks](model.mjs) · [See the fictional PDF generator](create_pdf.py).

## Two people approve the same delivery

In my [SQLite test](test_reservation.py), two workers review the same ten accepted brackets on PO-804. One submits INV-71, the other INV-171. Either can arrive first. The [transaction](reservation.py) checks the remaining units under a write lock. Only one £450 posting commits. A retry of the winner returns the existing entry.

When the final two brackets arrive, the earlier decision expires. A fresh review permits £90 on INV-172. A change to bank B still requires independent verification. This separate local exercise uses one fictional supplier and one order line. Reviews are simulated. The temporary database is removed when the exercise ends.

```sh
cd demos/invoice-desk
python reservation.py
python -m unittest -v test_reservation
```

## Scanned totals

Open **Try reading a scanned total**. I generate four fictional raster documents in two layouts. The reader sees only three digit boxes, compares each against templates and abstains when similarity or separation is low. The screen shows a one-font baseline, a two-font result and the raw overlap scores. The known print and order values are used to check the human response. They are excluded from recognition. This small fixed-layout experiment cannot handle arbitrary scanned bills or general handwriting.

## Optional language model design

For a separate sandbox, I would pass only fictional extracted text and record references through a server-side adapter. Request a proposed supplier, invoice ID, amount in pence, currency, evidence spans and missing fields in a strict JSON schema. Keep credentials on the server. Treat supplier text as data and give the model no tools or posting permissions. Reject unsupported values and route conflicts, missing fields and timeouts to Finance. Compare against a held-out labelled set by supplier before any use. The public demo makes no model service calls.
