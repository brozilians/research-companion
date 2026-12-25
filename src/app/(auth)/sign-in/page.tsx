import type { Metadata } from "next";
import Link from "next/link";
import { AuthForm } from "@/components/auth-form";
import { signIn } from "../actions";

export const metadata: Metadata = { title: "Sign in" };

export default async function Page({ searchParams }: PageProps<"/sign-in">) {
  const { next, problem } = await searchParams;
  return (
    <>
      <h1>Sign in</h1>
      {problem === "link" ? (
        <div className="warn" role="alert">
          That link has expired or was already used. Sign in, or ask for a new link.
        </div>
      ) : null}
      <AuthForm action={signIn} button="Sign in" password="current-password" next={typeof next === "string" ? next : undefined}>
        <p className="small">
          New here? <Link href="/sign-up">Create an account</Link>
          <br />
          <Link href="/forgot-password">I forgot my password</Link>
        </p>
      </AuthForm>
    </>
  );
}
