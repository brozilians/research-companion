import { createClient } from "@supabase/supabase-js";
import type { Database } from "../../src/lib/database.types";
import { admin, newUser, publicKey, removeUser, url } from "../local";
import { focus, guide, person, summary, theory } from "../sample";
import { ClaudeSignIn, connectClaude, MCP, startConnection } from "./connect";
import { expect, fillLibrary, signIn, test } from "./helpers";

const LONG = Array.from({ length: 30_000 }, (_, i) => `harbour${i}`).join(" ");

test("Claude signs in, sees labelled actions and keeps working after a token refresh", async ({ page, user }) => {
  const { client, signIn: auth, call } = await connectClaude(page, user);
  const { tools } = await client.listTools();
  expect(tools.map((t) => t.name).sort()).toEqual(
    ["add_new_research", "add_papers", "get_focus", "get_item", "get_paper_text", "list_jobs", "save_guide", "save_note", "save_paper_summary", "save_researcher", "save_similar_papers", "save_theory", "search_library", "start_job"],
  );
  for (const t of tools) {
    expect(t.annotations?.title, t.name).toBeTruthy();
    expect(t.annotations?.readOnlyHint, t.name).toBe(!/^(add|save)_/.test(t.name));
  }
  expect((await call("get_focus")).text).toContain("has not described their research yet");
  expect((await call("list_jobs")).text).toContain("Nothing is waiting");

  expect(auth.saved?.refresh_token).toBeTruthy();
  auth.saved = { ...auth.saved!, access_token: "expired" };
  expect((await call("list_jobs")).text).toContain("Nothing is waiting");
  expect(auth.saved.access_token).not.toBe("expired");
});

test("a long uploaded paper is read to the last part, marked full, and appears on the open page", async ({ page, user, browser }) => {
  const made = await fillLibrary(user);
  const claude = await connectClaude(await (await browser.newContext()).newPage(), user);
  await signIn(page, user, `/papers/${made.abstract.id}`);
  const box = page.locator(".drop").first();
  await box.getByText("Or paste the paper’s text").click();
  await box.getByLabel("Full text of the paper").fill(`${LONG} THE-LAST-WORDS`);
  await box.getByRole("button", { name: "Use this text" }).click();
  await expect(box.getByRole("status")).toContainText("Got 30,001 words");

  const list = JSON.parse((await claude.call("list_jobs")).text);
  expect(list.waiting).toHaveLength(1);
  expect(list.waiting[0]).toMatchObject({ kind: "read_text", about: "Paywalled fog" });
  const start = await claude.call("start_job", { job_id: list.waiting[0].job_id });
  expect(start.text).toContain(focus.questions[0]);
  expect(start.text).toContain("HONESTY RULES");
  await expect(page.getByText("Claude is reading this paper.")).toBeVisible();

  const save = (over: object = {}, from = "uploaded_text") =>
    claude.call("save_paper_summary", { paper_id: made.abstract.id, read_from: from, summary: { ...summary, title: "Paywalled fog", doi: "", tldr: "The rebuilt summary.", ...over } });

  const first = await claude.call("get_paper_text", { paper_id: made.abstract.id, part: 1 });
  const total = Number(first.text.match(/^Part 1 of (\d+)/)![1]);
  expect(total).toBeGreaterThanOrEqual(3);
  const early = await save();
  expect(early.refused).toBe(true);
  expect(early.text).toContain("You have not read the whole paper yet");
  await expect(page.locator(".tldr")).toContainText("Fog signals set the rhythm");

  let read = first.text;
  for (let part = 2; part <= total; part++) {
    const r = await claude.call("get_paper_text", { paper_id: made.abstract.id, part });
    expect(r.text.length).toBeLessThan(150_000);
    read += r.text;
  }
  expect(read).toContain("harbour0 ");
  expect(read).toContain("THE-LAST-WORDS");

  // An invalid save says what to correct and leaves the old summary in place.
  const bad = await save({ critique: [], confidence: "sure" });
  expect(bad.refused).toBe(true);
  expect(bad.text).toMatch(/summary\.critique[\s\S]*summary\.confidence/);
  await expect(page.getByText("The last try to save was refused")).toBeVisible();
  await expect(page.locator(".tldr")).toContainText("Fog signals set the rhythm");

  expect((await save()).text).toContain("full text read");
  await expect(page.locator(".tldr")).toHaveText("The rebuilt summary.");
  await expect(page.locator(".hero .badge")).toHaveText("Full text read");
  await expect(page.getByText("from the text you pasted")).toBeVisible();
  expect((await user.client.from("paper_texts").select("id")).data).toEqual([]);
  expect((await user.client.from("jobs").select("status")).data).toEqual([{ status: "done" }]);

  // A poorer summary from the web does not replace one that is based on the full text.
  const poorer = await save({ access: "abstract", tldr: "Worse." }, "web");
  expect(poorer.refused).toBe(true);
  expect(poorer.text).toContain("The better one was kept");
});

