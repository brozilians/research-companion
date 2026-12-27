import { PDFDocument, StandardFonts } from "pdf-lib";
import { admin } from "../local";
import { focus, summary, theory } from "../sample";
import { expect, fillLibrary, signIn, test } from "./helpers";

test.use({ permissions: ["clipboard-read", "clipboard-write"] });
const clipboard = (page: import("@playwright/test").Page) => page.evaluate(() => navigator.clipboard.readText());

test("research focus, then the guide request with a prompt to copy", async ({ page, user }) => {
  await signIn(page, user);
  await expect(page.getByLabel("Remind me to scan")).toHaveValue("7");
  await page.getByLabel("Field or project name").fill(focus.name);
  await page.getByLabel("What you study").fill(focus.summary);
  await page.getByLabel("Topics you want to master").fill(focus.areas.join("\n"));
  await page.getByLabel("Research questions").fill(focus.questions.join("\n"));
  await page.getByLabel("Search keywords").fill("fog signal, soundscape");
  await page.getByLabel("Out of scope").fill(focus.exclude);
  await page.getByLabel("Remind me to scan").fill("14");
  await page.getByRole("button", { name: "Save focus" }).click();
  await expect(page.getByText("Focus saved. Next: build the expert guide.")).toBeVisible();
  await expect(page.getByRole("heading", { level: 1, name: focus.name })).toBeVisible();

  await page.getByRole("button", { name: "Build the expert guide" }).click();
  const box = page.locator("main .prompt");
  await expect(box).toContainText("Build my field guide");
  const open = box.getByRole("link", { name: "Open in Claude" });
  await expect(open).toHaveAttribute("href", "https://claude.ai/new?q=Build%20my%20field%20guide%20and%20save%20it%20to%20my%20research%20library.");
  await box.getByRole("button", { name: "Copy prompt" }).click();
  expect(await clipboard(page)).toBe("Build my field guide and save it to my research library.");

  await page.reload();
  await expect(page.locator("main .prompt")).toBeVisible();
  const { data } = await user.client.from("profiles").select("*").single();
  expect(data).toMatchObject(focus);
  const jobs = await user.client.from("jobs").select("kind, status");
  expect(jobs.data).toEqual([{ kind: "build_guide", status: "waiting" }]);
});

test("guide tabs, reading path ticks, notes and statuses on a second device", async ({ page, user, browser }) => {
  const made = await fillLibrary(user);
  await signIn(page, user);
  await expect(page.locator(".stats")).toContainText("0/1");
  await expect(page.getByText("Give Claude the full text of 1 paper")).toBeVisible();
  await expect(page.getByText("How the field developed")).toBeVisible();
  await expect(page.locator(".flow").getByRole("link", { name: theory.name })).toBeVisible();

  const other = await (await browser.newContext()).newPage();
  await signIn(other, user);
  await other.getByRole("button", { name: "Reading path" }).click();

  await page.getByRole("button", { name: "Reading path" }).click();
  await page.getByRole("button", { name: "Mark as read: Rhythms of the shore" }).click();
  await expect(page.getByText("1 of 2 done")).toBeVisible();
  // The second device shows it without a reload.
  await expect(other.getByText("1 of 2 done")).toBeVisible();

  for (const [tab, text] of [
    ["Key papers", "Bells before horns"],
    ["People", "Founded the main theory."],
    ["Methods", "Gaps in the record."],
    ["Debates", "Both, depending on the town."],
  ]) {
    await page.getByRole("button", { name: tab }).click();
    await expect(page.getByText(text).first()).toBeVisible();
  }
  await page.getByRole("button", { name: "Glossary" }).click();
  await expect(page.getByRole("link", { name: theory.name }).last()).toBeAttached();
  await page.getByLabel("Filter terms").fill("deep");
  await expect(page.locator("tbody tr")).toHaveCount(1);
  await expect(page.locator("tbody")).toContainText("Diaphone");

  await page.goto(`/papers/${made.full.id}`);
  await page.getByLabel("My reading status").selectOption("read");
  await page.getByLabel("Your note", { exact: true }).fill("Check the harbour log <b>not bold</b>");
  await page.getByRole("button", { name: "Save note" }).click();
  await expect(page.locator(".cmt")).toContainText("<b>not bold</b>");
  await page.reload();
  await expect(page.getByLabel("My reading status")).toHaveValue("read");
  await expect(page.locator(".cmt")).toContainText("Check the harbour log");
  await other.goto(`/papers/${made.full.id}`);
  await expect(other.getByLabel("My reading status")).toHaveValue("read");
  await expect(other.locator(".cmt")).toContainText("Check the harbour log");
  await other.context().close();
});

