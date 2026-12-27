import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/database.types";
import { fetchAll } from "@/lib/fetch-all";

export const EXPORT_TABLES = ["profiles", "paper_areas", "researcher_areas", "guides", "theories", "theory_versions", "papers", "paper_texts", "researchers", "radar_items", "notes", "jobs", "claude_tasks"] as const;

/** Everything the site keeps about the signed-in user, in one object. Row Level Security decides what that is. */
export async function exportEverything(db: SupabaseClient<Database>, email: string) {
  const rows = await Promise.all(
    EXPORT_TABLES.map((t) => fetchAll<Record<string, unknown>>((a, b) => db.from(t).select("*").order("created_at").order("id").range(a, b))),
  );
  // The key that starts the user's Claude task stays out of the file, even encrypted.
  for (const row of rows[EXPORT_TABLES.indexOf("claude_tasks")]) row.key_sealed = "kept encrypted, not included";
  const counts = await db.from("request_counts").select("*");
  if (counts.error) throw counts.error;
  return {
    about: "Everything this site keeps about you. Each list holds one kind of item.",
    exported_at: new Date().toISOString(),
    account: { email },
    ...Object.fromEntries(EXPORT_TABLES.map((t, i) => [t, rows[i]])),
    request_counts: counts.data,
  };
}
