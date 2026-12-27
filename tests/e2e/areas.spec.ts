import { focus, guide, person, summary, theory } from "../sample";
import { connectClaude } from "./connect";
import { expect, fillLibrary, signIn, test } from "./helpers";

const SECOND = { name: "Bridges and river trade", summary: "How bridges moved the trade of river towns." };

test("make a second area, share a paper, archive, and delete with a download", async ({ page, user }) => {
  const made = await fillLibrary(user);
  const db = user.client;
  await signIn(page, user, "/areas");
  const menu = page.getByLabel("Research area", { exact: true });
  const card = (name: string) => page.getByRole("region", { name });

  // The name of another area is refused, and nothing typed is lost.
  await page.getByRole("button", { name: "New area" }).click();
  await page.getByLabel("Field or project name").fill(focus.name.toUpperCase());
  await page.getByLabel("What you study").fill(SECOND.summary);
  await page.getByRole("button", { name: "Create area" }).click();
  await expect(page.getByText("You already have a research area with this name.")).toBeVisible();
  await page.getByLabel("Field or project name").fill(SECOND.name);
  await page.getByRole("button", { name: "Create area" }).click();
  await expect(page).toHaveURL("/guide");
  await expect(page.getByRole("heading", { level: 1, name: SECOND.name })).toBeVisible();
  await expect(menu.locator("option:checked")).toHaveText(SECOND.name);
  await expect(page.getByRole("button", { name: "Build the expert guide" })).toBeVisible();

  // The new area starts empty.
  for (const path of ["/papers", "/researchers", "/theories", "/new-research", "/notes"]) {
    await page.goto(path);
    await expect(page.locator("main h1")).toBeVisible();
    await expect(page.getByText(/Fog and the working day|Odalys|Shoreline|A new horn|Compare with tides/).filter({ visible: true })).toHaveCount(0);
  }

  // A paper that is already known is shared, not read again. Only its meaning here is asked for.
  await page.goto("/papers");
  await page.getByText(/^Add from your other areas · 3/).click();
  await page.locator(".item", { hasText: summary.title }).getByRole("button", { name: "Add to this area" }).click();
  await page.locator(".tabs + .list").getByRole("link", { name: summary.title }).click();
  await expect(page.locator(".tldr")).toContainText("Fog signals set the rhythm");
  await expect(page.locator("main .prompt").first()).toContainText("Explain why the waiting items");
  await page.getByText("Why it matters for your other areas").click();
  await expect(page.locator("details", { hasText: "Why it matters for your other areas" })).toContainText(summary.relevance);
  const { data: second } = await db.from("profiles").select("id").eq("name", SECOND.name).single();
  expect((await db.from("jobs").select("kind, area_id, target_id")).data).toEqual([{ kind: "relate", area_id: second!.id, target_id: made.full.id }]);

  // Notes stay in the area where they were written, and a draft does not move along.
  await page.getByLabel("Your note", { exact: true }).fill("Only about bridges");
  await page.getByRole("button", { name: "Save note" }).click();
  await expect(page.locator(".cmt")).toHaveCount(1);
  await page.getByLabel("Your note", { exact: true }).fill("An unfinished thought");
  await menu.selectOption({ label: focus.name });
  await expect(page).toHaveURL("/papers");
  await page.getByRole("link", { name: summary.title }).click();
  await expect(page.getByText(summary.relevance).first()).toBeVisible();
  await expect(page.locator(".cmt")).toHaveCount(0);
  await expect(page.getByLabel("Your note", { exact: true })).toHaveValue("");

  // The choice is remembered. A page of an item in another area says where it is.
  await page.reload();
  await expect(menu.locator("option:checked")).toHaveText(focus.name);
  await menu.selectOption({ label: SECOND.name });
  await page.goto(`/papers/${made.abstract.id}`);
  await expect(page.getByText(`This is not in the area “${SECOND.name}”.`)).toBeVisible();
  await page.goto(`/theories/${made.theory.slug}`);
  await page.getByRole("button", { name: `Go to ${focus.name}` }).click();
  await expect(page.getByRole("heading", { level: 1, name: theory.name })).toBeVisible();

  // Archive and bring back.
  await page.goto("/areas");
  await card(SECOND.name).getByRole("button", { name: "Archive" }).click();
  await expect(page.getByRole("heading", { name: "Archived" })).toBeVisible();
  await expect(menu.locator("option")).toHaveCount(1);
  await expect(card(focus.name).getByRole("button", { name: "Archive" })).toHaveCount(0);
  await card(SECOND.name).getByRole("button", { name: "Bring back" }).click();
  await expect(menu.locator("option")).toHaveCount(2);

  // Edit.
  await card(SECOND.name).getByRole("button", { name: "Edit" }).click();
  await page.getByLabel("Research questions").fill("Who paid the toll?");
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByText("Area saved.")).toBeVisible();
  expect((await db.from("profiles").select("questions").eq("id", second!.id).single()).data).toEqual({ questions: ["Who paid the toll?"] });

  // Delete the first area. The shared paper stays, the rest goes.
  const first = card(focus.name);
  await first.getByRole("button", { name: "Delete" }).click();
  await expect(first).toContainText("2 papers and 1 researcher that are only in this area");
  await expect(first).toContainText("Kept, because they are also in another area: 1 paper.");
  const download = page.waitForEvent("download");
  await first.getByRole("button", { name: "Download this area first" }).click();
  const file = JSON.parse((await (await (await download).createReadStream()).toArray()).join(""));
  expect([file.area.name, file.papers.length, file.theories.length, file.notes.length]).toEqual([focus.name, 3, 1, 2]);
  const erase = first.getByRole("button", { name: "Delete this area for good" });
  await expect(erase).toBeDisabled();
  await page.getByLabel("To delete it, type its name").fill(focus.name);
  await erase.click();
  await expect(page.getByText(`“${focus.name}” was deleted.`)).toBeVisible();
  await expect(menu.locator("option:checked")).toHaveText(SECOND.name);
  expect((await db.from("papers").select("title")).data).toEqual([{ title: summary.title }]);
  expect((await db.from("researchers").select("id")).data).toEqual([]);
  expect((await db.from("theories").select("id")).data).toEqual([]);
  expect((await db.from("notes").select("text")).data).toEqual([{ text: "Only about bridges" }]);

  // The last area can go too. The site then starts from the beginning.
  await card(SECOND.name).getByRole("button", { name: "Delete" }).click();
  await page.getByLabel("To delete it, type its name").fill(SECOND.name);
  await page.getByRole("button", { name: "Delete this area for good" }).click();
  await expect(page.getByText("No area yet.")).toBeVisible();
  expect((await db.from("papers").select("id")).data).toEqual([]);
  await page.goto("/guide");
  await expect(page.getByLabel("Field or project name")).toBeVisible();
});