test("theories: groups, search, compare, study page, status, add and remove", async ({ page, user }) => {
  await fillLibrary(user);
  await signIn(page, user, "/theories");
  await expect(page.getByRole("heading", { level: 2, name: "Core ideas" })).toBeVisible();
  await expect(page.getByText("2 papers in your library").or(page.getByText("1 paper in your library"))).toBeVisible();
  await page.getByText("Compare all theories at a glance").click();
  await expect(page.locator("tbody")).toContainText("Work times move with coastal sounds.");
  await page.getByLabel("Search theories").fill("zzz");
  await expect(page.getByText("No theory matches.")).toBeVisible();
  await page.getByLabel("Search theories").fill("shore pulse");
  await page.locator(".tcard", { hasText: theory.name }).click();

  for (const title of ["In plain words", "For your research", "The theory in depth", "Key propositions", "How it works", "Key constructs", "How it is measured", "What the evidence shows", "When it applies", "Critiques and limits", "Related and rival theories", "What to read"]) {
    await expect(page.getByRole("heading", { level: 2, name: title })).toBeVisible();
  }
  await expect(page.locator("aside").getByRole("link", { name: summary.title })).toBeVisible();
  await page.getByLabel("My understanding").selectOption("confident");
  await page.goto("/theories");
  await expect(page.getByText("You feel confident about 1 of 1.")).toBeVisible();

  await page.getByRole("button", { name: "Add this theory" }).click();
  await expect(page.getByRole("heading", { level: 2, name: "After the silence" })).toBeVisible();
  await page.getByText("Add a theory", { exact: true }).click();
  await page.getByLabel("Theory name").fill("Tide table thinking");
  await page.getByRole("button", { name: "Add and ask" }).click();
  await expect(page).toHaveURL("/theories/tide-table-thinking");
  await expect(page.locator("main .prompt")).toContainText("Write my waiting theory pages");
  await page.getByRole("button", { name: "Remove this theory" }).click();
  expect((await user.client.from("theories").select("id")).data).toHaveLength(3);
  await page.getByRole("button", { name: "Click again to remove" }).click();
  await expect(page).toHaveURL("/theories");
  expect((await user.client.from("theories").select("id")).data).toHaveLength(2);
  // The job of the removed theory is gone too.
  expect((await user.client.from("jobs").select("id")).data).toHaveLength(1);
});

