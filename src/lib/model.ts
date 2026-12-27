import type { Tables } from "@/lib/database.types";
import { DEFAULT_GROUPS } from "@/lib/groups";
import { norm, sameTitle, strings } from "@/lib/text";
import type { Guide, PersonProfile, Similar, Source, Summary, Theory } from "@/schemas";

/** Database rows, with the JSON columns given the shape they were checked against when saved. */
type With<R, J> = Omit<R, keyof J> & J;
/** Why a paper or a researcher matters for one research area. */
export type Relevance = { relevance: string; useInMyWork: string[] };
/** One research area: its focus, questions and scan settings. */
export type ProfileRow = With<Tables<"profiles">, { areas: string[]; questions: string[]; keywords: string[]; path_done: Record<string, boolean> }>;
export type GuideRow = With<Tables<"guides">, { content: Partial<Guide>; sources: Source[] }>;
export type TheoryRow = With<Tables<"theories">, { content: Partial<Theory> | null; sources: Source[] }>;
export type PaperRow = With<Tables<"papers">, { authors: string[]; summary: Partial<Summary> | null; similar_papers: Similar[]; sources: Source[] }>;
export type ResearcherRow = With<Tables<"researchers">, { profile: Partial<PersonProfile> | null; sources: Source[] }>;
export type RadarRow = Tables<"radar_items">;
export type NoteRow = Tables<"notes">;
export type JobRow = Tables<"jobs">;
export type PaperLink = With<Tables<"paper_areas">, { relevance: Relevance | null }>;
export type ResearcherLink = With<Tables<"researcher_areas">, { relevance: Relevance | null }>;

// ---------- research areas ----------
export const areaName = (a: Pick<ProfileRow, "name"> | null | undefined) => a?.name || "Unnamed area";

/** Work on a paper or person itself is done once, whichever area asked for it. Other work belongs to one area. */
export const SHARED_JOBS: string[] = ["read_paper", "read_text", "similar_papers", "profile_researcher"];

/**
 * Picks what is in one area, with the relevance written for that area.
 * An item that is in no area at all shows everywhere, so nothing can get lost.
 */
function inArea<T extends { id: string }, L extends { area_id: string; relevance: Relevance | null }>(
  items: Iterable<T>, links: Iterable<L>, idOf: (l: L) => string, area: string | undefined, apply: (item: T, r: Relevance | null) => T,
): T[] {
  const here = new Map<string, L>();
  const linked = new Set<string>();
  for (const l of links) {
    linked.add(idOf(l));
    if (l.area_id === area) here.set(idOf(l), l);
  }
  return [...items].filter((x) => here.has(x.id) || !linked.has(x.id)).map((x) => {
    const link = here.get(x.id);
    return link ? apply(x, link.relevance) : x;
  });
}
export const papersInArea = (papers: Iterable<PaperRow>, links: Iterable<PaperLink>, area?: string) =>
  inArea(papers, links, (l) => l.paper_id, area, (p, r) =>
    p.summary ? { ...p, summary: { ...p.summary, relevance: r?.relevance ?? "", useInMyWork: r?.useInMyWork ?? [] } } : p);
export const researchersInArea = (people: Iterable<ResearcherRow>, links: Iterable<ResearcherLink>, area?: string) =>
  inArea(people, links, (l) => l.researcher_id, area, (p, r) => (p.profile ? { ...p, profile: { ...p.profile, howRelates: r?.relevance ?? "" } } : p));

// ---------- papers ----------
export const PAPER_FILTERS = {
  all: { label: "All", test: () => true },
  unread: { label: "Not read yet", test: (p: PaperRow) => p.status !== "done" },
  full: { label: "Full text read", test: (p: PaperRow) => p.status === "done" && p.access === "full" },
  missing: { label: "Waiting for full text", test: (p: PaperRow) => p.status === "done" && p.access !== "full" },
  mine: { label: "Still to read myself", test: (p: PaperRow) => p.my_status !== "read" },
} satisfies Record<string, { label: string; test: (p: PaperRow) => boolean }>;
export type PaperFilter = keyof typeof PAPER_FILTERS;

