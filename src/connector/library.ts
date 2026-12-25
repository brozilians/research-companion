import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/database.types";
import { fetchAll } from "@/lib/fetch-all";
import type { GuideRow, NoteRow, PaperRow, ProfileRow, RadarRow, ResearcherRow, TheoryRow } from "@/lib/model";
import type { Library } from "@/prompts/v1";

export type Db = SupabaseClient<Database>;

/**
 * Reads the user's library with the user's own token, so Row Level Security decides what comes back.
 * The JSON columns were checked when they were saved, which is why they can be given their types here.
 */
export async function loadLibrary(db: Db): Promise<Library> {
  const [profile, guide, theories, papers, researchers, radar, notes] = await Promise.all([
    db.from("profiles").select("*").maybeSingle(),
    db.from("guides").select("*").eq("is_previous", false).maybeSingle(),
    fetchAll((a, b) => db.from("theories").select("*").order("sort_order").order("id").range(a, b)),
    loadPapers(db),
    fetchAll((a, b) => db.from("researchers").select("*").order("created_at").order("id").range(a, b)),
    fetchAll((a, b) => db.from("radar_items").select("*").order("created_at").order("id").range(a, b)),
    fetchAll((a, b) => db.from("notes").select("*").order("created_at").order("id").range(a, b)),
  ]);
  if (profile.error) throw profile.error;
  if (guide.error) throw guide.error;
  return {
    profile: profile.data as ProfileRow | null,
    guide: guide.data as GuideRow | null,
    theories: theories as TheoryRow[],
    papers,
    researchers: researchers as ResearcherRow[],
    radar: radar as RadarRow[],
    notes: notes as NoteRow[],
  };
}

export const loadPapers = async (db: Db) =>
  (await fetchAll((a, b) => db.from("papers").select("*").order("created_at").order("id").range(a, b))) as unknown as PaperRow[];

export async function loadProfile(db: Db): Promise<ProfileRow | null> {
  const { data, error } = await db.from("profiles").select("*").maybeSingle();
  if (error) throw error;
  return data as ProfileRow | null;
}
