import type { PaperRow } from "@/lib/model";

/** One paper as plain text. */
export function paperAsText(p: PaperRow): string {
  const s = p.summary ?? {};
  const d = s.design;
  const block = <T,>(title: string, items: T[] | undefined, line: (x: T) => string) =>
    items?.length ? `\n${title}\n${items.map((x) => `- ${line(x)}`).join("\n")}\n` : "";
  const plain = (x: string) => x;
  return [
    `${p.title}\n${p.authors.join(", ")} (${p.year}). ${p.venue}\n`,
    `Access: ${p.access ?? "not read"}${p.access_note ? ` - ${p.access_note}` : ""}\n\nTL;DR: ${s.tldr ?? ""}\n`,
    `\nResearch question: ${s.researchQuestion ?? ""}\n\nContext: ${s.context ?? ""}\n`,
    block("Theory", s.theories, (t) => `${t.name}: ${t.howUsed}`),
    block("Hypotheses", s.hypotheses, plain),
    `\nMethod: ${d?.design ?? ""}. Sample: ${d?.sample ?? ""}. Analysis: ${d?.analysis ?? ""}\n`,
    block("Measures", d?.measures, (m) => `${m.construct}: ${m.instrument}`),
    block("Findings", s.findings, (f) => f.finding + (f.evidence ? ` (${f.evidence})` : "")),
    block("Contributions", s.contributions, plain),
    block("Limitations (authors)", s.limitationsAuthors, plain),
    block("Critical appraisal", s.critique, plain),
    `\nEvidence strength: ${s.evidenceStrength ?? ""}. ${s.evidenceNote ?? ""}\n\nFor my research: ${s.relevance ?? ""}\n`,
    block("How to use it", s.useInMyWork, plain),
    block("Open questions", s.openQuestions, plain),
    `\nReference: ${s.apa ?? ""}\n`,
  ].join("");
}

/** The whole library as a table to paste into a spreadsheet. */
export function libraryAsTable(papers: Iterable<PaperRow>): string {
  const cell = (value: unknown) => {
    const flat = String(value ?? "").replace(/[\t\n\r]+/g, " ");
    // A leading = + - or @ would make a spreadsheet run the text as a formula.
    return /^[=+\-@]/.test(flat) ? `'${flat}` : flat;
  };
  const rows: unknown[][] = [["Title", "Authors", "Year", "Venue", "DOI", "Access", "Summary", "Design", "Evidence strength", "Relevance", "My status"]];
  for (const p of papers) {
    const s = p.summary;
    rows.push([p.title, p.authors.join("; "), p.year, p.venue, p.doi, p.status === "done" ? p.access : "not read", s?.tldr, s?.design?.design, s?.evidenceStrength, s?.relevance, p.my_status]);
  }
  return rows.map((r) => r.map(cell).join("\t")).join("\n");
}
