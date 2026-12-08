# We finish Monday £4,500 in credit. Can we fund Friday’s supplier run?

I’ve used sample remittance and payment dates. Thursday opens at £12,000, including an advance already received from the factor. On a £10,000 settlement the factor retains £8,500, leaving £1,500 coming into the bank. Friday’s £14,000 supplier run takes available cash to **minus £500**. A £5,000 receipt on Monday restores the balance to £4,500.

I’d ask finance to confirm Friday funding or agree a revised payment schedule. Counting the full £10,000 settlement would double-count the advance. Looking only at the period-end balance would hide the shortfall.

**Client work I delivered.** I prepared monthly cash-flow reporting from Xero including invoice-finance availability. I built this daily example to show how the timing of individual movements can change a payment decision.

Run `python cash.py` and `python -m unittest -v`. Amounts are whole GBP. The scenario assumes the stated settlement dates and no overdraft. For several movements on one date I stress-test payments clearing first. Confirmed receipt timing can change that decision.

## What if the factor pays on Tuesday?

If the £1,500 remittance slips from Thursday to the following Tuesday, I still expect the same cash in total. The question is how much I can release on Friday. Run `python cash.py --delay-remittance` from this folder to replay the delay.

| Closing cash | Original dates | Delayed remittance |
| --- | ---: | ---: |
| Friday, after the supplier run | −£500 | −£2,000 |
| Monday, after the customer receipt | £4,500 | £3,000 |
| Tuesday, after all receipts have cleared | £4,500 | £4,500 |

With £12,000 available on Friday and no overdraft, I’d need £2,000 of confirmed funding to release the full £14,000 run. Otherwise I’d agree which payments to defer with the suppliers concerned. Moving the date of the remittance adds £1,500 to Friday’s funding gap.

## Can I release £1,500 if today’s receipt is still pending?

I start with £1,000 and expect another £1,000 today. Run `python cash.py --same-day unconfirmed`. Paying first would require £500 of extra funding. Once finance confirms the receipt has cleared, run `python cash.py --same-day cleared`. The funding requirement falls to zero. Both scenarios close at £500. A reference number supplies no evidence of settlement time.

[Back to my portfolio](../../README.md)

## Review it yourself

Give your AI tool this page and the [case evidence](cash.py). Include any comparison files linked above.

> Rebuild the daily cash position from the sample inputs. Identify the tightest day and the receipt assumption most likely to change the payment decision. If evidence is missing, say what you would request.
