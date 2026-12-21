# Did the ledger get every invoice?

[Run the API laboratory](https://mitchell-finance.github.io/finance-ai-portfolio/demos/api-lab/). The original £3,625 can balance while £825 belongs to the wrong customer. Run the integration, inspect S102, approve the mapping correction and repeat it. The ledger should still hold three invoices. Try the five other faults or use **Review with AI** to copy the current evidence.

The browser simulates transport and calls the same in-memory ledger as my optional HTTP server. PUT replaces a complete invoice with a newer version. An identical retry succeeds, an older or conflicting version returns 409. The exercise assumes one authoritative sender. Correcting the mapping creates a new version with the original business values.

With Node 20+ from the repository root run `node --test demos/api-lab/service.test.mjs`. This includes a real local HTTP test. To try the service yourself run `node demos/api-lab/start.mjs` and use another terminal.

```sh
curl -X PUT http://127.0.0.1:8787/invoices/S102 -H "Content-Type: application/json" -d '{"id":"S102","customer":"South","version":2,"pence":82500}'
curl http://127.0.0.1:8787/invoices
```

Use fictional records only. Stop with Ctrl+C to clear the ledger. No external connection, database or authentication is supplied. Real deployment needs access controls, durable versioning, a retry policy and independent reconciliation.

[Ledger rules](service.mjs) · [HTTP adapter](server.mjs) · [Related missing invoice](../import-recovery/README.md)
