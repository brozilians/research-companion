import type { Metadata } from "next";
import { setNewPassword } from "@/app/(auth)/actions";
import AuthLayout from "@/app/(auth)/layout";
import { AuthForm } from "@/components/auth-form";

export const metadata: Metadata = { title: "New password" };

export default function Page() {
  return (
    <AuthLayout>
      <h1>Your new password</h1>
      <AuthForm action={setNewPassword} button="Save password" askEmail={false} password="new-password" />
    </AuthLayout>
  );
}
