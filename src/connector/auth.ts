import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/database.types";
import { siteUrl, supabaseKey, supabaseUrl } from "@/lib/env";
import type { Db } from "@/connector/library";

export const connectorUrl = () => `${siteUrl()}/mcp`;
export const metadataUrl = () => `${siteUrl()}/.well-known/oauth-protected-resource/mcp`;

/**
 * Checks the token Claude sends and returns a database client that acts as that user.
 * The service key is never used here: Row Level Security applies to every connector request.
 */
export async function connectedUser(request: Request): Promise<{ db: Db; userId: string } | null> {
  const token = request.headers.get("authorization")?.match(/^Bearer ([\w.~+/=-]+)$/i)?.[1];
  if (!token) return null;
  const db = createClient<Database>(supabaseUrl(), supabaseKey(), {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    global: { headers: { Authorization: `Bearer ${token}` } },
  });
  const { data } = await db.auth.getClaims(token).catch(() => ({ data: null }));
  const claims = data?.claims;
  // Only tokens given out through the consent page carry client_id. A website session does not work here.
  if (!claims?.sub || !claims.client_id || claims.role !== "authenticated" || claims.iss !== `${supabaseUrl()}/auth/v1`) return null;
  return { db, userId: claims.sub };
}

/** Where a sign-in may return to: Claude itself, or a program on the user's own computer such as Claude Code. */
export function isTrustedReturn(address: string): boolean {
  try {
    const url = new URL(address);
    if (url.protocol === "https:") return ["claude.ai", "claude.com"].includes(url.host) && url.pathname === "/api/mcp/auth_callback";
    return url.protocol === "http:" && ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
  } catch {
    return false;
  }
}
