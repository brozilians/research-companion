import { connectorUrl } from "@/connector/auth";
import { APP_NAME } from "@/lib/app-name";
import { supabaseUrl } from "@/lib/env";

/** Tells Claude where to sign in. */
export async function GET(_: Request, { params }: { params: Promise<{ path?: string[] }> }) {
  const path = (await params).path?.join("/");
  if (path && path !== "mcp") return new Response(null, { status: 404 });
  return Response.json(
    {
      resource: connectorUrl(),
      resource_name: APP_NAME,
      authorization_servers: [`${supabaseUrl()}/auth/v1`],
      bearer_methods_supported: ["header"],
      scopes_supported: ["email"],
    },
    { headers: { "Access-Control-Allow-Origin": "*", "Cache-Control": "public, max-age=300" } },
  );
}