test("papers: add one, add a list, duplicates, filters, copy, delete", async ({ page, user }) => {
  await signIn(page, user, "/papers");
  await page.getByLabel("One paper").fill("https://doi.org/10.5555/INVENTED.0009");
  await page.getByRole("button", { name: "Add and read" }).click();
  await expect(page).toHaveURL(/\/papers\/[0-9a-f-]{36}$/);
  await expect(page.locator("main .prompt")).toContainText("Read my waiting papers and save the summaries.");
  await expect(page.locator(".hero .badge")).toHaveText("Waiting for Claude");
  const first = page.url();

  await page.goto("/papers");
  await page.getByText("Add papers", { exact: true }).click();
  await page.getByLabel("A list").fill("Doi: 10.5555/invented.0009\nAn invented paper about foghorns\nAn Invented Paper about Foghorns!\nshort\nAnother\tinvented\t2030");
  await page.getByRole("button", { name: "Add all and read" }).click();
  await expect(page.getByText("Added 2 papers. 2 already in your library.")).toBeVisible();
  await expect(page.locator(".item")).toHaveCount(3);
  await page.getByLabel("One paper").fill("10.5555/invented.0009");
  await page.getByRole("button", { name: "Add and read" }).click();
  await expect(page).toHaveURL(first);

  await fillLibrary(user);
  await page.goto("/papers");
  const count = async (name: RegExp, n: number) => {
    await page.getByRole("button", { name }).click();
    await expect(page.locator(".item")).toHaveCount(n);
  };
  await count(/^All · 6/, 6);
  await count(/^Not read yet · 4/, 4);
  await count(/^Full text read · 1/, 1);
  await count(/^Waiting for full text · 1/, 1);
  await count(/^Still to read myself · 6/, 6);
  await page.getByLabel("Search title").fill("marrowby");
  await expect(page.locator(".item")).toHaveCount(1);
  await expect(page.locator(".item .badge")).toHaveText("Full paper not available · abstract only");
  await page.getByRole("button", { name: "Copy library as a table" }).click();
  await expect(page.getByText("Copied")).toBeVisible();
  expect((await clipboard(page)).split("\n")).toHaveLength(7);

  await page.goto(first);
  const remove = page.getByRole("button", { name: "Remove from library" });
  await remove.click();
  await page.locator("h1").click(); // Moving away cancels.
  await expect(remove).toBeVisible();
  await remove.click();
  await page.getByRole("button", { name: "Click again to remove" }).click();
  await expect(page).toHaveURL("/papers");
  expect((await user.client.from("papers").select("id")).data).toHaveLength(5);
});

test("paper page shows the whole summary and an honest label", async ({ page, user }) => {
  const made = await fillLibrary(user);
  await signIn(page, user, `/papers/${made.full.id}`);
  await expect(page.locator(".hero .badge")).toHaveText("Full text read");
  for (const title of ["Research question", "Context and gap", "Theory", "Hypotheses and propositions", "Method", "Findings", "Contributions", "Limitations the authors state", "Critical appraisal", "Key concepts", "For your research", "Open questions", "References to follow", "Similar papers"]) {
    await expect(page.getByRole("heading", { level: 3, name: title, exact: true })).toBeVisible();
  }
  await page.getByRole("button", { name: "Copy reference" }).click();
  await expect(page.getByText("Copied")).toBeVisible();
  expect(await clipboard(page)).toBe(summary.apa);
  await page.getByRole("button", { name: "Copy summary as text" }).click();
  await expect.poll(() => clipboard(page)).toContain("Research question: Did fog signals change when people worked?");
  await page.locator(".item", { hasText: "Harbour bells" }).getByRole("button", { name: "Add and read" }).click();
  await expect(page.locator(".item", { hasText: "Harbour bells" }).getByRole("link", { name: "In your library" })).toBeVisible();

  // Asking again keeps the finished summary on the page, also when the job fails.
  await page.getByRole("button", { name: "Read again" }).click();
  await expect(page.locator(".tldr")).toContainText("Fog signals set the rhythm");
  await expect.poll(async () => (await user.client.from("jobs").select("id").eq("target_id", made.full.id)).data?.length).toBe(1);
  await admin.from("jobs").update({ status: "failed", error: "An invented problem." }).eq("user_id", user.id).eq("target_id", made.full.id);
  await expect(page.getByText("An invented problem.").first()).toBeVisible();
  await expect(page.locator(".tldr")).toContainText("Fog signals set the rhythm");
  await expect(page.locator(".hero .badge")).toHaveText("Full text read");

  await page.goto(`/papers/${made.abstract.id}`);
  await expect(page.getByText("The full paper was not available.")).toBeVisible();
});

async function pdf(pages: string[]): Promise<Buffer> {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  for (const text of pages) {
    const page = doc.addPage([600, 800]);
    page.drawText(text, { x: 30, y: 770, size: 5, font, maxWidth: 540, lineHeight: 6 });
  }
  return Buffer.from(await doc.save());
}

