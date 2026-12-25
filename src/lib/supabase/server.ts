import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import type { Database } from "@/lib/database.types";
import { supabaseKey, supabaseUrl } from "@/lib/env";

/** Runs with the signed-in user's own session, so Row Level Security applies. */
export async function createServerSupabase() {
  const jar = await cookies();
  return createServerClient<Database>(supabaseUrl(), supabaseKey(), {
    cookies: {
      getAll: () => jar.getAll(),
      setAll(list) {
        try {
          for (const { name, value, options } of list) jar.set(name, value, options);
        } catch {
          // Pages cannot set cookies. src/proxy.ts refreshes the session instead.
        }
      },
    },
  });
}
