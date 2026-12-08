# Marketing qualified 12 leads. Which ones need chasing?

I built this example using fictional marketing and CRM records. **At 15:00 UTC, two handoffs need action.** L11 has no assignment to its expected queue. L12 was assigned, but its only subsequent activity is an automated email. I would give the first to Marketing Operations and the second to the sales development team. Neither has evidence of a sales-accepted opportunity.

| What happened by the cut-off? | Records | My decision |
| --- | ---: | --- |
| Correct queue and human outreach within the agreed time | 8 | Leave with Sales. Outreach alone does not establish an opportunity. |
| Repeat qualification for the same person and account | 1 | Link L09 to L01. Suppress a second task. |
| Existing account with a confirmed owner assignment | 1 | Leave L10 with the account owner for account-based marketing follow-up. |
| No assignment to the expected queue | 1 | Investigate L11. Assignment was due at 10:00. |
| Assigned but no qualifying human outreach | 1 | Check L12 with the SDR lead. Outreach was due at 13:00. |

**What I would report.** Four of twelve records fall outside the ordinary on-time route. Two are explained by duplicate and existing-account rules. Of the ten unique new-business leads, two have an open handoff breach (20%). This measures missed handoffs at the cut-off. Estimating lost revenue would also require opportunity values and evidence of conversion.

**After sales approves the draft, who gets the task?** [See the Playwright handoff test and the wrong-owner failure it caught](browser/README.md).

## From qualification to acceptance

```mermaid
flowchart TD
    M[Marketing qualifies a lead] --> D{Repeat qualification?}
    D -->|Yes| X[Link to original record]
    D -->|No| A{Existing account?}
    A -->|Yes| B[Confirm account owner handoff]
    A -->|No| S[Assign SDR queue and record human outreach]
    B --> Q[SQL checks the dated evidence]
    S --> Q
    Q -->|Overdue| H[Screen draft task against current evidence]
    H --> R[Human reviews before saving]
```

| Who owns the step? | Trigger and action | Evidence to move on |
| --- | --- | --- |
| Marketing Operations | Record qualification and check the person/account pair against the cohort. | Keep the earliest qualification and preserve the duplicate’s ID for audit. |
| Routing automation | Look up the account owner. Route named accounts to that owner and new business to the regional SDR queue. | A CRM assignment event for the expected destination. A proposed routing decision alone leaves the lead open. |
| Sales development or account owner | Review the handover and contact history. The SDR records human outreach, while the account owner coordinates the existing-account route. | Timestamped CRM activity. Check other activity sources if the extract is incomplete. |
| Sales | Decide whether to accept a qualified opportunity after discovery. | A person confirms the buyer evidence and records the outcome. The sample stops at handoff. [Follow the CRM evidence review](../crm-review/README.md). |

For this one-day cohort I allow one elapsed hour from qualification for assignment and four from qualification for new-business outreach. Exactly on the deadline is still within time. The fictional territory uses one regional queue, SDR-East, and its human outreach is credited to that team. Existing-account assignment completes the marketing handoff; the owner’s subsequent contact has a separate workflow.

## How I checked the leakage

The [SQL](handoff.sql) joins the [qualification export](qualification.csv), [account ownership](accounts.csv) and [activity history](activity.csv). I use stable IDs and UTC timestamps. For this snapshot, ownership is fixed, there are no reassignments, and the extracts are assumed complete through 15:00 on 18 November 2026. The query selects the first eligible assignment and the first matching outreach after it. Later activity cannot change what the team knew at 15:00.

The exports model a Marketo-to-Salesforce handoff locally. In a live implementation I would first agree identity matching, field mappings, activity coverage, ownership changes and business-hour calendars with both platform owners. I’d run the new rules alongside the existing queue for a cohort and compare exceptions before enabling task creation.

## AI handover for human review

The [two saved AI drafts](handover-drafts.csv) are internal task suggestions. The offline check compares their lead IDs, reasons and reviewers with the SQL result and withholds stale, misrouted or repeated drafts. A person checks the wording and decides whether to create a task. The demo runs without API keys or CRM access.

| Recipient | Draft task | Human check before saving |
| --- | --- | --- |
| Marketing Operations | **L11:** Qualified at 09:00. Assignment to SDR-East was due at 10:00. No matching event appears by 15:00. Check the routing or sync history and assign once if still open. | Look for an existing task and a newer assignment in the live CRM. |
| SDR lead | **L12:** Assigned to SDR-East at 09:10. The 09:12 automated email is the only later activity in the extract. Check for a logged call or personal email before requesting follow-up. | Verify the activity source and current owner. Missing evidence alone cannot establish that nobody contacted the buyer. |

I would reject a draft saying “Sales lost two opportunities”. There is no opportunity value, rejection or buyer response in these records. If a lead has since been contacted, I would close the outstanding task and retain the historical breach for reporting.

## Review it yourself

Give your AI tool this page and the three linked exports. If it cannot open the links, paste the records into the chat.

> Rebuild the handoff at 15:00 UTC. Account for all 12 records, give the denominator for new-business leakage, and draft internal tasks only for the unresolved IDs. Cite each timestamp you rely on. Identify one claim the records cannot support.

To reproduce the SQL result from the repository root with Python 3.10 or later:

```sh
python demos/lead-handoff/run.py
python -m unittest discover -s demos/lead-handoff
```

[Back to the portfolio](../../README.md)
