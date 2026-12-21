# Would you post this invoice?

I built a fictional inbox to show why a plausible email alone cannot authorise a posting. [Open the invoice desk](https://mitchell-finance.github.io/finance-ai-portfolio/demos/invoice-desk/). Use **Review with AI** at the top to copy an explanation or an independent check.

Read the attachment and check it against PO-804. A changed bank label needs independent verification, two undelivered units need a query and INV-70 is already registered. Choose **Lost response** for the matched invoice. Approve £450, lose the response and retry. One payable remains.

I use a six-message Naive Bayes training set for routing, a reader limited to the four supplied PDF layouts and separate matching rules. Each case starts afresh. The inbox and ledger run locally in memory. A live system would need authenticated approvals, persistent uniqueness, cumulative receipt checks, secure document processing and a verified supplier register. No VAT, live email or payments are involved.

From the repository root run `node --test demos/invoice-desk/model.test.mjs` and `python run_tests.py`. [Inspect the checks](model.mjs) · [See the fictional PDF generator](create_pdf.py).
