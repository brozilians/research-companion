import type { Metadata } from "next";
import Link from "next/link";
import { AuthForm } from "@/components/auth-form";
import { GoogleButton } from "@/components/google-button";
import { googleIsOn } from "@/lib/google";
import { signIn } from "../actions";

export const metadata: Metadata = { title: "Sign in" };

export default async function Page({ searchParams }: PageProps<"/sign-in">) {
  const { next, problem, deleted } = await searchParams;
  const google = await googleIsOn();
  const to = typeof next === "string" ? next : undefined;
  return (
    <>
      <h1>Sign in</h1>
      {problem === "link" ? (
        <div className="warn" role="alert">
          That link has expired or was already used. Sign in, or ask for a new link.
        </div>
      ) : null}
      {problem === "confirmed" ? (
        <div className="note" role="status">
          Your email link worked. Sign in with your password.
        </div>
      ) : null}
      {problem === "browser" ? (
        <div className="warn" role="alert">
          Open the link in the same browser where you asked for a new password. You may need to ask for a new link.
        </div>
      ) : null}
      {deleted ? (
        <div className="note" role="status">
          Your account and your library were deleted.
        </div>
      ) : null}
      {problem === "google" ? (
        <div className="warn" role="alert">
          Signing in with Google did not work. Try again.
        </div>
      ) : null}
      {google ? (
        <>
          <GoogleButton next={to} />
          <p className="small mute">New here? This also creates your account. Or use your email and password:</p>
        </>
      ) : null}
      <AuthForm action={signIn} button="Sign in" password="current-password" next={to}>
        <p className="small">
          New here? <Link href="/sign-up">Create an account</Link>
          <br />
          <Link href="/forgot-password">I forgot my password</Link>
        </p>
      </AuthForm>
    </>
  );
}
