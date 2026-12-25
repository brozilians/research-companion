import { z } from "zod";

/**
 * The shape of everything Claude writes. Saved work is checked against these before it reaches the database,
 * and the pages take their types from here.
 */
const text = (max = 4000) => z.string().trim().max(max);
const opt = (max = 4000) => text(max).default("");
const need = (max = 4000) => text(max).min(1, "must not be empty");
const year = z.union([z.string(), z.number()]).transform(String).pipe(z.string().trim().max(40)).default("");
const list = <T extends z.ZodType>(item: T, max = 40) => z.array(item).max(max).default([]);
/** Only https links are ever kept. Anything else becomes empty. */
const link = z.string().trim().max(2000).default("").transform((u) => (isHttps(u) ? u : ""));

export function isHttps(value: unknown): value is string {
  if (typeof value !== "string") return false;
  try {
    return new URL(value).protocol === "https:";
  } catch {
    return false;
  }
}

export const sourcesSchema = list(z.object({ title: opt(500), url: link }), 30).transform((s) => s.filter((x) => x.url));
export type Source = z.infer<typeof sourcesSchema>[number];

export const accessSchema = z.enum(["full", "abstract", "none", "unknown"]);

export const summarySchema = z.object({
  title: need(1000),
  authors: list(text(300), 200),
  year,
  venue: opt(500),
  doi: opt(300),
  fullTextUrl: link,
  landingUrl: link,
  access: accessSchema,
  accessNote: opt(2000),
  paperType: need(200),
  tldr: need(4000),
  researchQuestion: opt(),
  context: opt(8000),
  theories: list(z.object({ name: need(300), howUsed: opt() })),
  hypotheses: list(text()),
  design: z
    .object({
      design: opt(),
      sample: opt(),
      measures: list(z.object({ construct: need(500), instrument: opt() }), 80),
      analysis: opt(),
    })
    .default({ design: "", sample: "", measures: [], analysis: "" }),
  findings: list(z.object({ finding: need(), evidence: opt() }), 80),
  contributions: list(text()),
  limitationsAuthors: list(text()),
  critique: z.array(need()).min(1, "needs at least one point of your own appraisal").max(40),
  evidenceStrength: z.enum(["strong", "moderate", "weak", "not applicable"]),
  evidenceNote: opt(),
  keyConcepts: list(z.object({ term: need(300), definition: opt() }), 80),
  relevance: need(8000),
  useInMyWork: list(text()),
  openQuestions: list(text()),
  keyReferences: list(z.object({ title: need(1000), authors: opt(1000), year, why: opt() })),
  apa: opt(2000),
  confidence: z.enum(["high", "medium", "low"]),
});
export type Summary = z.infer<typeof summarySchema>;

export const similarSchema = z
  .array(
    z.object({
      title: need(1000),
      authors: opt(1000),
      year,
      venue: opt(500),
      url: link,
      relation: opt(100),
      why: opt(2000),
    }),
  )
  .min(1, "needs at least one paper")
  .max(10);
export type Similar = z.infer<typeof similarSchema>[number];

export const theorySchema = z.object({
  name: need(300),
  role: opt(200),
  originators: opt(500),
  year,
  cite: opt(2000),
  short: need(2000),
  plain: need(10000),
  example: opt(6000),
  core: need(30000),
  propositions: list(text()),
  constructs: list(z.object({ term: need(300), def: opt() }), 80),
  mechanism: list(text()),
  measures: list(z.object({ name: need(500), what: opt() })),
  evidence: list(z.object({ claim: need(), source: opt(1000) })),
  boundary: list(text()),
  critique: z.array(need()).min(1, "needs at least one critique").max(40),
  related: list(z.object({ id: opt(100), name: need(300), relation: opt() })),
  glance: z
    .object({ predicts: opt(), timescale: opt(500), level: opt(500) })
    .default({ predicts: "", timescale: "", level: "" }),
  forYou: z
    .object({
      place: opt(8000),
      rqs: list(z.object({ rq: need(1000), how: opt() })),
      hypotheses: list(text()),
      pitfalls: list(text()),
    })
    .default({ place: "", rqs: [], hypotheses: [], pitfalls: [] }),
  readings: list(z.object({ level: opt(100), apa: need(2000), why: opt() })),
  match: list(text(200)),
});
export type Theory = z.infer<typeof theorySchema>;

export const profileSchema = z.object({
  name: opt(300),
  position: opt(500),
  homepage: link,
  bio: need(6000),
  trajectory: opt(12000),
  areas: list(text(300)),
  keyContributions: list(z.object({ contribution: need(1000), explanation: opt() })),
  theories: list(z.object({ name: need(300), role: opt(100) })),
  methods: list(text()),
  keyWorks: list(z.object({ title: need(1000), year, venue: opt(500), why: opt(), apa: opt(2000) })),
  recentWork: list(z.object({ title: need(1000), year, venue: opt(500), gist: opt() })),
  collaborators: list(text(300)),
  critiques: list(text()),
  howRelates: opt(8000),
  readingOrder: list(z.object({ title: need(1000), why: opt() })),
  confidence: z.enum(["high", "medium", "low"]),
});
export type PersonProfile = z.infer<typeof profileSchema>;

export const guideSchema = z.object({
  overview: need(30000),
  history: list(z.object({ year, event: need() })),
  keyPapers: list(
    z.object({ title: need(1000), authors: opt(1000), year, venue: opt(500), type: opt(100), why: opt() }),
    60,
  ),
  researchers: list(z.object({ name: need(300), affiliation: opt(500), why: opt() })),
  methods: list(z.object({ name: need(300), what: opt(), when: opt(), pitfalls: opt(), example: opt() })),
  debates: list(
    z.object({
      question: need(2000),
      positions: opt(),
      sides: list(z.object({ view: need(2000), support: opt() }), 10),
      evidence: opt(),
      stance: opt(),
    }),
  ),
  glossary: list(z.object({ term: need(300), def: opt() }), 200),
  readingPath: list(z.object({ title: need(1000), why: opt() })),
  theoryGroups: list(text(200), 8),
  newTheories: list(z.object({ name: need(300), group: opt(200), why: opt() }), 20),
});
export type Guide = z.infer<typeof guideSchema>;

export const newResearchSchema = z
  .array(
    z.object({
      title: need(1000),
      authors: opt(2000),
      year,
      venue: opt(500),
      date: opt(100),
      url: link,
      why: opt(5000),
    }),
  )
  .max(20);

export const focusSchema = z.object({
  name: text(300).min(1),
  summary: text(10000).min(1),
  areas: list(text(1000), 50),
  questions: list(text(1000), 50),
  keywords: list(text(200), 100),
  exclude: opt(5000),
  scan_days: z.number().int().min(1).max(90).default(7),
});
