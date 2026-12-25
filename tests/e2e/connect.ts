import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { UnauthorizedError, type OAuthClientProvider } from "@modelcontextprotocol/sdk/client/auth.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import type { OAuthClientInformationMixed, OAuthTokens } from "@modelcontextprotocol/sdk/shared/auth.js";
import { expect, type Page } from "@playwright/test";
import type { TestUser } from "../local";

export const MCP = "http://localhost:3000/mcp";
export const CLAUDE_CALLBACK = "https://claude.ai/api/mcp/auth_callback";

/** Plays the part of Claude's sign-in: registers itself, uses PKCE, and comes back to Claude's own address. */
export class ClaudeSignIn implements OAuthClientProvider {
  address?: URL;
  info?: OAuthClientInformationMixed;
  saved?: OAuthTokens;
  private verifier = "";
  constructor(readonly redirectUrl = CLAUDE_CALLBACK) {}
  get clientMetadata() {
    return { client_name: "Claude", redirect_uris: [this.redirectUrl], grant_types: ["authorization_code", "refresh_token"], response_types: ["code"], token_endpoint_auth_method: "none" };
  }
  clientInformation = () => this.info;
  saveClientInformation = (info: OAuthClientInformationMixed) => void (this.info = info);
  tokens = () => this.saved;
  saveTokens = (tokens: OAuthTokens) => void (this.saved = tokens);
  redirectToAuthorization = (url: URL) => void (this.address = url);
  saveCodeVerifier = (v: string) => void (this.verifier = v);
  codeVerifier = () => this.verifier;
}

/** Starts a connection the way Claude does, and returns the sign-in address it was sent to. */
export async function startConnection(signIn: ClaudeSignIn): Promise<{ transport: StreamableHTTPClientTransport; address: URL }> {
  const transport = new StreamableHTTPClientTransport(new URL(MCP), { authProvider: signIn });
  await expect(new Client({ name: "test", version: "1" }).connect(transport)).rejects.toThrow(UnauthorizedError);
  return { transport, address: signIn.address! };
}

export type Connected = {
  client: Client;
  token: string;
  signIn: ClaudeSignIn;
  call: (name: string, args?: Record<string, unknown>) => Promise<{ text: string; refused: boolean }>;
};

export async function connectClaude(page: Page, user: TestUser): Promise<Connected> {
  const signIn = new ClaudeSignIn();
  const { transport, address } = await startConnection(signIn);
  await page.route("https://claude.ai/**", (r) => r.fulfill({ body: "Back in Claude" }));
  await page.goto(address.href);
  if (new URL(page.url()).pathname === "/sign-in") {
    await page.getByLabel("Email").fill(user.email);
    await page.getByLabel("Password").fill(user.password);
    await page.getByRole("button", { name: "Sign in" }).click();
  }
  await expect(page.getByRole("heading", { name: "Let Claude use your library?" })).toBeVisible();
  await expect(page.getByText(user.email)).toBeVisible();
  await page.getByRole("button", { name: "Allow", exact: true }).click();
  await page.waitForURL((u) => u.href.startsWith(CLAUDE_CALLBACK));
  await transport.finishAuth(new URL(page.url()).searchParams.get("code")!);

  const client = new Client({ name: "test", version: "1" });
  await client.connect(new StreamableHTTPClientTransport(new URL(MCP), { authProvider: signIn }));
  return {
    client,
    signIn,
    token: signIn.saved!.access_token,
    async call(name, args = {}) {
      const r = await client.callTool({ name, arguments: args });
      return { text: (r.content as { text: string }[]).map((c) => c.text).join("\n"), refused: !!r.isError };
    },
  };
}
