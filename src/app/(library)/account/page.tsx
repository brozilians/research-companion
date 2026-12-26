import type { Metadata } from "next";
import { googleIsOn } from "@/lib/google";
import { createServerSupabase } from "@/lib/supabase/server";
import { AccountView } from "@/views/account";

export const metadata: Metadata = { title: "Account" };

export default async function Page({ searchParams }: PageProps<"/account">) {
  const { confirmed } = await searchParams;
  const [supabase, google] = await Promise.all([createServerSupabase(), googleIsOn()]);
  const { data } = await supabase.auth.getClaims();
  const providers: unknown = data?.claims.app_metadata?.providers;
  const has = (name: string) => Array.isArray(providers) && providers.includes(name);
  return <AccountView hasPassword={!has("google") || has("email")} google={google && has("google")} confirmed={confirmed === "delete"} />;
}