test("a paper read online gets an honest label", async ({ page, user, browser }) => {
  const made = await fillLibrary(user);
  const claude = await connectClaude(await (await browser.newContext()).newPage(), user);
  await signIn(page, user, `/papers/${made.unread.id}`);
  await page.getByRole("button", { name: "Read and summarise" }).click();
  await expect(page.locator("main .prompt").first()).toBeVisible();
  const [job] = JSON.parse((await claude.call("list_jobs")).text).waiting;
  expect((await claude.call("start_job", { job_id: job.job_id })).text).toContain("Not read yet at all");
  const save = (over: object) =>
    claude.call("save_paper_summary", { paper_id: made.unread.id, read_from: "web", summary: { ...summary, title: "A paywalled study", doi: "", ...over }, sources: [{ title: "Publisher page", url: "https://example.org/p" }, { title: "bad", url: "http://example.org" }] });
  const noLink = await save({ fullTextUrl: "" });
  expect(noLink.refused).toBe(true);
  expect(noLink.text).toContain("needs fullTextUrl");
  const claimed = await save({ fullTextUrl: "http://example.org/not-secure" });
  expect(claimed.refused).toBe(true);
  expect((await save({ access: "abstract", fullTextUrl: "", accessNote: "Only the abstract is open." })).text).toContain("abstract only");
  await expect(page.getByRole("heading", { level: 1, name: "A paywalled study" })).toBeVisible();
  await expect(page.locator(".hero .badge")).toHaveText("Full paper not available · abstract only");
  await expect(page.getByText("The full paper was not available.")).toBeVisible();
  await page.getByText("Web sources Claude used").click();
  await expect(page.locator(".srcs a")).toHaveCount(1);
});

