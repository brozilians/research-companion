import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import { Shell } from "@/components/shell";
import { canStartClaude } from "@/lib/claude-task";
import { createServerSupabase } from "@/lib/supabase/server";

export default async function LibraryLayout({ children }: { children: ReactNode }) {
  const supabase = await createServerSupabase();
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims) redirect("/sign-in");
  return (
    <Shell userId={data.claims.sub} email={String(data.claims.email ?? "")} canStart={canStartClaude()}>
      {children}
    </Shell>
  );
}
