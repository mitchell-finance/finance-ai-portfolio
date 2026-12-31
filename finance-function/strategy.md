# What happens if the money arrives late?

I built the boardroom around the same fictional invoices as Monday’s review. A director can see which day the group needs funding, trace the exposure to individual transactions and test what would change the decision. This is an illustrative decision aid. No lender, customer or bank receives an instruction.

## Try it in two minutes

1. Open **Board pack** in a new exercise. The draft shows £80,000 in the bank on 1 July against a £100,000 minimum. A receipt due on 2 July arrives too late to solve that problem.
2. In **Cash scenarios**, choose **Customer delay + early payment**. North's £135,000 slips beyond this forecast and the £120,000 supplier instalment moves forward. The lowest balance is now −£40,000. Restoring the floor requires £140,000, leaving £60,000 to arrange beyond the £80,000 facility. Open **Check every cash movement** to see the timing.
3. Choose **Combine all six**. The scenario also loses an £80,000 deposit, adds £50,000 of tax and 10% payroll, and reduces the facility by £40,000. The bank would fall to −£104,500. The reserve gap is £204,500. The remaining facility covers £40,000, leaving £164,500 to find. The first breach is 30 June. The lowest point first occurs on 1 July.
4. Reset the cash inputs. In **Automation return** remove overtime entirely. The first-year proposal changes from a £2,180 outflow to a £16,580 outflow, even though the team still releases time. Reset the inputs to restore the original pilot.
5. In Monday's review add the £60,000 receipt from West, recover the saved tasks and prepare the report. Return to the boardroom. With the initial cash assumptions, the group now has £140,000 at the lowest point and no forecast reserve breach. The paper distinguishes a reconciled management update from month-end sign-off.

## Reconcile the figures

- **Cash.** Monday’s opening bank is £185,000. The first five business days use the ledger's matched receipts, payroll, approved suppliers, tax and North’s promise. Two further fictional business days add a new order deposit and settle a separate supplier instalment. The blocked £48,000 is excluded throughout. Borrowing capacity is shown separately from the bank balance. A negative bank forecast identifies an unfunded need before drawdown.
- **Income statement.** Sales to 28 June are £1m. Materials, labour and freight cost £730,000 versus £690,000 planned. Overheads are a fixed £95,000 planning illustration. No interest or tax on profit is included. The June revenue population differs from the aged invoice book.
- **Balance sheet.** The opening and current columns show the effect of matched receipts alone. Cash rises by the amount receivables fall. Stock, equipment, outstanding liabilities and capital are illustrative supporting balances. Assets and funding total £2.46m on both sides. Current assets of £1.67m less £595,000 of short-term liabilities leave £1.075m of working capital. The unresolved £18,000 intercompany service charge is separately flagged outside this simplified schedule.
- **Investment.** Time includes the original task and expected rework. Overtime hours removed cannot exceed time released. Annual employment cost divided by 12 months and 140 productive hours gives a value for redeployable time. This amount never enters cash returns. Removable overtime and retired subscriptions less new recurring costs determine monthly cash. The year-one figure deducts setup once. The proposal assumes immediate adoption, constant volumes and complete removal of nominated costs. Test actual avoidable hours, supplier terms and adoption before making an investment.

## Technical review

Python computes results using whole pounds and exact fractions before presentation. The API accepts bounded integer assumptions, checks the exercise revision and the assumption version, and saves changes in a separate SQLite table. Restarting the Monday exercise removes these inputs. The calculator never posts to the ledger. A fresh tab must reload after another tab changes the assumptions or ledger. The browser provides the board pack, charts and print layout. The optional assistant can explain the figures, while the underlying calculation remains available independently.

Run `python -m unittest test_strategy -v` from this folder. The tests cover the original forecast, simultaneous shocks, payment timing, the late receipt, approval status, separate sessions, reset behaviour, stale changes, invalid inputs and cash return boundaries.

With Playwright and the preview running, use `python qa_strategy.py --base http://127.0.0.1:8876` for the interactive checks. Choose the port printed by your own preview server. Add `--channel msedge` for installed Edge or `--engine firefox` or `--engine webkit` for the relevant Playwright engines. This opens the assistant to verify its suggested question, then closes it without making an AI request.
