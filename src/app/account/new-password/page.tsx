import type { Metadata } from "next";
import { setNewPassword } from "@/app/(auth)/actions";
import { PlainPage } from "@/components/plain-page";
import { AuthForm } from "@/components/auth-form";

export const metadata: Metadata = { title: "New password" };

export default function Page() {
  return (
    <PlainPage>
      <h1>Your new password</h1>
      <AuthForm action={setNewPassword} button="Save password" askEmail={false} password="new-password" />
    </PlainPage>
  );
}
