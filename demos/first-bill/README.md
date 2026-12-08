# Checking the first bill after a systems change

I built this example using a fictional customer, contract and billing records.

**June bill: £450 before VAT. My sign-off decision: hold release.** The new billing system has calculated the right trial bill for Fenwick Harbour Print Ltd. The old billing system still has £150 queued for the same second circuit in June. That £150 has yet to be invoiced. If both systems release their charges, the customer could be billed £600.

| Service | What the contract allows in June | Expected before VAT |
| --- | --- | ---: |
| Main circuit | Already active on 1 June. One full month. | £300 |
| Second circuit | Ordered 10 June. Systems switched 15 June. Activated 16 June. Charging starts on activation, so 16–30 June gives 15 days at £300 ÷ 30 days. | £150 |
| **June bill** | | **£450** |

I would ask Billing Operations to remove the second circuit’s June charge from the old system and supply a fresh queue extract. Finance can release the trial bill once the rerun shows £300 and £150 on the correct services and nothing outstanding in the queue.

[Read my migration options paper](migration-options.md) for the UK and Group ownership decisions, the reason I would move one billing account at a time, and the evidence I would ask for before releasing its first bill.

## Evidence for sign-off

The first reconciliation uses common service names. The second check starts with Group subscription IDs and requires a UK service mapping.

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

**Can £0 still mean hold?** In the [offsetting queue](queue-offsetting.csv), a £150 charge and a £150 credit are both pending against the second circuit. They sum to £0 and the June trial still agrees to £450. I hold because two instructions can still reach the customer. Billing Operations clears both and supplies a fresh extract. The rerun shows zero pending items and Finance can release.

## Reproduce the billing checks

From the repository folder, run this command with Python 3.10 or later. It prints each reconciliation in GBP and the Finance decision for each case.

```sh
python demos/first-bill/check.py
```

## Why would I hold a bill for one penny?

In a separate June trial for FH01, the UK queue is clear and the £450 recurring charges have passed. The second circuit also has [three one-unit usage events](usage-events.csv). The fictional tariff charges £0.005 per unit. I add the unrounded charges for each service in the billing month, then round half-up to the nearest penny.

| June run | Rating calculation | Usage | Total before VAT | Decision |
| --- | --- | ---: | ---: | --- |
| Original trial | Round each £0.005 event to £0.01, then add | £0.03 | £450.03 | Hold |
| Corrected trial | Add to £0.015, then round once | £0.02 | £450.02 | Release |

I would ask Group Billing Operations to correct the rounding rule and rerate the service. Finance can then compare the [two trial extracts](usage-trials.csv) with the amount due from the events. Run `python demos/first-bill/usage.py` from the repository folder to see the penny difference and the rerun.

## Can I trace the second circuit across the boundary?

| UK order | UK activation | UK service | Group subscription | June invoice line |
| --- | --- | --- | --- | --- |
| ORD-29 | ACT-35 | Second circuit | SUB-884 | JUN-02 · £150 |

The [Group trial](group-lines.csv) still totals £450 when I remove the second circuit from the [service map](service-map.csv). Finance holds FH01 because it cannot tie JUN-02 to a UK service. When Operations restores the mapping, the rerun compares both lines against the contract, checks the cleared UK queue and releases the bill.

## What if Group receives the same £40 credit twice?

After invoice INV-JUN is issued, UK Finance approves a £40 credit against JUN-02. Group posts it, but the acknowledgement is lost. UK Operations sends the instruction again using the original approval reference, UK-CR-40. Group finds the existing posting. The invoice remains £450, one £40 credit is on record and net customer billing is **£410 before VAT**. A retry with a changed amount goes to exception review. UK and Group Finance still need to agree the internal settlement against their own terms.

Run both boundary checks from the repository folder:

```sh
python demos/first-bill/boundary.py
```

[Back to the finance portfolio](../../README.md)
