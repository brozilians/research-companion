import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { isTrustedReturn } from "@/connector/auth";
import { PlainPage } from "@/components/plain-page";
import { APP_NAME } from "@/lib/app-name";
import { createServerSupabase } from "@/lib/supabase/server";
import { decide } from "./actions";

export const metadata: Metadata = { title: "Connect Claude" };

const Problem = ({ children }: { children: React.ReactNode }) => (
  <PlainPage>
    <h1>Connect Claude</h1>
    <div className="warn" role="alert">
      {children}
    </div>
  </PlainPage>
);

export default async function Page({ searchParams }: PageProps<"/oauth/consent">) {
  const { authorization_id: id } = await searchParams;
  if (typeof id !== "string") return <Problem>This page opens from Claude. Start in Claude’s settings, under Connectors.</Problem>;
  const supabase = await createServerSupabase();
  const { data, error } = await supabase.auth.oauth.getAuthorizationDetails(id);
  if (error || !data) return <Problem>This request has expired. Go back to Claude and choose Connect again.</Problem>;
  if (!("authorization_id" in data)) {
    // Allowed before. Go straight back.
    if (isTrustedReturn(data.redirect_url)) redirect(data.redirect_url);
    return <Problem>This request does not come from Claude, so it was stopped.</Problem>;
  }
  if (!isTrustedReturn(data.redirect_uri)) return <Problem>This request does not come from Claude, so it was stopped. Nothing was shared.</Problem>;

  const local = new URL(data.redirect_uri).protocol === "http:";
  return (
    <PlainPage>
      <h1>Let Claude use your library?</h1>
      <p>
        {local ? (
          <>
            <b>{data.client.name || "A program"}</b> on this computer wants to use your {APP_NAME} library.
          </>
        ) : (
          <>
            <b>Claude</b> wants to use your {APP_NAME} library.
          </>
        )}{" "}
        You are signed in as {data.user.email}.
      </p>
      <div className="note">
        <b>It can</b>
        <ul>
          <li>read your focus, guide, theories, papers, researchers and notes</li>
          <li>read the paper texts you upload</li>
          <li>save summaries, study pages, profiles, new research and answers</li>
        </ul>
        <b>It cannot</b>
        <ul>
          <li>delete anything in your library</li>
          <li>see anyone else’s library</li>
        </ul>
      </div>
      <form action={decide}>
        <input type="hidden" name="id" value={id} />
        <div className="row">
          <button className="pri" name="answer" value="allow">
            Allow
          </button>
          <button name="answer" value="deny">
            Do not allow
          </button>
        </div>
      </form>
    </PlainPage>
  );
}
