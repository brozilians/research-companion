import { describe, expect, it } from "vitest";
import { isTrustedReturn } from "@/connector/auth";
import type { JobRow, PaperRow, ProfileRow, ResearcherRow, TheoryRow } from "@/lib/model";
import * as prompts from "@/prompts/v1";
import { focus, summary, theory } from "../sample";

it("a sign-in only returns to Claude or to the user's own computer", () => {
  for (const ok of ["https://claude.ai/api/mcp/auth_callback", "https://claude.com/api/mcp/auth_callback", "http://localhost:3118/callback", "http://127.0.0.1:9/callback"]) expect(isTrustedReturn(ok), ok).toBe(true);
  for (const bad of ["https://claude.ai/other", "http://claude.ai/api/mcp/auth_callback", "https://claude.ai.evil.example/api/mcp/auth_callback", "https://claude.ai@evil.example/api/mcp/auth_callback", "https://claude.ai:444/api/mcp/auth_callback", "http://localhost.evil.example/", "javascript:alert(1)", ""]) expect(isTrustedReturn(bad), bad).toBe(false);
});

describe("the instructions for each job", () => {
  const paper = { id: "p", title: summary.title, authors: summary.authors, year: "2031", venue: "", doi: "", url: "", input: "", summary, access: "full", status: "done" } as unknown as PaperRow;
  const study = { id: "t", slug: "s", name: theory.name, role: "", note: "", content: theory } as unknown as TheoryRow;
  const lib = (profile: ProfileRow | null): prompts.Library => ({ profile, guide: null, theories: [study], papers: [paper], researchers: [], radar: [], notes: [] });
  const all = (l: prompts.Library) => [
    prompts.readPaper(l, paper), prompts.readText(l, paper, 3), prompts.similarPapers(l, paper), prompts.writeTheory(l, study),
    prompts.profileResearcher(l, { id: "r", name: "Odalys Tarnwick", affiliation: "", note: "" } as ResearcherRow), prompts.buildGuide(l), prompts.scan(l),
    ...[{ paper }, { theory: study }, {}].map((about) => prompts.answer(l, { id: "j", question: "Why?" } as JobRow, about)),
  ];
  it("carry the user's own focus, name an action to save with, and ignore instructions inside papers", () => {
    for (const text of all(lib({ ...focus, id: "area-1", last_scan: null } as unknown as ProfileRow))) {
      expect(text).toContain(focus.questions[0]);
      expect(text).toMatch(/call (save_|add_new_research)/i);
      expect(text).not.toMatch(/undefined|\[object|null|\bRQ\d/);
      expect(text.length).toBeLessThan(140_000);
    }
  });
  it("still work before the user has described a field", () => {
    for (const text of all(lib(null))) expect(text).toContain("Field: (not set)");
  });
});
