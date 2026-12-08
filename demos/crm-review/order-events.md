# A PO arrives twice. How much of the deal is actually covered?

I built this example with sample verified order events for a £48,000 opportunity. The feed first delivers a £16,000 revision, then the superseded £12,000 original, then a duplicate of the revision. A £32,000 order also arrives for another opportunity.

**I’d report £16,000 covered and keep £32,000 open.** Counting every notification inflates the forecast. Taking the last arrival as current can also roll a deal back. I match the opportunity and order, keep the highest verified revision and flag contradictory versions for investigation.

Run `python order_events.py` and `python -m unittest -v test_order_events`. [Inspect the event stream](order_events.py). Revisions contain the full replacement order value. A zero-value newer revision represents cancellation. Order cover here means verified commitments in one currency; revenue recognition is a separate decision.

AI can suggest the opportunity from the meeting notes. The calculation requires a confirmed opportunity match and verified source events. Sales reviews the remaining forecast before updating the CRM.

## The buyer cancels one of two orders. What stays booked?

In my fictional £48,000 deal, PO8 covers £16,000 and PO10 covers £9,000. The buyer cancels PO8. Its earlier confirmation then arrives again. I expect the cancellation to reopen £16,000 and the separate £9,000 order to stay booked.

Run `python order_events.py --cancel-one-order` from this folder. The replay gives:

| Stage | Confirmed orders | Still open |
| --- | ---: | ---: |
| Both orders confirmed | £25,000 | £23,000 |
| PO8 cancelled and its old confirmation replayed | £9,000 | £39,000 |

[Back to CRM review](README.md)

## Review it yourself

Give your AI tool this page and the [case evidence](order_events.py). Include any comparison files linked above.

> Trace the sample order events by reference and revision. Explain how a partial order and a repeated event affect the supported CRM update. If evidence is missing, say what you would request.