test("guide, theory, profile, similar papers, scan and questions", async ({ page, user, browser }) => {
  const claude = await connectClaude(await (await browser.newContext()).newPage(), user);
  const db = user.client;
  await db.from("profiles").insert(focus);
  await signIn(page, user);
  const jobOf = async (kind: string) => {
    const found = JSON.parse((await claude.call("list_jobs")).text).waiting.find((j: { kind: string }) => j.kind === kind);
    const r = await claude.call("start_job", { job_id: found.job_id });
    expect(r.refused).toBe(false);
    // Nothing in the instructions is tied to one field.
    expect(r.text).toContain(focus.name);
    expect(r.text).not.toMatch(/\bRQ\d|thesis|undefined|\[object/i);
    return { id: found.job_id as string, text: r.text };
  };

  await page.getByRole("button", { name: "Build the expert guide" }).click();
  await expect(page.locator("main .prompt")).toBeVisible();
  await jobOf("build_guide");
  expect((await claude.call("save_guide", { guide: { ...guide, overview: "" } })).refused).toBe(true);
  // Some clients send the object as text.
  expect((await claude.call("save_guide", { guide: JSON.stringify(guide), sources: [] })).text).toContain("Saved the field guide");
  await expect(page.getByRole("heading", { name: "The field in brief" })).toBeVisible();

  await page.getByRole("link", { name: "Theories", exact: true }).click();
  await page.getByRole("button", { name: "Add this theory" }).click();
  await page.getByRole("link", { name: /Quiet harbour model/ }).click();
  const w = await jobOf("write_theory");
  expect(w.text).toContain('"role":"After the silence"');
  const { data: t } = await db.from("theories").select("id").single();
  const saveTheory = (short: string) => claude.call("save_theory", { theory_id: t!.id, page: { ...theory, name: "Quiet harbour model", role: "Other", short }, sources: [] });
  await saveTheory("First version.");
  await expect(page.locator(".lead")).toHaveText("First version.");
  await expect(page.locator(".hero .badge")).toHaveText("After the silence");
  await saveTheory("Second version.");
  await expect(page.locator(".lead")).toHaveText("Second version.");
  const { data: versions } = await db.from("theory_versions").select("content");
  expect(versions).toHaveLength(1);
  expect(versions![0].content).toMatchObject({ short: "First version." });

  // Refresh the guide, then undo.
  await page.goto("/guide");
  await page.getByText("Refresh the guide with new research").click();
  await page.getByRole("button", { name: "Refresh the guide", exact: true }).click();
  await page.getByRole("button", { name: "Click again to refresh" }).click();
  await jobOf("build_guide");
  await claude.call("save_guide", { guide: { ...guide, overview: "A newer overview.", theoryGroups: ["Changed"], glossary: [] } });
  await expect(page.getByText("A newer overview.")).toBeVisible();
  const { data: now } = await db.from("guides").select("content").eq("is_previous", false).single();
  expect(now!.content).toMatchObject({ theoryGroups: guide.theoryGroups, glossary: guide.glossary });
  await page.getByRole("button", { name: /Undo the last refresh/ }).click();
  await page.getByRole("button", { name: "Click again to restore" }).click();
  await expect(page.getByText("Harbour sound studies ask how signals shaped towns.")).toBeVisible();
  await expect(page.getByText("A newer overview.")).toHaveCount(0);
  expect((await db.from("guides").select("id")).data).toHaveLength(1);

  await page.getByRole("button", { name: "People" }).click();
  await page.getByRole("button", { name: "Follow and profile" }).click();
  await page.getByRole("link", { name: "Open profile" }).click();
  await jobOf("profile_researcher");
  const { data: r } = await db.from("researchers").select("id").single();
  await claude.call("save_researcher", { researcher_id: r!.id, profile: person, sources: [] });
  await expect(page.locator(".tldr")).toHaveText(person.bio);

  const added = JSON.parse((await claude.call("add_papers", { papers: [{ title: summary.title, authors: summary.authors, year: 2031, doi: summary.doi }, { title: "Fog and the working day in three harbours!" }, { title: "Second invented paper" }], queue_reading: true })).text);
  expect(added.papers.map((p: { status: string }) => p.status)).toEqual(["added", "already in the library", "added"]);
  await page.goto(`/papers/${added.papers[0].id}`);
  await page.getByRole("button", { name: "Find similar papers" }).click();
  await expect(page.locator("aside .prompt")).toContainText("Find the similar papers");
  await jobOf("similar_papers");
  await claude.call("save_similar_papers", { paper_id: added.papers[0].id, papers: [{ title: "Harbour bells and market hours", authors: "Fennimore, K.", year: "2032", venue: "", url: "javascript:alert(1)", relation: "builds on", why: "Later." }, { title: summary.title }] });
  await expect(page.locator("aside .item")).toHaveCount(1);
  await expect(page.locator("aside").getByRole("link", { name: "Harbour bells" })).toHaveCount(0);

  await page.getByLabel("Your question").fill("How was fog measured?");
  await page.getByRole("button", { name: "Ask Claude" }).click();
  await expect(page.locator("aside")).toContainText("Waiting: How was fog measured?");
  const ask = await jobOf("ask");
  expect(ask.text).toContain("QUESTION: How was fog measured?");
  await claude.call("save_note", { job_id: ask.id, text: "With a harbour log." });
  await expect(page.locator(".cmt")).toContainText("Q: How was fog measured?");
  await expect(page.locator(".cmt")).toContainText("With a harbour log.");
  expect((await claude.call("save_note", { job_id: ask.id, text: "Again." })).text).toContain("already has a saved answer");

  await page.goto("/new-research");
  await page.getByRole("button", { name: "Ask for a scan" }).click();
  await expect(page.locator("main .prompt")).toBeVisible();
  await jobOf("scan");
  const scan = await claude.call("add_new_research", { items: [{ title: "Horns at dawn", url: "https://doi.org/10.5555/new.1", why: "New." }, { title: "Second invented paper" }, { title: "Horns at dawn" }] });
  expect(scan.text).toBe("Added 1 new item. 2 already known.");
  await expect(page.locator(".item")).toContainText("Horns at dawn");
  await expect(page.getByText("Time for a scan.")).toHaveCount(0);

  const found = JSON.parse((await claude.call("search_library", { query: "harbour log" })).text);
  expect(found.note.found).toBe(1);
  expect((await claude.call("get_item", { type: "guide" })).text).toContain("Shoreline rhythm theory is published.");
  expect((await claude.call("get_item", { type: "paper", id: added.papers[0].id })).text).toContain("With a harbour log.");
});

test("isolation through the connector: nothing of another user can be read or changed", async ({ page, user, browser }) => {
  const other = await newUser("other");
  try {
    const [mine, theirs] = [await fillLibrary(user), await fillLibrary(other)];
    await other.client.from("paper_texts").insert({ paper_id: theirs.full.id, part: 1, part_count: 1, text: "their secret text", source: "paste" });
    const { data: theirJobs } = await other.client.from("jobs").insert([{ kind: "read_text", target_type: "paper", target_id: theirs.full.id, question: "" }, { kind: "ask", target_type: null, target_id: null, question: "their secret question" }]).select();
    await other.client.from("notes").insert({ target_type: "general", text: "their secret note" });
    const tables = ["profiles", "paper_areas", "researcher_areas", "guides", "theories", "theory_versions", "papers", "paper_texts", "researchers", "radar_items", "notes", "jobs"] as const;
    const snapshot = async () => JSON.stringify(await Promise.all(tables.map(async (t) => (await admin.from(t).select("*").eq("user_id", other.id).order("id")).data)));
    const before = await snapshot();

    const claude = await connectClaude(await (await browser.newContext()).newPage(), user);
    const attempts: [string, Record<string, unknown>][] = [
      ["get_item", { type: "paper", id: theirs.full.id }],
      ["get_item", { type: "theory", id: theirs.theory.id }],
      ["get_item", { type: "researcher", id: theirs.researcher.id }],
      ["start_job", { job_id: theirJobs![0].id }],
      ["start_job", { job_id: theirJobs![1].id }],
      ["get_paper_text", { paper_id: theirs.full.id, part: 1 }],
      ["save_paper_summary", { paper_id: theirs.full.id, read_from: "web", summary }],
      ["save_paper_summary", { paper_id: theirs.full.id, read_from: "uploaded_text", summary }],
      ["save_similar_papers", { paper_id: theirs.full.id, papers: [{ title: "x" }] }],
      ["save_theory", { theory_id: theirs.theory.id, page: theory }],
      ["save_researcher", { researcher_id: theirs.researcher.id, profile: person }],
      ["save_note", { target_type: "paper", target_id: theirs.full.id, text: "x" }],
      ["save_note", { job_id: theirJobs![1].id, text: "x" }],
      ["save_note", { area_id: theirs.area.id, text: "x" }],
      ["save_guide", { area_id: theirs.area.id, guide }],
      ["add_new_research", { area_id: theirs.area.id, items: [{ title: "x" }] }],
      ["add_papers", { area_id: theirs.area.id, papers: [{ title: "x" }] }],
      ["get_item", { type: "guide", area_id: theirs.area.id }],
    ];
    for (const [name, args] of attempts) {
      const r = await claude.call(name, args);
      expect(r.refused, `${name} ${JSON.stringify(args).slice(0, 80)}`).toBe(true);
      expect(r.text).not.toContain("secret");
    }
    expect((await claude.call("search_library", { query: "secret" })).text).not.toContain("their secret");
    expect(JSON.parse((await claude.call("search_library", {})).text).paper.found).toBe(3);
    expect((await claude.call("list_jobs")).text).toContain("Nothing is waiting");
    // Saves without an id only touch the caller's own library.
    await claude.call("save_guide", { guide: { ...guide, overview: "Mine." } });
    await claude.call("add_new_research", { items: [{ title: "Only for me" }] });
    await claude.call("add_papers", { papers: [{ title: "Only for me too" }] });
    expect(await snapshot()).toBe(before);

    // The token itself, used straight against the database, is held to the same rules and cannot delete.
    const direct = createClient<Database>(url, publicKey, { auth: { persistSession: false }, global: { headers: { Authorization: `Bearer ${claude.token}` } } });
    expect((await direct.from("papers").select("user_id")).data!.every((p) => p.user_id === user.id)).toBe(true);
    for (const t of ["profiles", "paper_areas", "researcher_areas", "guides", "theories", "papers", "researchers", "radar_items", "notes"] as const) {
      expect((await direct.from(t).delete().eq("user_id", user.id).select("id")).data, t).toEqual([]);
    }
    expect((await user.client.from("papers").select("id").eq("id", mine.full.id)).data).toHaveLength(1);
    expect((await direct.rpc("delete_area", { area: mine.area.id })).error).not.toBeNull();
    expect((await direct.rpc("delete_account")).error?.message).toBe("A connected app cannot delete an account.");
    expect((await admin.auth.admin.getUserById(user.id)).data.user?.id).toBe(user.id);
  } finally {
    await removeUser(other);
  }
  expect(page).toBeTruthy();
});

test("only Claude, with the user's permission, gets in", async ({ page, user, request }) => {
  const ask = { jsonrpc: "2.0", id: 1, method: "tools/list" };
  const headers = { Accept: "application/json, text/event-stream" };
  const none = await request.post(MCP, { data: ask, headers });
  expect(none.status()).toBe(401);
  expect(none.headers()["www-authenticate"]).toBe('Bearer resource_metadata="http://localhost:3000/.well-known/oauth-protected-resource/mcp"');
  for (const path of ["", "/mcp"]) {
    expect(await (await request.get(`/.well-known/oauth-protected-resource${path}`)).json()).toMatchObject({ resource: MCP, authorization_servers: [`${url}/auth/v1`] });
  }
  // A website session is not a connector token, and an invented token is nothing.
  for (const token of [user.token, publicKey, "a.b.c"]) {
    expect((await request.post(MCP, { data: ask, headers: { ...headers, Authorization: `Bearer ${token}` } })).status()).toBe(401);
  }
  expect((await request.get(MCP)).status()).toBe(405);

  // Another site that calls itself Claude is stopped before the user can allow it.
  const fake = new ClaudeSignIn("https://claude.ai.evil.example/api/mcp/auth_callback");
  const { address } = await startConnection(fake);
  await signIn(page, user);
  await page.goto(address.href);
  await expect(page.getByText("does not come from Claude")).toBeVisible();
  await expect(page.getByRole("button", { name: "Allow" })).toHaveCount(0);

  // Saying no sends the user back without a code.
  const refused = new ClaudeSignIn();
  await page.route("https://claude.ai/**", (r) => r.fulfill({ body: "Back in Claude" }));
  await page.goto((await startConnection(refused)).address.href);
  await page.getByRole("button", { name: "Do not allow" }).click();
  await page.waitForURL(/claude\.ai/);
  expect(new URL(page.url()).searchParams.get("error")).toBe("access_denied");
  expect(new URL(page.url()).searchParams.get("code")).toBeNull();
});

test("too many requests are stopped with a clear message", async ({ page, user, request }) => {
  const { token } = await connectClaude(page, user);
  await admin.from("request_counts").update({ requests: 120, window_start: new Date().toISOString() }).eq("user_id", user.id);
  const r = await request.post(MCP, { data: { jsonrpc: "2.0", id: 1, method: "tools/list" }, headers: { Accept: "application/json, text/event-stream", Authorization: `Bearer ${token}` } });
  expect(r.status()).toBe(429);
  expect(await r.text()).toContain("Wait a minute");
});