test("Claude works for the right area, and asks when it is not clear", async ({ page, user, browser }) => {
  const made = await fillLibrary(user);
  const db = user.client;
  const { data: second } = await db.from("profiles").insert(SECOND).select().single();
  const claude = await connectClaude(await (await browser.newContext()).newPage(), user);
  const areas = JSON.parse((await claude.call("get_focus")).text).research_areas;
  expect(areas.map((a: { field: string }) => a.field)).toEqual([focus.name, SECOND.name]);

  // Nothing is saved while the area is unclear.
  for (const [name, args] of [
    ["save_guide", { guide }],
    ["add_new_research", { items: [{ title: "x" }] }],
    ["add_papers", { papers: [{ title: "x" }] }],
    ["save_note", { text: "x" }],
  ] as const) {
    const r = await claude.call(name, args);
    expect(r.refused, name).toBe(true);
    expect(r.text, name).toContain(second!.id);
  }
  expect((await db.from("papers").select("id")).data).toHaveLength(3);

  // Guides for both areas at once: each goes where the instructions say.
  await db.from("jobs").insert([{ kind: "build_guide", area_id: made.area.id }, { kind: "build_guide", area_id: second!.id }]);
  const waiting = JSON.parse((await claude.call("list_jobs")).text).waiting;
  expect(waiting.map((j: { research_area: string }) => j.research_area).sort()).toEqual([SECOND.name, focus.name].sort());
  const job = waiting.find((j: { research_area: string }) => j.research_area === SECOND.name);
  const text = (await claude.call("start_job", { job_id: job.job_id })).text;
  expect(text).toContain(SECOND.summary);
  expect(text).not.toContain(focus.name);
  expect(text).not.toContain("Paywalled fog");
  const area_id = text.match(/"area_id": "([0-9a-f-]{36})"/)![1];
  expect(area_id).toBe(second!.id);
  await claude.call("save_guide", { area_id, guide: { ...guide, overview: "Bridges came first." } });
  const guides = (await db.from("guides").select("area_id, is_previous")).data;
  expect(guides).toHaveLength(2);
  expect(guides!.every((g) => !g.is_previous)).toBe(true);
  expect((await db.from("jobs").select("area_id").eq("status", "waiting")).data).toEqual([{ area_id: made.area.id }]);
  await db.from("jobs").delete().eq("status", "waiting");

  // A known paper and person get a meaning for the second area without being read again.
  const added = await claude.call("add_papers", { area_id: second!.id, papers: [{ title: summary.title, doi: summary.doi }], queue_reading: true });
  expect(added.text).toContain("now also in this research area");
  await db.from("researcher_areas").insert({ area_id: second!.id, researcher_id: made.researcher.id });
  await db.from("jobs").insert({ kind: "relate", area_id: second!.id, target_type: "researcher", target_id: made.researcher.id });
  await signIn(page, user, `/papers/${made.full.id}`);
  await page.getByLabel("Research area", { exact: true }).selectOption({ label: SECOND.name });
  await page.goto(`/papers/${made.full.id}`);
  for (const j of JSON.parse((await claude.call("list_jobs")).text).waiting) {
    expect(j).toMatchObject({ kind: "relate", research_area: SECOND.name });
    const start = (await claude.call("start_job", { job_id: j.job_id })).text;
    expect(start).toContain(SECOND.summary);
    expect(start).not.toContain(summary.relevance);
    expect((await claude.call("save_note", { job_id: j.job_id, text: `Bridges need fog horns: ${j.about}` })).refused).toBe(false);
  }
  await expect(page.locator(".sec.note")).toContainText(`Bridges need fog horns: ${summary.title}`);
  await page.goto(`/researchers/${made.researcher.id}`);
  await expect(page.locator(".sec.note")).toContainText(`Bridges need fog horns: ${person.name}`);
  await page.getByLabel("Research area", { exact: true }).selectOption({ label: focus.name });
  await page.goto(`/researchers/${made.researcher.id}`);
  await expect(page.locator(".sec.note")).toContainText(person.howRelates);

  // A paper that is new in both areas is read once, and then only the other area still needs its meaning.
  await db.from("paper_areas").insert({ area_id: second!.id, paper_id: made.unread.id });
  await db.from("jobs").insert({ kind: "read_paper", area_id: made.area.id, target_type: "paper", target_id: made.unread.id });
  await claude.call("save_paper_summary", { paper_id: made.unread.id, read_from: "web", summary: { ...summary, doi: "", title: "Read once", relevance: "For the first area." } });
  const links = (await db.from("paper_areas").select("area_id, relevance").eq("paper_id", made.unread.id)).data!;
  expect(links.find((l) => l.area_id === made.area.id)!.relevance).toMatchObject({ relevance: "For the first area." });
  expect(links.find((l) => l.area_id === second!.id)!.relevance).toBeNull();
  expect((await db.from("jobs").select("kind, area_id").eq("status", "waiting")).data).toEqual([{ kind: "relate", area_id: second!.id }]);
  // The site shows this job too, while the user looks at the first area.
  await page.getByRole("button", { name: "Show" }).click();
  await expect(page.locator(".queue li")).toContainText(`Explain why it matters: Read once (${SECOND.name})`);
});
