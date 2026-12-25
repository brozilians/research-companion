import type { Metadata } from "next";
import Link from "next/link";
import { AuthForm } from "@/components/auth-form";
import { askForNewPassword } from "../actions";

export const metadata: Metadata = { title: "Forgot password" };

export default function Page() {
  return (
    <>
      <h1>Choose a new password</h1>
      <p className="mute">Enter your email and we send you a link.</p>
      <AuthForm
        action={askForNewPassword}
        button="Send the link"
        sentMessage="If this address has an account, the message has a link to choose a new password."
      >
        <p className="small">
          <Link href="/sign-in">Back to sign in</Link>
        </p>
      </AuthForm>
    </>
  );
}
