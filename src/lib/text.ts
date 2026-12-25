/** Small text helpers shared by the site and the connector. */

/** For comparing titles and names: no accents, no punctuation, lower case, in any script. */
export const norm = (s: unknown) =>
  String(s ?? "")
    .normalize("NFKD")
    .replace(/\p{M}+/gu, "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();

export const authorLine = (authors: string[]) =>
  authors.length > 3 ? `${authors.slice(0, 2).join(", ")} et al.` : authors.join(", ");

export const strings = (value: unknown): string[] =>
  Array.isArray(value) ? value.filter((x): x is string => typeof x === "string") : [];

/** Finds a DOI in a link or a reference and writes it in one standard form. */
export function findDoi(value: unknown): string {
  let s = String(value ?? "");
  try {
    s = decodeURIComponent(s);
  } catch {
    // Not an encoded link. Use it as it is.
  }
  const hit = s.match(/\b10\.\d{4,9}\/[^\s"<>]+/)?.[0] ?? "";
  let doi = hit.replace(/[?#].*$/, "").replace(/[.,;:'\]}]+$/, "");
  // A closing bracket belongs to the DOI only if it was opened inside it.
  while (doi.endsWith(")") && doi.split(")").length > doi.split("(").length) doi = doi.slice(0, -1).replace(/[.,;:]+$/, "");
  return doi.toLowerCase();
}

/** Same title, or one is the start of the other when both are long enough to be sure. */
export function sameTitle(a: unknown, b: unknown): boolean {
  const x = norm(a);
  const y = norm(b);
  if (!x || !y) return false;
  return x === y || (Math.min(x.length, y.length) >= 20 && (x.startsWith(y) || y.startsWith(x)));
}

/** The title inside an APA reference, or the reference itself when it has another form. */
export function titleFromApa(apa: string): string {
  return apa.match(/\(\d{4}[a-z]?(?:, [^)]*)?\)\.\s*(.+?)[.?!](?:\s|$)/)?.[1] ?? apa.slice(0, 120);
}

export function initials(name: string): string {
  const words = name.split(/\s+/).filter(Boolean);
  const first = words.find((w) => /^\p{Lu}/u.test(w))?.[0] ?? words[0]?.[0] ?? "?";
  return words.length > 1 ? first + words[words.length - 1][0] : first;
}

export const slugify = (name: string) => norm(name).replace(/ /g, "-").slice(0, 60) || "theory";

export const paragraphs = (s: string | undefined) => (s ?? "").split(/\n+/).filter((p) => p.trim());

export const countWords = (s: string) => s.split(/\s+/).filter(Boolean).length;

export const formatDate = (t: string | null | undefined) =>
  t ? new Date(t).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" }) : "";

export const PART_SIZE = 100_000;
export const MAX_PARTS = 20;
/** Leaves room for parts that end a little early, at a line break. */
export const MAX_TEXT = PART_SIZE * (MAX_PARTS - 2);
export const MIN_WORDS = 300;

/** Splits long text into parts, at a line or word break where there is one. Nothing is lost between parts. */
export function splitText(input: string, size = PART_SIZE): string[] {
  const parts: string[] = [];
  let rest = input;
  while (rest.length > size) {
    let cut = rest.lastIndexOf("\n", size - 1) + 1;
    if (cut < size * 0.9) cut = rest.lastIndexOf(" ", size - 1) + 1;
    if (cut < size * 0.9) cut = /[\uD800-\uDBFF]/.test(rest[size - 1]) ? size - 1 : size;
    parts.push(rest.slice(0, cut));
    rest = rest.slice(cut);
  }
  if (rest) parts.push(rest);
  return parts;
}

/** Removes characters that a database cannot store. */
export const cleanText = (s: string) => s.replaceAll("\u0000", "").replace(/[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/g, "\uFFFD");
