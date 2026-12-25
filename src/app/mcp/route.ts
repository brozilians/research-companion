import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js";
import { connectedUser, metadataUrl } from "@/connector/auth";
import { createConnector } from "@/connector/server";

export const maxDuration = 60;

const MAX_BODY = 1_500_000;

const refuse = (status: number, message: string, headers: Record<string, string> = {}) =>
  Response.json({ jsonrpc: "2.0", id: null, error: { code: -32000, message } }, { status, headers });

/** The connector. Each request stands alone, so it runs on any server without shared memory. */
export async function POST(request: Request) {
  const user = await connectedUser(request);
  if (!user) return refuse(401, "Sign in to use this connector.", { "WWW-Authenticate": `Bearer resource_metadata="${metadataUrl()}"` });

  const allowed = await user.db.rpc("register_request");
  if (allowed.error) return refuse(503, "The library is not reachable right now. Try again in a moment.");
  if (!allowed.data) return refuse(429, "Too many requests. Wait a minute and try again.", { "Retry-After": "60" });

  const body = await request.text();
  if (body.length > MAX_BODY) return refuse(413, "This request is too large.");
  let parsedBody: unknown;
  try {
    parsedBody = JSON.parse(body);
  } catch {
    return refuse(400, "This request is not valid JSON.");
  }

  const server = createConnector(user.db, user.userId);
  const transport = new WebStandardStreamableHTTPServerTransport({ sessionIdGenerator: undefined, enableJsonResponse: true });
  await server.connect(transport);
  try {
    return await transport.handleRequest(request, { parsedBody });
  } finally {
    await server.close();
  }
}

// There is no session to follow or end.
const notAllowed = () => refuse(405, "Use POST.", { Allow: "POST" });
export { notAllowed as GET, notAllowed as DELETE };
