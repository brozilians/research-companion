import type { Metadata } from "next";
import Link from "next/link";
import { AuthForm } from "@/components/auth-form";
import { GoogleButton } from "@/components/google-button";
import { googleIsOn } from "@/lib/google";
import { signUp } from "../actions";

export const metadata: Metadata = { title: "Create an account" };

export default async function Page() {
  const google = await googleIsOn();
  const form = (
    <AuthForm action={signUp} button="Create account" password="new-password" sentMessage="Open the link in it to finish creating your account." />
  );
  return (
    <>
      <h1>Create an account</h1>
      <p className="mute">Your library is private to you. It starts empty and grows into a guide to your own field.</p>
      {google ? (
        <>
          <GoogleButton />
          <details className="box">
            <summary>Use email and a password instead</summary>
            {form}
          </details>
        </>
      ) : (
        form
      )}
      <p className="small">
        Already have an account? <Link href="/sign-in">Sign in</Link>
      </p>
    </>
  );
}
