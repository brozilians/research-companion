import type { Metadata } from "next";
import Link from "next/link";
import { AuthForm } from "@/components/auth-form";
import { signUp } from "../actions";

export const metadata: Metadata = { title: "Create an account" };

export default function Page() {
  return (
    <>
      <h1>Create an account</h1>
      <p className="mute">Your library is private to you. It starts empty and grows into a guide to your own field.</p>
      <AuthForm
        action={signUp}
        button="Create account"
        password="new-password"
        sentMessage="Open the link in it to finish creating your account."
      >
        <p className="small">
          Already have an account? <Link href="/sign-in">Sign in</Link>
        </p>
      </AuthForm>
    </>
  );
}
