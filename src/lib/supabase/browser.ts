import { createBrowserClient } from "@supabase/ssr";
import type { Database } from "@/lib/database.types";
import { supabaseKey, supabaseUrl } from "@/lib/env";

export const createBrowserSupabase = () => createBrowserClient<Database>(supabaseUrl(), supabaseKey());
