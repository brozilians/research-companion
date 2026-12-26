import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { supabaseKey, supabaseUrl } from "@/lib/env";

const PUBLIC = ["/sign-in", "/sign-up", "/forgot-password", "/auth/confirm", "/auth/callback", "/privacy"];

/** Refreshes the session and sends signed-out visitors to the sign-in page. */
export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });
  const supabase = createServerClient(supabaseUrl(), supabaseKey(), {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll(list, headers) {
        for (const { name, value } of list) request.cookies.set(name, value);
        response = NextResponse.next({ request });
        for (const { name, value, options } of list) response.cookies.set(name, value, options);
        for (const [key, value] of Object.entries(headers ?? {})) response.headers.set(key, value);
      },
    },
  });
  const { data } = await supabase.auth.getClaims();
  const { pathname, search } = request.nextUrl;
  const isPublic = PUBLIC.some((p) => pathname === p || pathname.startsWith(p + "/"));

  let target: URL | null = null;
  if (!data?.claims && !isPublic) {
    target = new URL("/sign-in", request.url);
    if (pathname !== "/") target.searchParams.set("next", pathname + search);
  } else if (data?.claims && pathname === "/") {
    target = new URL("/guide", request.url);
  }
  if (!target) return response;
  const redirect = NextResponse.redirect(target);
  for (const cookie of response.cookies.getAll()) redirect.cookies.set(cookie);
  return redirect;
}

// The connector has its own sign-in, so /mcp and /.well-known are left out.
export const config = {
  matcher: ["/((?!_next/|pdf/|mcp$|\\.well-known/|icon|favicon|.*\\.(?:svg|png|ico|mjs)$).*)"],
};
