# Did the ledger get every invoice?

[Run the API laboratory](https://mitchell-finance.github.io/finance-ai-portfolio/demos/api-lab/). The original £3,625 can balance while £825 belongs to the wrong customer. Run the integration, inspect S102, approve the mapping correction and repeat it. The ledger should still hold three invoices. Try the five other faults or use **Review with AI** to copy the current evidence.

**Check the recovery.** Follow S102 from the request to the record in Accounts. The wrong customer appears on version 2. Approving the repair advances both sides to version 3. A second attempt returns the existing record. Open the requests and responses to download the complete fictional trace, including the earlier error. The request IDs identify individual attempts. The invoice ID and version determine whether the write is new.

The browser simulates transport and calls the same in-memory ledger as my optional HTTP server. PUT replaces a complete invoice with a newer version. An identical retry succeeds, an older or conflicting version returns 409. The exercise assumes one authoritative sender. Correcting the mapping creates a new version with the original business values.

With Node 20+ from the repository root run `node --test demos/api-lab/service.test.mjs`. This includes a real local HTTP test. To try the service yourself run `node demos/api-lab/start.mjs` and use another terminal.

```sh
curl -X PUT http://127.0.0.1:8787/invoices/S102 -H "Content-Type: application/json" -d '{"id":"S102","customer":"South","version":2,"pence":82500}'
curl http://127.0.0.1:8787/invoices
```

Use fictional records only. Stop with Ctrl+C to clear the ledger. No external connection, database or authentication is supplied. Real deployment needs access controls, durable versioning, a retry policy and independent reconciliation.

[Ledger rules](service.mjs) · [HTTP adapter](server.mjs) · [Related missing invoice](../import-recovery/README.md)

## Persistent local demonstration

[Download the integration ZIP](https://mitchell-finance.github.io/finance-ai-portfolio/packs/api-lab.zip) and extract it. From the extracted root with Python 3.11+ run

```sh
python demos/api-lab/local.py
```

Open [Commercial](http://127.0.0.1:8788/) and send the wrong customer on a fresh batch. Open [Accounts](http://127.0.0.1:8788/accounts). Both totals agree to £3,625, but S102 names East. Compare it with South in Commercial. Approve the repair and check the new version. Repeat it and restart the server from the same directory. The ledger retains three invoices. To test another fault from scratch, stop with Ctrl+C and start with a new folder name, for example `python demos/api-lab/local.py second-sample`.

This local alternative uses two SQLite files, a Python HTTP server and two views. The sender calls the receiving endpoint over loopback. The outage and lost reply are simulated. Failed records require a human retry. There is no production authentication or external connection. Use only the supplied fictional data. The earlier Node example is a separate in-memory implementation.

To check concurrent requests, run the following from the extracted root.

```sh
cd demos/api-lab
python -m unittest test_local
```

The [restart test](test_local.py) sends two concurrent HTTP requests for S102 to a fresh ledger. One creates the invoice and the other confirms it. The server then restarts over the same temporary files. A late £800 version and a conflicting customer both receive HTTP 409. An independent read must return exactly one S102 for South at £825.