test("PDF and pasted text: long text is split and saved, a scan is refused", async ({ page, user }) => {
  const made = await fillLibrary(user);
  await signIn(page, user, `/papers/${made.abstract.id}`);
  const box = page.locator(".drop").first();
  const file = (buffer: Buffer, name = "paper.pdf", mimeType = "application/pdf") => ({ name, mimeType, buffer });

  await box.locator("input[type=file]").setInputFiles(file(await pdf(["Only a few words here."])));
  await expect(box.getByRole("status")).toContainText("almost no text in it (it may be a scanned image)");
  await box.locator("input[type=file]").setInputFiles(file(Buffer.from("not a pdf"), "x.txt", "text/plain"));
  await expect(box.getByRole("status")).toHaveText("That file is not a PDF.");
  await box.locator("input[type=file]").setInputFiles(file(Buffer.from("%PDF-1.7 broken")));
  await expect(box.getByRole("status")).toContainText("could not be read");
  expect((await user.client.from("paper_texts").select("id")).data).toEqual([]);
  expect((await user.client.from("jobs").select("id")).data).toEqual([]);

  const words = (from: number) => Array.from({ length: 900 }, (_, i) => `harbour${from * 900 + i}`).join(" ");
  await box.locator("input[type=file]").setInputFiles(file(await pdf(Array.from({ length: 20 }, (_, i) => words(i)))));
  await expect(box.getByRole("status")).toContainText("Got 20 pages, 18,000 words", { timeout: 30_000 });
  const { data: parts } = await user.client.from("paper_texts").select("*").order("part");
  expect(parts!.length).toBeGreaterThan(1);
  expect(parts!.every((p) => p.text.length <= 100_000 && p.part_count === parts!.length && p.page_count === 20 && p.source === "pdf")).toBe(true);
  const kept = parts!.map((p) => p.text).join("");
  expect(kept).toContain("harbour0 ");
  expect(kept).toContain("harbour17999");
  expect(Date.parse(parts![0].expires_at) - Date.now()).toBeLessThanOrEqual(7 * 864e5 + 60_000);
  await expect(page.locator("main .prompt").first()).toContainText("Read my waiting papers");
  await expect(page.locator(".tldr")).toBeVisible();

  await box.getByText("Or paste the paper’s text").click();
  await box.getByLabel("Full text of the paper").fill("too short");
  await box.getByRole("button", { name: "Use this text" }).click();
  await expect(box.getByRole("status")).toContainText("too short to be a full paper");
  await box.getByLabel("Full text of the paper").fill(words(0));
  await box.getByRole("button", { name: "Use this text" }).click();
  await expect(box.getByRole("status")).toContainText("Got 900 words");
  const after = await user.client.from("paper_texts").select("part, source");
  expect(after.data).toEqual([{ part: 1, source: "paste" }]);
  expect((await user.client.from("jobs").select("kind, status")).data).toEqual([{ kind: "read_text", status: "waiting" }]);
});

