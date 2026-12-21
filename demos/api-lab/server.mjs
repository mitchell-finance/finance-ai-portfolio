// Optional local HTTP adapter. No persistent storage or external services.
import { createServer } from "node:http";
import { ledger } from "./service.mjs";
export function server() {
  const db = ledger();
  return createServer(async (req, res) => {
    function reply(status, result) {
      res.writeHead(status, { "Content-Type": "application/json" });
      res.end(JSON.stringify(result));
    }
    if (req.method === "GET" && req.url === "/invoices")
      return reply(200, db.list());
    if (req.method !== "PUT" || !/^\/invoices\/S\d{3}$/.test(req.url))
      return reply(404, "Unknown route");
    let body = "";
    try {
      for await (const chunk of req) {
        body += chunk;
        if (body.length > 2048) return reply(413, "Too large");
      }
      const data = JSON.parse(body);
      if (data?.id !== req.url.slice(10))
        return reply(422, "Reference mismatch");
      reply(...db.put(data));
    } catch {
      reply(400, "Invalid request");
    }
  });
}
