# Does sales approval give the right person exactly one task?

An enquiry can look dealt with while the person responsible never receives it. I built this independent demonstration to show how I’d check a handoff before go-live. It’s a simulated Salesforce workflow using fictional records.

**The case.** Lead L12 (person P12, account A12) qualified at 09:00 UTC. SDR-East received the assignment at 09:10. At the 15:00 cut-off, the only later activity was a 09:12 automated email. The SDR lead reviews the draft to check for personal contact before requesting follow-up. The records identify a queue, so I added one [fictional duty assignment](ownership.json): Alex Morgan covers SDR-East. Approval should give Alex one open task to review L12’s contact history. [Inspect the activity](../activity.csv) or [read the 12-lead SQL walkthrough](../README.md).

| What I tried | What the test checked |
| --- | --- |
| Opened L12’s draft | The salesperson could read the handover and the saved task register was empty. |
| Approved it | Exactly one saved row showed L12, Alex Morgan, “Review contact history” and Open. |
| Refreshed, closed the tab, reopened it and approved again | The register still contained the same single task. |
| Opened L09, a repeat of L01’s P01/A01 qualification | No approval button appeared. A direct approval request also returned HTTP 409 and the register stayed empty. [Source records](../qualification.csv) |

### The fault the test caught

I temporarily routed L12 to Sam Taylor. The “Handoff approved.” assertion passed. The next check read the saved task and failed on its owner. This is an excerpt from the local Playwright report:

```text
Error: saved task owner for L12
Expected: "Alex Morgan"
Received: "Sam Taylor"
```

I restored the routing and all three Chromium tests passed locally. Each test gets a fresh browser session. The local server reads the original SQL results and screened drafts, and SQLite allows one task per lead in each session. Tasks survive a page refresh or a new tab in the same session. Restarting the demo resets them. [Read the Playwright tests](tests/handoff.spec.ts).

### Run it

From the repository root, with Node.js 24, npm and Python 3.10 or later:

```sh
cd demos/lead-handoff/browser
npm ci
npx playwright install chromium
npm test
```

Run `npm run report` to inspect the HTML report. To try the handoff yourself, run `python server.py` from the same folder and open `http://127.0.0.1:4175`. Everything runs locally.

**CI and go-live.** The [GitHub Actions workflow](../../../.github/workflows/handoff-browser.yml) runs on handoff changes and retains the report and trace on failure. The review build ran locally on Windows. A hosted CI result is pending publication.

In a Salesforce sandbox I’d repeat the check with the real sales and duty-owner permission sets, verify that the Lightning component saves the expected Task owner and lead relationship, and retry the actual assignment Flow after an integration replay. I’d also sign in as the assigned rep to confirm the task appears in their work queue. Those checks need the configured org.
