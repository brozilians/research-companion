"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { deleteAccount, signOut } from "@/app/(auth)/actions";
import { GoogleButton } from "@/components/google-button";
import { Hero } from "@/components/ui";
import { exportEverything } from "@/lib/export-all";
import { useLibrary } from "@/lib/library";
import { createBrowserSupabase } from "@/lib/supabase/browser";

type SignInWays = { hasPassword: boolean; google: boolean; confirmed: boolean };

export function AccountView({ hasPassword, google, confirmed }: SignInWays) {
  const { email } = useLibrary();
  return (
    <>
      <Hero>
        <h1>Account</h1>
        <p>You are signed in as {email}.</p>
        <form action={signOut}>
          <button>Sign out of this device</button>
        </form>
      </Hero>
      <div className="wrap read">
        <h2>Claude</h2>
        <p>
          <Link href="/connect">Set up Claude</Link>
        </p>
        {hasPassword ? (
          <>
            <h2>Password</h2>
            <p>
              <Link href="/account/new-password">Choose a new password</Link>
            </p>
          </>
        ) : null}
        <Export email={email} />
        <Delete email={email} hasPassword={hasPassword} google={google} confirmed={confirmed} />
        <p className="small" style={{ marginTop: 32 }}>
          <Link href="/privacy">Privacy notice</Link>
        </p>
      </div>
    </>
  );
}

function Export({ email }: { email: string }) {
  const [state, setState] = useState<"" | "busy" | "done" | "failed">("");
  async function download() {
    setState("busy");
    try {
      const all = await exportEverything(createBrowserSupabase(), email);
      const link = document.createElement("a");
      link.href = URL.createObjectURL(new Blob([JSON.stringify(all, null, 2)], { type: "application/json" }));
      link.download = `research-library-${new Date().toISOString().slice(0, 10)}.json`;
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 60_000);
      setState("done");
    } catch {
      setState("failed");
    }
  }
  return (
    <>
      <h2>Download everything</h2>
      <p>
        One file with your focus, guide, theories, papers, summaries, uploaded texts, researchers, new research, notes and jobs. It is a JSON file, which
        other programs can read. For a spreadsheet, use “Copy library as a table” on the <Link href="/papers">Papers page</Link>.
      </p>
      <button className="pri" disabled={state === "busy"} onClick={download}>
        {state === "busy" ? "Collecting…" : "Download my data"}
      </button>
      <p className="small mute" role="status">
        {state === "done" ? "Your file is ready. Keep it somewhere safe: it holds your private notes." : null}
        {state === "failed" ? "The file could not be made. Check your connection and try again." : null}
      </p>
    </>
  );
}

function Delete({ email, hasPassword, google, confirmed }: SignInWays & { email: string }) {
  const [state, submit, pending] = useActionState(deleteAccount, {});
  return (
    <>
      <h2>Delete my account</h2>
      <details className="box" open={state.error || confirmed ? true : undefined}>
        <summary>Delete my account and everything in it</summary>
        <p>
          This removes your account and your whole library for good: papers, summaries, theories, notes, uploaded texts and the connection with Claude. It
          cannot be undone. Download your data first if you want to keep it.
        </p>
        {state.error ? (
          <div className="warn" role="alert">
            {state.error}
          </div>
        ) : null}
        {!hasPassword && google ? (
          <>
            <p>{confirmed ? `Google confirmed that you are ${email}. You have 5 minutes to finish.` : "First show that it is you:"}</p>
            <GoogleButton next="/account?confirmed=delete">{confirmed ? "Confirm with Google again" : "Confirm with Google"}</GoogleButton>
          </>
        ) : null}
        <form action={submit}>
          <label className="row" style={{ fontWeight: 500, flexWrap: "nowrap" }}>
            <input type="checkbox" name="sure" required style={{ width: "auto" }} /> I understand that everything will be deleted and cannot be brought back
          </label>
          {hasPassword ? (
            <>
              <label htmlFor="password">Your password</label>
              <input id="password" name="password" type="password" autoComplete="current-password" required style={{ maxWidth: 360 }} />
            </>
          ) : null}
          <div className="row" style={{ margin: "14px 0" }}>
            <button className="pri" type="submit" disabled={pending || (!hasPassword && !confirmed)}>
              {pending ? "Deleting…" : "Delete my account for good"}
            </button>
          </div>
        </form>
      </details>
    </>
  );
}
