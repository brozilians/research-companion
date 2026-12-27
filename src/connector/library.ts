import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/database.types";
import { fetchAll } from "@/lib/fetch-all";
import {
  papersInArea,
  researchersInArea,
  type GuideRow,
  type NoteRow,
  type PaperLink,
  type PaperRow,
  type ProfileRow,
  type RadarRow,
  type ResearcherLink,
  type ResearcherRow,
  type TheoryRow,
} from "@/lib/model";
import type { Library } from "@/prompts/v1";

export type Db = SupabaseClient<Database>;

/**
 * Reads one research area with the user's own token, so Row Level Security decides what comes back.
 * The JSON columns were checked when they were saved, which is why they can be given their types here.
 */
export async function loadLibrary(db: Db, area: ProfileRow): Promise<Library> {
  const here = area.id;
  const [guide, theories, papers, people, radar, notes] = await Promise.all([
    db.from("guides").select("*").eq("area_id", here).eq("is_previous", false).maybeSingle(),
    fetchAll((a, b) => db.from("theories").select("*").eq("area_id", here).order("sort_order").order("id").range(a, b)),
    loadPapers(db, here),
    loadResearchers(db, here),
    fetchAll((a, b) => db.from("radar_items").select("*").eq("area_id", here).order("created_at").order("id").range(a, b)),
    fetchAll((a, b) => db.from("notes").select("*").eq("area_id", here).order("created_at").order("id").range(a, b)),
  ]);
  if (guide.error) throw guide.error;
  return {
    profile: area,
    guide: guide.data as GuideRow | null,
    theories: theories as TheoryRow[],
    papers,
    researchers: people,
    radar: radar as RadarRow[],
    notes: notes as NoteRow[],
  };
}

export const loadAllPapers = async (db: Db) =>
  (await fetchAll((a, b) => db.from("papers").select("*").order("created_at").order("id").range(a, b))) as unknown as PaperRow[];
export const loadPaperLinks = async (db: Db) =>
  (await fetchAll((a, b) => db.from("paper_areas").select("*").order("created_at").order("id").range(a, b))) as unknown as PaperLink[];

/** The papers of one area, with the relevance written for that area. */
export async function loadPapers(db: Db, area: string): Promise<PaperRow[]> {
  const [papers, links] = await Promise.all([loadAllPapers(db), loadPaperLinks(db)]);
  return papersInArea(papers, links, area);
}

async function loadResearchers(db: Db, area: string): Promise<ResearcherRow[]> {
  const [people, links] = await Promise.all([
    fetchAll((a, b) => db.from("researchers").select("*").order("created_at").order("id").range(a, b)),
    fetchAll((a, b) => db.from("researcher_areas").select("*").order("created_at").order("id").range(a, b)),
  ]);
  return researchersInArea(people as unknown as ResearcherRow[], links as unknown as ResearcherLink[], area);
}

/** Every research area, the oldest first. */
export async function loadAreas(db: Db): Promise<ProfileRow[]> {
  const { data, error } = await db.from("profiles").select("*").order("created_at").order("id");
  if (error) throw error;
  return data as ProfileRow[];
}
