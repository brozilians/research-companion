import { connection } from "next/server";
import { supabaseKey, supabaseUrl } from "@/lib/env";

/** Whether Google sign-in is switched on in Supabase. The button appears by itself once it is. */
export async function googleIsOn(): Promise<boolean> {
  await connection();
  try {
    const answer = await fetch(`${supabaseUrl()}/auth/v1/settings`, {
      headers: { apikey: supabaseKey() },
      next: { revalidate: 60 },
      signal: AbortSignal.timeout(5000),
    });
    return answer.ok && (await answer.json()).external?.google === true;
  } catch {
    return false;
  }
}
