import { expect, test as base, type Page } from "@playwright/test";
import type { Json } from "../../src/lib/database.types";
import { newUser, removeUser, type TestUser } from "../local";
import { focus, guide, person, summary, theory } from "../sample";

export async function signIn(page: Page, user: TestUser, to = "/guide") {
  await page.goto(`/sign-in?next=${encodeURIComponent(to)}`);
  await page.getByLabel("Email").fill(user.email);
  await page.getByLabel("Password").fill(user.password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(to);
  await expect(page.locator("main h1").first()).toBeVisible();
}

/** Each test gets its own user, and the user's library is removed afterwards. */
export const test = base.extend<{ user: TestUser }>({
  user: async ({}, use) => {
    const user = await newUser("site");
    // eslint-disable-next-line react-hooks/rules-of-hooks
    await use(user);
    await removeUser(user);
  },
});
export { expect };

const ok = <T,>(r: { data: T; error: { message: string } | null }): NonNullable<T> => {
  if (r.error || !r.data) throw new Error(r.error?.message ?? "no data");
  return r.data as NonNullable<T>;
};

/** A filled library, as it looks after Claude has done some work. */
export async function fillLibrary({ client: db }: TestUser) {
  const json = (x: unknown) => x as NonNullable<Json>;
  const sources = [{ title: "An invented source", url: "https://example.org/source" }];
  // The site may already have made an area without a name for this user.
  const old = (await db.from("profiles").select("id").maybeSingle()).data;
  const area = ok(await (old ? db.from("profiles").update(focus).eq("id", old.id) : db.from("profiles").insert(focus)).select().single());
  ok(await db.from("guides").insert({ content: json(guide), sources }).select());
  const t = ok(await db.from("theories").insert({ slug: "shoreline-rhythm-theory", name: theory.name, role: theory.role, content: json(theory), status: "done", sources, written_at: new Date().toISOString() }).select().single());
  const full = ok(
    await db
      .from("papers")
      .insert({ title: summary.title, authors: summary.authors, year: summary.year, venue: summary.venue, doi: summary.doi, status: "done", access: "full", summary: json(summary), sources, full_text_url: summary.fullTextUrl, read_at: new Date().toISOString(),
        similar_papers: [{ title: "Harbour bells and market hours", authors: "Fennimore, K.", year: "2032", venue: "Invented Letters", url: "https://example.org/bells", relation: "builds on", why: "Same towns, later years." }] })
      .select()
      .single(),
  );
  const abstract = ok(
    await db
      .from("papers")
      .insert({ title: "Paywalled fog", authors: ["Marrowby, T."], year: "2030", status: "done", access: "abstract", access_note: "Only the abstract is open.", summary: json({ ...summary, title: "Paywalled fog", access: "abstract", theories: [], keyConcepts: [] }), read_at: new Date().toISOString() })
      .select()
      .single(),
  );
  const unread = ok(await db.from("papers").insert({ title: "Not read yet at all", input: "Not read yet at all" }).select().single());
  const r = ok(await db.from("researchers").insert({ name: person.name, affiliation: "Example University", note: "Founded the theory", status: "done", profile: json(person), sources, read_at: new Date().toISOString() }).select().single());
  const why = { relevance: summary.relevance, useInMyWork: summary.useInMyWork };
  ok(await db.from("paper_areas").insert([{ paper_id: full.id, relevance: why }, { paper_id: abstract.id, relevance: why }, { paper_id: unread.id }].map((x) => ({ area_id: area.id, relevance: null, ...x }))).select());
  ok(await db.from("researcher_areas").insert({ area_id: area.id, researcher_id: r.id, relevance: { relevance: person.howRelates, useInMyWork: [] } }).select());
  ok(await db.from("radar_items").insert([{ title: "A new horn", why: "New data.", url: "https://example.org/horn", year: "2033", authors: "Fennimore, K." }, { title: "A bad link", why: "", url: "javascript:alert(1)", year: "", authors: "" }]).select());
  ok(await db.from("notes").insert([{ target_type: "theory", target_id: t.id, text: "Compare with tides", author: "me" }, { target_type: "ask", target_id: null, text: "Q: Why fog?\n\nBecause of the horns.", author: "claude" }]).select());
  return { area, theory: t, full, abstract, unread, researcher: r };
}
