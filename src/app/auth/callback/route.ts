import { redirect } from "next/navigation";
import type { NextRequest } from "next/server";
import { safePath } from "@/lib/safe-path";
import { createServerSupabase } from "@/lib/supabase/server";

/** Where people return after signing in with Google. The code only works in the browser that started. */
export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const next = safePath(params.get("next"));
  const code = params.get("code");
  const supabase = await createServerSupabase();
  const ok = !!code && !(await supabase.auth.exchangeCodeForSession(code)).error;
  redirect(ok ? next : `/sign-in?problem=google&next=${encodeURIComponent(next)}`);
}
