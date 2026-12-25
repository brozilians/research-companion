import { redirect } from "next/navigation";
import type { NextRequest } from "next/server";
import { createServerSupabase } from "@/lib/supabase/server";

/** Opens the links in our emails: confirming an address and choosing a new password. */
export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const token_hash = params.get("token_hash");
  const code = params.get("code");
  const type = params.get("type") === "recovery" ? "recovery" : "email";
  const supabase = await createServerSupabase();
  let ok = false;
  let problem = "link";
  if (token_hash) ok = !(await supabase.auth.verifyOtp({ token_hash, type })).error;
  else if (code) {
    ok = !(await supabase.auth.exchangeCodeForSession(code)).error;
    // The link itself was good, but it can only sign in the browser that asked for it.
    if (!ok) problem = type === "recovery" ? "browser" : "confirmed";
  }
  redirect(!ok ? `/sign-in?problem=${problem}` : type === "recovery" ? "/account/new-password" : "/guide");
}
