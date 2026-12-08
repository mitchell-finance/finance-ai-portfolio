# Does sales approval give the right person exactly one task?

An enquiry can look dealt with while the person responsible never receives it. I built this independent demonstration to show how I’d check a handoff before go-live. It’s a simulated Salesforce workflow using fictional records.

**The case.** Lead L12 (person P12, account A12) qualified at 09:00 UTC. SDR-East received the assignment at 09:10. At the 15:00 cut-off, the only later activity was a 09:12 automated email. The SDR lead reviews the draft to check for personal contact before requesting follow-up. The records identify a queue, so I added one [fictional duty assignment](ownership.json): Alex Morgan covers SDR-East. Approval should give Alex one open task to review L12’s contact history. [Inspect the activity](../activity.csv) or [read the 12-lead SQL walkthrough](../README.md).

| What I tried | What the test checked |
| --- | --- |
| Opened L12’s draft | The salesperson could read the handover and the saved task register was empty. |
| Approved it | Exactly one saved row showed L12, Alex Morgan, “Review contact history” and Open. |
| Refreshed, closed the tab, reopened it and approved again | The register still contained the same single task. |
| Sent two approvals together from the same browser session | Both requests succeeded and the refreshed register contained one open task for Alex. |
| Opened L09, a repeat of L01’s P01/A01 qualification | No approval button appeared. A direct approval request also returned HTTP 409 and the register stayed empty. [Source records](../qualification.csv) |

### The fault the test caught

I temporarily routed L12 to Sam Taylor. The “Handoff approved.” assertion passed. The next check read the saved task and failed on its owner. This is an excerpt from the local Playwright report:

```text
Error: saved task owner for L12
Expected: "Alex Morgan"
Received: "Sam Taylor"
```

![Playwright failure screenshot showing Handoff approved above the L12 task assigned to Sam Taylor](wrong-owner.png)

I restored the routing and all four Chromium tests passed locally. Each test gets a fresh browser session. The local server reads the original SQL results and screened drafts, and SQLite allows one task per lead in each session. Tasks survive a page refresh or a new tab in the same session. Restarting the demo resets them. [Read the Playwright tests](tests/handoff.spec.ts).

### Test it yourself

**Try the workflow.** Download and extract the [repository ZIP](https://github.com/mitchell-finance/finance-ai-portfolio/archive/refs/heads/main.zip), or open an existing checkout. From its top-level folder, run:

```sh
cd demos/lead-handoff/browser
python server.py
```

Open `http://127.0.0.1:4175` in your browser. Review L12’s draft and check that the register is empty. Choose **Approve handoff**, then read the owner in the saved row. Refresh and approve again. Count the tasks. Choose **Review L09** and check whether that qualification can be approved. Press Ctrl+C in the terminal to stop the server before running the automated tests.

**Run the regression tests.** In the same folder, with Node.js 24, npm and Python 3.10 or later:

```sh
npm ci
npx playwright install chromium
npm test
npm run report
```

**Review it yourself with AI.** Give your AI tool this README, the [source activity](../activity.csv), [duty assignment](ownership.json) and [test code](tests/handoff.spec.ts).

> Trace L12 from qualification to the saved task. Which evidence establishes the queue, which establishes the person and which assertion would fail for a wrong owner? Explain why L09 is excluded. Identify one risk I would still need to test in a Salesforce sandbox.

**CI and go-live.** The [GitHub Actions workflow](../../../.github/workflows/handoff-browser.yml) runs on handoff changes and retains the report and trace on failure. I verified the results above locally on Windows. [View hosted runs and their status](https://github.com/mitchell-finance/finance-ai-portfolio/actions/workflows/handoff-browser.yml).

In a Salesforce sandbox I’d repeat the check with the real sales and duty-owner permission sets, verify that the Lightning component saves the expected Task owner and lead relationship, and retry the actual assignment Flow after an integration replay. I’d also sign in as the assigned rep to confirm the task appears in their work queue. Those checks need the configured org.
