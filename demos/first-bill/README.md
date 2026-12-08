# Checking the first bill after a systems change

**June bill: £450 before VAT. My sign-off decision: hold release.** The new billing system has calculated the right trial bill for Fenwick Harbour Print Ltd. The old billing system still has £150 queued for the same second circuit in June. That £150 has yet to be invoiced. If both systems release their charges, the customer could be billed £600.

| Service | What the contract allows in June | Expected before VAT |
| --- | --- | ---: |
| Main circuit | Already active on 1 June. One full month. | £300 |
| Second circuit | Ordered 10 June. Systems switched 15 June. Activated 16 June. Charging starts on activation, so 16–30 June gives 15 days at £300 ÷ 30 days. | £150 |
| **June bill** | | **£450** |

I would ask Billing Operations to remove the second circuit’s June charge from the old system and supply a fresh queue extract. Finance can release the trial bill once the rerun shows £300 and £150 on the correct services and nothing outstanding in the queue.

## Evidence for sign-off

This is an independent portfolio demonstration. The UK business customer, telecoms-style services, contract terms and billing extracts are fictional. Both systems use the same account and service references in this example.

I calculate each expected charge from the [contract and activation dates](contract.csv). I then match the [trial bill](trial.csv) and the [old system’s pending queue](queue-before.csv) by account, service and billing month. The difference is the amount that could be released from both systems, less the expected charge. A positive figure is a potential overcharge.

| Check for FH01, June 2026 | Service | Expected | Trial | Queued | Difference | Decision |
| --- | --- | ---: | ---: | ---: | ---: | --- |
| First check | Main circuit | £300 | £300 | £0 | £0 | Pass |
| First check | Second circuit | £150 | £150 | £150 | +£150 | Hold |
| After clearance | Main circuit | £300 | £300 | £0 | £0 | Pass |
| After clearance | Second circuit | £150 | £150 | £0 | £0 | Pass |
| Wrong service | Main circuit | £300 | £450 | £0 | +£150 | Hold |
| Wrong service | Second circuit | £150 | £0 | £0 | −£150 | Hold |

The first trial passes even a service-by-service check if I look only at the new system. The [fresh queue extract](queue-after.csv) shows when the hold can be lifted. In the [wrong-service trial](trial-wrong-service.csv), the account total still comes to £450 and the queue is clear. I would ask Billing Operations to move the £150 charge onto the second circuit, regenerate the trial and return it to Finance for another check.

## Reproduce the three decisions

From the repository folder, run this command with Python 3.10 or later. It prints each reconciliation in GBP and the Finance decision for each case.

```sh
python demos/first-bill/check.py
```
