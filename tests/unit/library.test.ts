import { describe, expect, it } from "vitest";
import { libraryAsTable } from "@/lib/export";
import { claudeLink, promptFor } from "@/lib/jobs";
import { findPaper, papersByPerson, papersInArea, pathKey, scanOverdue, type PaperLink, type PaperRow, type ProfileRow } from "@/lib/model";
import { cleanText, findDoi, initials, norm, sameTitle, splitText, titleFromApa } from "@/lib/text";
import { guideSchema, profileSchema, similarSchema, sourcesSchema, summarySchema, theorySchema } from "@/schemas";
import { guide, person, summary, theory } from "../sample";

const paper = (p: Partial<PaperRow>) => ({ id: "x", title: "", doi: "", input: "", authors: [], ...p }) as PaperRow;

describe("finding the same paper", () => {
  it("reads a DOI from links and references", () => {
    expect(findDoi("https://doi.org/10.1000/ABC.123")).toBe("10.1000/abc.123");
    expect(findDoi("Author (2020). Title. doi:10.1000/xyz(12)3-4.")).toBe("10.1000/xyz(12)3-4");
    expect(findDoi("(see 10.1000/xyz123)")).toBe("10.1000/xyz123");
    expect(findDoi("https://example.org/doi/full/10.1000/xyz123?src=1#sec")).toBe("10.1000/xyz123");
    expect(findDoi("https://doi.org/10.1002%2Fabc")).toBe("10.1002/abc");
    expect(findDoi("no identifier here")).toBe("");
  });
  it("uses the DOI first, then the title", () => {
    const a = paper({ id: "a", title: "Same title for two works", doi: "10.1000/a" });
    const b = paper({ id: "b", title: "A long title about harbours and fog", input: "tarnwick harbours" });
    expect(findPaper([a, b], { doi: "10.1000/A" })?.id).toBe("a");
    expect(findPaper([a, b], { title: "Same title for two works", doi: "10.1000/other" })).toBeUndefined();
    expect(findPaper([a, b], { title: "Same Title, for two works!" })?.id).toBe("a");
    expect(findPaper([a, b], { title: "A long title about harbours and fog: a subtitle", doi: "10.1000/new" })?.id).toBe("b");
    expect(findPaper([a, b], { input: "Tarnwick – Harbours" })?.id).toBe("b");
    expect(findPaper([a, b], { input: "" })).toBeUndefined();
  });
  it("compares titles in any script and does not match short ones loosely", () => {
    expect(norm("Café  Études!")).toBe("cafe etudes");
    expect(sameTitle("霧笛と港町", "霧笛と港町")).toBe(true);
    expect(sameTitle("霧笛", "港町")).toBe(false);
    expect(sameTitle("Fog", "Fog and work")).toBe(false);
    expect(sameTitle("!!", "??")).toBe(false);
  });
});

describe("matching people", () => {
  it("needs the last name and, where given, the same initial", () => {
    const list = [paper({ id: "1", authors: ["Tarnwick, O."] }), paper({ id: "2", authors: ["Tarnwick, B."] }), paper({ id: "3", authors: ["Odalys Tarnwick"] }), paper({ id: "4", authors: ["Bellmoor, S."] })];
    expect(papersByPerson("Odalys Tarnwick", list).map((p) => p.id)).toEqual(["1", "3"]);
  });
  it("makes initials", () => expect([initials("Odalys van Tarnwick"), initials("Cher"), initials("")]).toEqual(["OT", "C", "?"]));
});

describe("long text", () => {
  it("is split without losing anything", () => {
    const text = Array.from({ length: 60000 }, (_, i) => `word${i}${i % 40 ? " " : "\n"}`).join("");
    const parts = splitText(text);
    expect(parts.length).toBeGreaterThan(4);
    expect(parts.every((p) => p.length <= 100_000 && p.length >= 1)).toBe(true);
    expect(parts.join("")).toBe(text);
    expect(parts[0].endsWith("\n")).toBe(true);
  });
  it("never cuts a character in half", () => {
    const text = "a" + "😀".repeat(50);
    const parts = splitText(text, 10);
    expect(parts.join("")).toBe(text);
    expect(parts.every((p) => p === cleanText(p))).toBe(true);
  });
  it("drops characters the database refuses", () => expect(cleanText("a\u0000b\uD800c😀")).toBe("ab\uFFFDc😀"));
});

