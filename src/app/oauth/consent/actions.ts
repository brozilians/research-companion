"use server";

import { redirect } from "next/navigation";
import { isTrustedReturn } from "@/connector/auth";
import { createServerSupabase } from "@/lib/supabase/server";

export async function decide(form: FormData) {
  const id = String(form.get("id") ?? "");
  const back = `/oauth/consent?authorization_id=${encodeURIComponent(id)}`;
  const { auth } = await createServerSupabase();
  // Checked again here, because a form can be sent without opening the page.
  const details = await auth.oauth.getAuthorizationDetails(id);
  if (details.error || !("authorization_id" in details.data) || !isTrustedReturn(details.data.redirect_uri)) redirect(back);
  const options = { skipBrowserRedirect: true };
  const { data, error } =
    form.get("answer") === "allow" ? await auth.oauth.approveAuthorization(id, options) : await auth.oauth.denyAuthorization(id, options);
  redirect(error || !data ? back : data.redirect_url);
}
