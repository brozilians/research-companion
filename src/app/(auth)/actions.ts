"use server";

import { redirect } from "next/navigation";
import { UNREACHABLE } from "@/lib/app-name";
import { siteUrl } from "@/lib/env";
import { safePath } from "@/lib/safe-path";
import { createServerSupabase } from "@/lib/supabase/server";

export type FormState = { error?: string; sent?: string; email?: string };

const field = (form: FormData, name: string) => String(form.get(name) ?? "");

function explain(error: { name?: string; status?: number; code?: string; message: string }): string {
  if (error.name === "AuthRetryableFetchError" || (error.status ?? 0) >= 500) return `The library can’t be reached right now. ${UNREACHABLE}`;
  switch (error.code) {
    case "invalid_credentials":
      return "The email or password is not right.";
    case "email_not_confirmed":
      return "Confirm your email first. The link is in the message we sent you.";
    case "weak_password":
      return "Choose a longer or less common password.";
    case "same_password":
      return "Choose a password that is different from the old one.";
    case "over_email_send_rate_limit":
    case "over_request_rate_limit":
      return "Too many attempts. Wait a few minutes and try again.";
    case "email_address_not_authorized":
      return "This site cannot send email to that address. Use Continue with Google, or ask the owner of the site.";
    case "email_address_invalid":
    case "validation_failed":
      return "Enter a valid email address.";
    default:
      return "Something went wrong. Try again in a moment.";
  }
}

export async function signUp(_: FormState, form: FormData): Promise<FormState> {
  const email = field(form, "email").trim();
  const password = field(form, "password");
  if (password.length < 8) return { error: "Use at least 8 characters for the password.", email };
  const supabase = await createServerSupabase();
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: { emailRedirectTo: `${siteUrl()}/auth/confirm?type=email` },
  });
  if (error) return { error: explain(error), email };
  if (data.session) redirect("/guide");
  return { sent: email };
}

export async function signIn(_: FormState, form: FormData): Promise<FormState> {
  const email = field(form, "email").trim();
  const supabase = await createServerSupabase();
  const { error } = await supabase.auth.signInWithPassword({ email, password: field(form, "password") });
  if (error) return { error: explain(error), email };
  redirect(safePath(field(form, "next")));
}

/** Sends the person to Google. They come back at /auth/callback. */
export async function continueWithGoogle(form: FormData) {
  const next = safePath(field(form, "next"));
  const supabase = await createServerSupabase();
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: {
      redirectTo: `${siteUrl()}/auth/callback?next=${encodeURIComponent(next)}`,
      queryParams: { prompt: "select_account" },
      skipBrowserRedirect: true,
    },
  });
  redirect(error || !data.url ? `/sign-in?problem=google&next=${encodeURIComponent(next)}` : data.url);
}

export async function signOut() {
  const supabase = await createServerSupabase();
  await supabase.auth.signOut({ scope: "local" });
  redirect("/sign-in");
}

export async function askForNewPassword(_: FormState, form: FormData): Promise<FormState> {
  const email = field(form, "email").trim();
  const supabase = await createServerSupabase();
  const { error } = await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: `${siteUrl()}/auth/confirm?type=recovery`,
  });
  if (error) return { error: explain(error), email };
  return { sent: email };
}

export async function setNewPassword(_: FormState, form: FormData): Promise<FormState> {
  const password = field(form, "password");
  if (password.length < 8) return { error: "Use at least 8 characters for the password." };
  const supabase = await createServerSupabase();
  const { error } = await supabase.auth.updateUser({ password });
  if (error) return { error: explain(error) };
  redirect("/guide");
}

/** Deletes the account of the person who is signed in. The database checks again that they just signed in. */
export async function deleteAccount(_: FormState, form: FormData): Promise<FormState> {
  if (form.get("sure") !== "on") return { error: "Tick the box first." };
  const supabase = await createServerSupabase();
  const { data } = await supabase.auth.getClaims();
  const email = data?.claims.email;
  if (!email) redirect("/sign-in");
  // People who use Google have no password. They signed in with Google again just before this.
  if (form.has("password")) {
    const { error } = await supabase.auth.signInWithPassword({ email, password: field(form, "password") });
    if (error) return { error: error.code === "invalid_credentials" ? "The password is not right. Nothing was deleted." : explain(error) };
  }
  const gone = await supabase.rpc("delete_account");
  if (gone.error?.message.includes("Sign in again")) return { error: "Too much time has passed. Confirm with Google again. Nothing was deleted." };
  if (gone.error) return { error: "Your account could not be deleted. Nothing was changed. Try again in a moment." };
  await supabase.auth.signOut({ scope: "local" });
  redirect("/sign-in?deleted=1");
}
