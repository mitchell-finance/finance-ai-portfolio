# Would you approve this supplier bill?

PB-915 asks for £12,400 and gives a different bank account. A corrected bill removes £400 of excess VAT, but I still want confirmation from a contact already on file. In this exercise you can try to approve your own proposal and see why Finance blocks it.

[Open the local group workspace](http://127.0.0.1:8876/enterprise.html) after starting the preview with `python server.py`. The six companies, account suffixes and financial records are fictional. No money, documents or messages leave the local supplier workflow.

## Try the controls

1. Search for invoice **1068**. North and Midlands use the same customer and invoice reference. North received £210,000. Midlands still has £120,000 open.
2. Start the supplier case. As the assistant, prepare the proposal. Open **Approvals**, test self-approval and check the blocked event in Activity.
3. Switch to financial controller. Compare the original bill, purchase order and delivery. Fifty units at £200 each give £10,000 net. The agreed 20% in this fictional order gives £2,000 VAT.
4. Obtain the replacement invoice. Inspect the outstanding callback check before verifying through the saved contact. The simulated call confirms account ending 3117 and rejects 7084.
5. Check the proposal and switch to the finance director to approve £12,000 internally. No payment is executed.
6. In Month-end, return to the controller role. Inspect each of the eight exceptions and accept its balanced journal in the rehearsal. A director can sign only after every adjustment agrees with its expected reference, amount and accounts.
7. Switch to auditor and reperform the checks. Download the snapshot in Activity. It contains the current ledger page and filters alongside the evidence and decision history.

## Reconcile the population

| Scope | Invoices | Issued | Received | Open |
|---|---:|---:|---:|---:|
| Group history | 25,188 | £74,360,276 | £70,571,908 | £3,788,368 |
| Monday before West pays | 12 | £1,200,000 | £235,000 | £965,000 |
| Group before West pays | 25,200 | £75,560,276 | £70,806,908 | £4,753,368 |
| Group after West pays | 25,200 | £75,560,276 | £70,866,908 | £4,693,368 |

Add the late £60,000 receipt at the Monday desk, then reload the group workspace in the same browser. The source history stays fixed. The twelve current invoices are rebuilt from the session’s receipts on each group request. The group includes the Monday subset once. The amount issued across historical records is a population total and does not represent annual turnover.

The supplier proposal and month-end rehearsal run separately from the receivables population. PB-915 is a different bill from the Monday desk’s PB-914. The rehearsal includes the supporting service certificate for IC-32 so you can test the next decision without altering Monday’s original open item. The group rehearsal reset leaves the Monday desk intact.

## What runs locally

- `enterprise.py` generates repeatable fictional records and normalises three local feed shapes, a CSV, individual JSON objects and a JSON collection. The vendor names illustrate possible system boundaries. These examples do not claim vendor schema compatibility, authentication or live connections.
- SQLite holds the shared fictional history and separate visitor decisions. The displayed timing measures the grouped totals query on this machine. It excludes generation, browser rendering, networking and verification. An administrator can compare all 25,188 historical rows with a freshly generated source.
- The invoice reader extracts labelled text. It neither performs optical character recognition nor processes arbitrary uploads. Callback confirmation uses a supplied fictional record.
- The server checks role, stage and revision. A single visitor can switch roles. This demonstrates a permission policy without authenticating separate people. Activity times follow a fictional clock. Group sessions expire after a day of inactivity on the next group request.
- Close journals model a finite set of corrections. The signed rehearsal never posts to a live ledger. A production rollout would require independent user identities, controlled staging, source validation, agreed accounting policies, audit retention and workload testing against authorised data.

## Reproduce the checks

Run `python -m unittest test_enterprise -v` from the project folder. The nine tests cover the full population, current receipts, compound references, document mismatches, authority limits, stale revisions, balancing, sign-off and independent rechecking. A source test changes a customer without changing the amount. A journal test changes an account while leaving debits equal to credits. Both changes must fail the relevant control.
