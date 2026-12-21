import { server } from "./server.mjs";
server().listen(8787, "127.0.0.1", () =>
  console.log("Fictional ledger at http://127.0.0.1:8787/invoices"),
);