export const MY_STATUS: Record<string, string> = { "": "Not set", "to-read": "To read", reading: "I am reading", read: "I have read" };
export const UNDERSTANDING: Record<string, string> = { "": "Not started", learning: "Learning it", confident: "Confident" };

type Known = { id: string; title: string; doi: string; input: string };
/** The same work already in the library: by DOI first, then by title or by the text it was added with. */
export function findPaper<T extends Known>(papers: Iterable<T>, wanted: { title?: string; doi?: string; input?: string }): T | undefined {
  const all = [...papers];
  const doi = wanted.doi?.toLowerCase();
  if (doi) {
    const hit = all.find((p) => p.doi.toLowerCase() === doi);
    if (hit) return hit;
  }
  // Two different DOIs mean two different works, even when the titles match.
  const open = all.filter((p) => !doi || !p.doi);
  const input = norm(wanted.input);
  return open.find((p) => (wanted.title && sameTitle(p.title, wanted.title)) || (input && (norm(p.input) === input || norm(p.title) === input)));
}

/** Papers by a followed person: one of the authors has the same last name and, where given, the same first initial. */
export function papersByPerson(name: string, papers: Iterable<PaperRow>): PaperRow[] {
  const words = norm(name).split(" ");
  const last = words[words.length - 1];
  if (!last) return [];
  const first = words.length > 1 ? words[0][0] : "";
  return [...papers].filter((p) =>
    strings(p.authors).some((author) => {
      const parts = norm(author).split(" ");
      if (!parts.includes(last)) return false;
      const others = parts.filter((w) => w !== last);
      return !first || !others.length || others.some((w) => w[0] === first);
    }),
  );
}

// ---------- theories ----------
export const sortTheories = (list: Iterable<TheoryRow>) =>
  [...list].sort((a, b) => a.sort_order - b.sort_order || a.name.localeCompare(b.name));

/** Groups in the order the guide gives them, then any other group in use. Only groups with a theory are shown. */
export function theoryGroups(theories: TheoryRow[], guide: GuideRow | null): string[] {
  const order = guide?.content.theoryGroups?.length ? guide.content.theoryGroups : DEFAULT_GROUPS;
  const used = new Set(theories.map((t) => t.role || "Other"));
  return [...new Set([...order, ...used])].filter((g) => used.has(g));
}

const theoryKeys = (t: TheoryRow) => [...(t.content?.match ?? []), t.name].map(norm).filter((k) => k.length > 4);

export function papersForTheory(t: TheoryRow, papers: Iterable<PaperRow>): PaperRow[] {
  const keys = theoryKeys(t);
  return [...papers].filter((p) => {
    const about = norm(
      [p.title, ...(p.summary?.theories ?? []).map((x) => x.name), ...(p.summary?.keyConcepts ?? []).map((x) => x.term)].join(" "),
    );
    return keys.some((k) => about.includes(k));
  });
}

export function theoryNamed(name: string, theories: TheoryRow[]): TheoryRow | undefined {
  const n = norm(name);
  if (n.length < 4) return undefined;
  return theories.find((t) => theoryKeys(t).some((k) => n.includes(k) || (k.length > 8 && k.includes(n))));
}

// ---------- guide ----------
/** A stable key for a reading path step, so ticks survive a guide refresh that keeps the title. */
export const pathKey = (title: string) => "k" + [...title].reduce((h, c) => (h * 31 + c.charCodeAt(0)) | 0, 0);

export function scanOverdue(profile: ProfileRow | null, now = Date.now()): boolean {
  if (!profile) return false;
  return !profile.last_scan || now - Date.parse(profile.last_scan) > profile.scan_days * 864e5;
}