describe("what Claude writes", () => {
  it("accepts complete work", () => {
    expect(summarySchema.parse(summary)).toEqual(summary);
    expect(theorySchema.parse(theory)).toEqual(theory);
    expect(profileSchema.parse(person)).toEqual(person);
    expect(guideSchema.parse(guide)).toEqual(guide);
  });
  it("refuses work without the essentials", () => {
    expect(summarySchema.safeParse({ ...summary, tldr: " " }).success).toBe(false);
    expect(summarySchema.safeParse({ ...summary, access: "mostly" }).success).toBe(false);
    expect(summarySchema.safeParse({ ...summary, critique: [] }).success).toBe(false);
    expect(summarySchema.safeParse({ ...summary, tldr: "x".repeat(5000) }).success).toBe(false);
    expect(similarSchema.safeParse([]).success).toBe(false);
  });
  it("keeps only https links", () => {
    const s = summarySchema.parse({ ...summary, fullTextUrl: "javascript:alert(1)", landingUrl: "http://example.org" });
    expect([s.fullTextUrl, s.landingUrl]).toEqual(["", ""]);
    expect(sourcesSchema.parse([{ title: "a", url: "data:text/html,x" }, { title: "b", url: "https://example.org" }])).toEqual([{ title: "b", url: "https://example.org" }]);
  });
  it("accepts a year written as a number", () => expect(summarySchema.parse({ ...summary, year: 2031 }).year).toBe("2031"));
});

it("copies the library as a table that a spreadsheet will not run", () => {
  const table = libraryAsTable([paper({ title: "=HYPERLINK(1)", authors: ["A", "B"], venue: "x\ty", status: "new" })]);
  const [head, row] = table.split("\n");
  expect(head.split("\t")).toHaveLength(11);
  expect(row.split("\t").slice(0, 6)).toEqual(["'=HYPERLINK(1)", "A; B", "", "x y", "", "not read"]);
});

it("reminds about a scan only when one is due", () => {
  const now = Date.parse("2031-01-20T00:00:00Z");
  const p = (last_scan: string | null) => ({ scan_days: 7, last_scan }) as ProfileRow;
  expect([scanOverdue(null, now), scanOverdue(p(null), now), scanOverdue(p("2031-01-15T00:00:00Z"), now), scanOverdue(p("2031-01-10T00:00:00Z"), now)]).toEqual([false, true, false, true]);
});

it("offers one prompt for one kind of work and a general one for a mix", () => {
  expect(promptFor(["read_paper", "read_text"])).toBe("Read my waiting papers and save the summaries.");
  expect(promptFor(["read_paper", "scan"])).toContain("all the jobs");
  expect(new URL(claudeLink("Read & save?")).searchParams.get("q")).toBe("Read & save?");
});

it("finds the title in an APA reference", () => {
  expect(titleFromApa(summary.apa)).toBe("Fog and the working day in three harbours");
  expect(pathKey("a")).toBe(pathKey("a"));
});

it("shows a paper in its own areas, with the relevance written for the area", () => {
  const p = (id: string) => paper({ id, summary: { tldr: "t", relevance: "from the last reading" } });
  const link = (area_id: string, paper_id: string, relevance = "") => ({ area_id, paper_id, relevance: relevance ? { relevance, useInMyWork: [] } : null }) as unknown as PaperLink;
  const links = [link("A", "1", "for A"), link("B", "1"), link("B", "2", "for B")];
  const show = (area: string) => papersInArea([p("1"), p("2"), p("3")], links, area).map((x) => [x.id, x.summary?.relevance]);
  // Number 3 is in no area at all. It shows everywhere, so it cannot get lost.
  expect(show("A")).toEqual([["1", "for A"], ["3", "from the last reading"]]);
  expect(show("B")).toEqual([["1", ""], ["2", "for B"], ["3", "from the last reading"]]);
});