test("researchers, new research, notes, questions and search", async ({ page, user }) => {
  const made = await fillLibrary(user);
  await signIn(page, user, "/researchers");
  await page.getByRole("link", { name: /Odalys Tarnwick/ }).click();
  await expect(page.locator("aside").getByRole("link", { name: summary.title })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Read their work in this order" })).toBeVisible();
  await page.goto("/researchers");
  await page.getByText("Follow a researcher", { exact: true }).click();
  await page.getByLabel("Name").fill("Tobin Marrowby");
  await page.getByRole("button", { name: "Follow and profile" }).click();
  await expect(page.locator("main .prompt")).toContainText("Profile the researchers");
  await expect(page.locator("aside").getByRole("link", { name: "Paywalled fog" })).toBeVisible();
  await page.getByRole("button", { name: "Unfollow" }).click();
  await page.getByRole("button", { name: "Click again to unfollow" }).click();
  await expect(page).toHaveURL("/researchers");

  await page.getByRole("link", { name: /New research/ }).first().click();
  await expect(page.getByText("Time for a scan.")).toBeVisible();
  await expect(page.locator(".nav b")).toHaveText("2");
  // A link that is not https is shown as text.
  await expect(page.getByRole("link", { name: "A new horn" })).toHaveAttribute("href", "https://example.org/horn");
  await expect(page.getByRole("link", { name: "A bad link" })).toHaveCount(0);
  await page.locator(".item", { hasText: "A bad link" }).getByRole("button", { name: "Dismiss" }).click();
  await page.getByRole("button", { name: /^Dismissed · 1/ }).click();
  await page.getByRole("button", { name: "Restore" }).click();
  await page.getByRole("button", { name: /^To review · 2/ }).click();
  await page.locator(".item", { hasText: "A new horn" }).getByRole("button", { name: "Add and read" }).click();
  await page.getByRole("button", { name: /^Added to library · 1/ }).click();
  await expect(page.locator(".item")).toContainText("A new horn");
  await page.getByRole("button", { name: "Ask for a scan" }).click();
  await expect(page.locator("main .prompt")).toContainText("Scan the web");

  await page.goto("/notes");
  await page.getByText("Write a general note").click();
  await page.getByLabel("Your note", { exact: true }).fill("A thought about gulls");
  await page.getByRole("button", { name: "Save note" }).click();
  await expect(page.locator(".cmt")).toHaveCount(3);
  await page.getByLabel("Search your notes").fill("tides");
  await expect(page.locator(".cmt")).toHaveCount(1);
  await expect(page.locator(".cmt").getByRole("link", { name: theory.name })).toBeVisible();
  await page.getByRole("button", { name: "Delete" }).click();
  await page.getByRole("button", { name: "Click again to delete" }).click();
  await expect(page.getByText("No note matches.")).toBeVisible();

  await page.goto("/ask");
  await expect(page.getByText("Because of the horns.")).toBeVisible();
  await expect(page.locator(".chips")).toContainText(focus.questions[0]);
  await page.locator(".chips button").first().click();
  await page.getByRole("button", { name: "Ask", exact: true }).click();
  await expect(page.locator("main .prompt")).toContainText("Answer my waiting research questions");
  await page.goto(`/papers/${made.full.id}`);
  await page.getByLabel("Your question").fill("How was fog measured?");
  await page.getByRole("button", { name: "Ask Claude" }).click();
  await expect(page.locator("aside")).toContainText("How was fog measured?");

  await page.getByLabel("Search everything").fill("harbour");
  await expect(page).toHaveURL("/search");
  for (const h of [/^Theories · 1/, /^Papers · /, /^Glossary · 1/]) await expect(page.getByRole("heading", { level: 2, name: h })).toBeVisible();
  await page.getByLabel("Search everything").fill("tarnwick");
  await expect(page.getByRole("heading", { level: 2, name: /^Researchers · 1/ })).toBeVisible();
  await page.getByLabel("Search everything").fill("gulls");
  await expect(page.getByRole("heading", { level: 2, name: /^Notes · 1/ })).toBeVisible();

  await page.getByRole("button", { name: "Show" }).click();
  await expect(page.locator(".queue li")).toHaveCount(4);
  await page.locator(".queue li").first().getByRole("button").click();
  await expect(page.locator(".queue li")).toHaveCount(3);
});

test("saved work still appears when the live connection is blocked", async ({ page, user }) => {
  const made = await fillLibrary(user);
  await user.client.from("jobs").insert({ kind: "read_paper", target_type: "paper", target_id: made.unread.id });
  await page.routeWebSocket(/realtime/, (ws) => ws.close());
  await signIn(page, user, `/papers/${made.unread.id}`);
  await expect(page.locator(".hero .badge")).toHaveText("Waiting for Claude");
  await user.client.from("papers").update({ title: "Saved while the connection was down" }).eq("id", made.unread.id);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Saved while the connection was down", { timeout: 30_000 });
});

test("a database that does not answer gives a clear message and a way back", async ({ page, user }) => {
  await fillLibrary(user);
  await signIn(page, user, "/papers");
  let down = true;
  // Without the live connection the page cannot recover by itself, so the button has to do it.
  await page.routeWebSocket(/realtime/, (ws) => ws.close());
  await page.route("**/rest/v1/**", (r) => (down ? r.fulfill({ status: 540, body: "paused" }) : r.continue()));
  await page.reload();
  await expect(page.locator(".warn")).toContainText("the database may be paused");
  await expect(page.getByText("Loading your library")).toHaveCount(0);
  down = false;
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(page.locator(".item")).toHaveCount(3);
  await expect(page.locator(".warn")).toHaveCount(0);
});
