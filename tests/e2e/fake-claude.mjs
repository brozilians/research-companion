// Stands in for Claude's address that starts a task, so the tests never reach the real one.
import { createServer } from "node:http";
const starts = {};
createServer((req, res) => {
  const [, id, action] = /^\/v1\/claude_code\/routines\/(\w+)\/(\w+)$/.exec(req.url) ?? [];
  if (req.method === "GET") return res.end(JSON.stringify({ starts: starts[id] ?? 0 }));
  if (action !== "fire" || !req.headers["anthropic-version"]) return res.writeHead(400).end();
  if (req.headers.authorization !== "Bearer sk-ant-oat01-right-key") return res.writeHead(401).end();
  starts[id] = (starts[id] ?? 0) + 1;
  res.end(JSON.stringify({ type: "routine_fire" }));
}).listen(3999, "127.0.0.1");
