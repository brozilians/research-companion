import { Client } from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { exportEverything } from "@/lib/export-all";
import { admin, anonymous, dbUrl, newUser, removeUser, type TestUser } from "../local";

/**
 * The first release condition: two signed-in users, and neither can read or change the other's rows.
 * The list of tables comes from the database, so a new table without a test row here fails the suite.
 */

// One valid row per table. Parents come first. `edit` is a change the owner may make.
type Row = Record<string, unknown>;
const ROWS: { table: string; make: (ids: Record<string, string>) => Row; edit: Row }[] = [
  { table: "profiles", make: () => ({ name: "Field" }), edit: { name: "Changed" } },
  { table: "guides", make: () => ({ content: { overview: "o" } }), edit: { content: { overview: "changed" } } },
  { table: "theories", make: () => ({ slug: "t", name: "Theory" }), edit: { name: "Changed" } },
  { table: "theory_versions", make: (i) => ({ theory_id: i.theories, content: { a: 1 } }), edit: { content: { a: 2 } } },
  { table: "papers", make: () => ({ title: "Paper", doi: "10.1000/same" }), edit: { title: "Changed" } },
  { table: "paper_texts", make: (i) => ({ paper_id: i.papers, part: 1, part_count: 1, text: "secret", source: "paste" }), edit: { text: "changed" } },
  { table: "researchers", make: () => ({ name: "Person" }), edit: { name: "Changed" } },
  { table: "radar_items", make: () => ({ title: "Item" }), edit: { title: "Changed" } },
  { table: "paper_areas", make: (i) => ({ area_id: i.profiles, paper_id: i.papers }), edit: { relevance: { relevance: "changed" } } },
  { table: "researcher_areas", make: (i) => ({ area_id: i.profiles, researcher_id: i.researchers }), edit: { relevance: { relevance: "changed" } } },
  { table: "notes", make: (i) => ({ target_type: "paper", target_id: i.papers, text: "private" }), edit: { text: "changed" } },
  { table: "jobs", make: (i) => ({ kind: "read_paper", target_type: "paper", target_id: i.papers }), edit: { status: "cancelled" } },
  { table: "claude_tasks", make: () => ({ task_id: "trig_0123456789", key_sealed: "v1.sealed" }), edit: { problem: "changed" } },
];
// Written only by a database function, so users have no row to insert.
const READ_ONLY = ["request_counts"];

let ana: TestUser, ben: TestUser;
const ids = { ana: {} as Record<string, string>, ben: {} as Record<string, string> };
const db = new Client({ connectionString: dbUrl });
// The table name varies, so the typed client is loosened here.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const from = (user: { client: unknown }, table: string) => (user.client as any).from(table);
const asAdmin = (table: string) => from({ client: admin }, table);

beforeAll(async () => {
  await db.connect();
  [ana, ben] = await Promise.all([newUser("ana"), newUser("ben")]);
  for (const [user, mine] of [[ana, ids.ana], [ben, ids.ben]] as const) {
    for (const { table, make } of ROWS) {
      const { data, error } = await from(user, table).insert(make(mine)).select().single();
      if (error) throw new Error(`${table}: ${error.message}`);
      expect(data.user_id).toBe(user.id);
      mine[table] = data.id;
    }
    expect((await user.client.rpc("register_request")).data).toBe(true);
  }
});
afterAll(async () => {
  await db.end();
  await Promise.all([removeUser(ana), removeUser(ben)]);
});

describe("every table", () => {
  it("is covered by this test and has Row Level Security on", async () => {
    const { rows } = await db.query(
      "select relname, relrowsecurity from pg_class where relnamespace = 'public'::regnamespace and relkind in ('r', 'p', 'v', 'm', 'f') order by 1",
    );
    expect(rows.map((r) => r.relname)).toEqual([...ROWS.map((r) => r.table), ...READ_ONLY].sort());
    expect(rows.filter((r) => !r.relrowsecurity)).toEqual([]);
  });

  it("only has policies that check auth.uid() = user_id, or that restrict further", async () => {
    const { rows } = await db.query("select tablename, policyname, permissive, qual, with_check from pg_policies where schemaname = 'public'");
    expect(rows.length).toBeGreaterThan(40);
    for (const r of rows.filter((x) => x.permissive === "PERMISSIVE")) {
      for (const rule of [r.qual, r.with_check].filter(Boolean)) {
        expect(rule, `${r.tablename}: ${r.policyname}`).toMatch(/^\(\( SELECT auth\.uid\(\) AS uid\) = user_id\)$/);
      }
    }
  });
});

describe.each(["ana", "ben"] as const)("signed in as %s", (me) => {
  const users = () => (me === "ana" ? { self: ana, other: ben, mine: ids.ana, theirs: ids.ben } : { self: ben, other: ana, mine: ids.ben, theirs: ids.ana });

  it.each([...ROWS.map((r) => r.table), ...READ_ONLY])("reads only own rows in %s", async (table) => {
    const { self, other } = users();
    const all = await from(self, table).select("*");
    expect(all.error).toBeNull();
    expect(all.data).toHaveLength(1);
    expect(all.data[0].user_id).toBe(self.id);
    const direct = await from(self, table).select("*").eq("user_id", other.id);
    expect(direct.data).toEqual([]);
  });

  it.each(ROWS)("cannot change, delete or take over the other's row in $table", async ({ table, edit }) => {
    const { self, other, theirs } = users();
    const before = (await asAdmin(table).select("*").eq("id", theirs[table]).single()).data;
    expect((await from(self, table).update(edit).eq("id", theirs[table]).select()).data).toEqual([]);
    expect((await from(self, table).update({ user_id: self.id }).eq("id", theirs[table]).select()).data).toEqual([]);
    expect((await from(self, table).delete().eq("id", theirs[table]).select()).data).toEqual([]);
    const after = (await asAdmin(table).select("*").eq("id", theirs[table]).single()).data;
    expect(after).toEqual(before);
    expect(after.user_id).toBe(other.id);
  });

  it.each(ROWS)("cannot add a row for the other, or hand a row over, in $table", async ({ table, make }) => {
    const { self, other, mine } = users();
    const count = async () => (await asAdmin(table).select("id", { count: "exact", head: true }).eq("user_id", other.id)).count;
    const before = await count();
    expect((await from(self, table).insert({ ...make(mine), user_id: other.id })).error?.code).toBe("42501");
    expect((await from(self, table).update({ user_id: other.id }).eq("id", mine[table])).error?.code).toBe("42501");
    expect(await count()).toBe(before);
  });

  it("cannot attach text or a version to the other's paper or theory", async () => {
    const { self, theirs } = users();
    const text = await from(self, "paper_texts").insert({ paper_id: theirs.papers, part: 2, part_count: 2, text: "x", source: "paste" });
    const version = await from(self, "theory_versions").insert({ theory_id: theirs.theories, content: {} });
    expect(text.error?.code).toBe("23503");
    expect(version.error?.code).toBe("23503");
  });

  it("cannot put anything in the other's research area, use their items, or delete their area", async () => {
    const { self, mine, theirs } = users();
    const before = JSON.stringify(await Promise.all(ROWS.map(async (r) => (await asAdmin(r.table).select("*").eq("id", theirs[r.table]).single()).data)));
    const area_id = theirs.profiles;
    for (const [table, row] of [
      ["guides", { content: {}, area_id, is_previous: true }],
      ["theories", { slug: "x", name: "x", area_id }],
      ["radar_items", { title: "x", area_id }],
      ["notes", { target_type: "general", text: "x", area_id }],
      ["jobs", { kind: "scan", area_id }],
      ["paper_areas", { area_id, paper_id: mine.papers }],
      ["paper_areas", { area_id: mine.profiles, paper_id: theirs.papers }],
      ["researcher_areas", { area_id, researcher_id: mine.researchers }],
      ["researcher_areas", { area_id: mine.profiles, researcher_id: theirs.researchers }],
    ] as const) {
      expect((await from(self, table).insert(row)).error?.code, table).toBe("23503");
    }
    expect((await self.client.rpc("delete_area", { area: area_id })).error?.code).toBe("42501");
    expect((await self.client.rpc("save_guide", { area: area_id, new_content: {} })).error?.code).toMatch(/^2350[35]$/);
    expect((await self.client.rpc("undo_guide", { area: area_id })).error).not.toBeNull();
    expect(JSON.stringify(await Promise.all(ROWS.map(async (r) => (await asAdmin(r.table).select("*").eq("id", theirs[r.table]).single()).data)))).toBe(before);
  });

  it("cannot reach the other's rows through the database functions", async () => {
    const { self, theirs } = users();
    const before = (await admin.from("theories").select("*").eq("id", theirs.theories).single()).data;
    const { error } = await self.client.rpc("save_theory", { theory: theirs.theories, new_content: { hacked: true }, new_sources: [], new_name: "x", new_role: "x" });
    expect(error?.message).toContain("not in the library");
    expect((await admin.from("theories").select("*").eq("id", theirs.theories).single()).data).toEqual(before);
    expect((await from(self, "request_counts").update({ requests: 0 }).neq("requests", -1)).error?.code).toBe("42501");
  });

  it("can still change its own rows", async () => {
    const { self, mine } = users();
    for (const { table, edit } of ROWS) {
      const { data, error } = await from(self, table).update(edit).eq("id", mine[table]).select();
      expect(error, table).toBeNull();
      expect(data, table).toHaveLength(1);
    }
  });
});

describe("live updates", () => {
  it("reach the owner and nobody else", async () => {
    const heard: Record<string, string[]> = { ana: [], ben: [] };
    const listen = (user: TestUser, name: string) =>
      new Promise<void>((ready, fail) => {
        user.client.realtime.setAuth(user.token);
        user.client
          .channel(`test-${name}`)
          .on("postgres_changes", { event: "INSERT", schema: "public", table: "notes" }, (m) => heard[name].push((m.new as { text?: string }).text ?? ""))
          .on("system", {}, (m: { status?: string; message?: string }) => (m.status === "ok" ? ready() : fail(new Error(m.message))))
          .subscribe();
      });
    await Promise.all([listen(ana, "ana"), listen(ben, "ben")]);
    // Ben writes last. Once Ben's own message has arrived, Ana's earlier one had its chance to leak too.
    await ana.client.from("notes").insert({ target_type: "general", text: "from ana" });
    await ben.client.from("notes").insert({ target_type: "general", text: "from ben" });
    await expect.poll(() => [heard.ana.length, heard.ben.length], { timeout: 15000 }).toEqual([1, 1]);
    await new Promise((r) => setTimeout(r, 1500));
    expect(heard).toEqual({ ana: ["from ana"], ben: ["from ben"] });
    await Promise.all([ana.client.removeAllChannels(), ben.client.removeAllChannels()]);
  });
});

describe("saving the guide and theories", () => {
  const guides = async () => {
    const { data } = await ana.client.from("guides").select("content, is_previous").order("is_previous");
    return data!.map((g) => [(g.content as { overview: string }).overview, g.is_previous]);
  };
  const save = (overview: string) => ana.client.rpc("save_guide", { area: ids.ana.profiles, new_content: { overview }, new_sources: [] });

  it("keeps the current guide and one earlier version, through every save, and undoes once", async () => {
    await ana.client.from("guides").delete().eq("user_id", ana.id);
    expect((await save("first")).error).toBeNull();
    expect(await guides()).toEqual([["first", false]]);
    expect((await save("second")).error).toBeNull();
    expect(await guides()).toEqual([["second", false], ["first", true]]);
    expect((await save("third")).error).toBeNull();
    expect(await guides()).toEqual([["third", false], ["second", true]]);

    // A save the database refuses changes neither version.
    const invalid = await ana.client.rpc("save_guide", { area: ids.ana.profiles, new_content: ["not a guide"], new_sources: [] });
    expect(invalid.error?.code).toBe("23514");
    expect(await guides()).toEqual([["third", false], ["second", true]]);

    expect((await ana.client.rpc("undo_guide", { area: ids.ana.profiles })).error).toBeNull();
    expect(await guides()).toEqual([["second", false]]);
    expect((await ana.client.rpc("undo_guide", { area: ids.ana.profiles })).error?.message).toContain("no earlier guide");
    expect(await guides()).toEqual([["second", false]]);
  });

  it("keeps a copy of a theory page before each rewrite", async () => {
    const { data: t } = await ana.client.from("theories").insert({ slug: "twice", name: "Twice" }).select().single();
    const write = (short: string) => ana.client.rpc("save_theory", { theory: t!.id, new_content: { short }, new_sources: [], new_name: "", new_role: "Group" });
    const copies = async () => (await ana.client.from("theory_versions").select("content").eq("theory_id", t!.id).order("created_at")).data!.map((v) => (v.content as { short: string }).short);
    expect((await write("one")).error).toBeNull();
    expect(await copies()).toEqual([]);
    expect((await write("two")).error).toBeNull();
    expect((await write("three")).error).toBeNull();
    expect(await copies()).toEqual(["one", "two"]);
    const { data: now } = await ana.client.from("theories").select("name, role, status, content").eq("id", t!.id).single();
    expect(now).toEqual({ name: "Twice", role: "Group", status: "done", content: { short: "three" } });
  });
});

describe("deleting a research area", () => {
  it("removes what is only there, keeps what is shared, and leaves other areas alone", async () => {
    const dora = await newUser("dora");
    try {
      const add = async (table: string, row: Row) => {
        const { data, error } = await from(dora, table).insert(row).select().single();
        if (error) throw new Error(`${table}: ${error.message}`);
        return data.id as string;
      };
      const [a, b] = [await add("profiles", { name: "One" }), await add("profiles", { name: "Two" })];
      expect((await from(dora, "profiles").insert({ name: "ONE" })).error?.code).toBe("23505");
      // With two areas, a save that does not name one is refused instead of guessed.
      expect((await from(dora, "notes").insert({ target_type: "general", text: "where?" })).error?.code).toBe("23502");
      const [only, shared, other] = [await add("papers", { title: "Only" }), await add("papers", { title: "Shared" }), await add("papers", { title: "Other" })];
      const [alone, both] = [await add("researchers", { name: "Alone" }), await add("researchers", { name: "Both" })];
      for (const [area_id, paper_id] of [[a, only], [a, shared], [b, shared], [b, other]]) await add("paper_areas", { area_id, paper_id });
      for (const [area_id, researcher_id] of [[a, alone], [a, both], [b, both]]) await add("researcher_areas", { area_id, researcher_id });
      for (const area_id of [a, b]) {
        await add("guides", { area_id, content: {} });
        await add("theories", { area_id, slug: "same", name: "Same" });
        await add("radar_items", { area_id, title: "r" });
        await add("notes", { area_id, target_type: "paper", target_id: shared, text: area_id });
        await add("jobs", { area_id, kind: "scan" });
        await add("jobs", { area_id, kind: "relate", target_type: "paper", target_id: shared });
      }
      expect((await dora.client.rpc("delete_area", { area: a })).error).toBeNull();
      const all = async (table: string, column: string) => ((await from(dora, table).select(column)).data as Row[]).map((r) => r[column]).sort();
      expect(await all("papers", "title")).toEqual(["Other", "Shared"]);
      expect(await all("researchers", "name")).toEqual(["Both"]);
      for (const t of ["guides", "theories", "radar_items", "notes", "researcher_areas"]) expect(await all(t, "area_id"), t).toEqual([b]);
      expect(await all("jobs", "area_id")).toEqual([b, b]);
      // Taking a paper out of an area removes the work waiting for it there.
      await from(dora, "paper_areas").delete().eq("paper_id", shared);
      expect(await all("jobs", "kind")).toEqual(["scan"]);
      expect((await dora.client.rpc("delete_area", { area: b })).error).toBeNull();
      expect(await all("papers", "title")).toEqual(["Shared"]);
    } finally {
      await removeUser(dora);
    }
  });
});

describe("uploaded text after 7 days", () => {
  it("is removed, and the waiting job says why", async () => {
    const { data: paper } = await ana.client.from("papers").insert({ title: "Old upload" }).select().single();
    const text = { paper_id: paper!.id, part_count: 1, text: "x", source: "paste" };
    const tooLong = await ana.client.from("paper_texts").insert({ ...text, part: 1, expires_at: new Date(Date.now() + 30 * 864e5).toISOString() });
    expect(tooLong.error?.code).toBe("23514");
    await ana.client.from("paper_texts").insert({ ...text, part: 1 });
    await ana.client.from("jobs").insert({ kind: "read_text", target_type: "paper", target_id: paper!.id });
    await db.query("update public.paper_texts set expires_at = now() - interval '1 minute' where paper_id = $1", [paper!.id]);
    const { rows } = await db.query("select command, active from cron.job where jobname = 'remove-expired-paper-texts'");
    expect(rows).toEqual([{ command: "select private.remove_expired_texts()", active: true }]);
    await db.query(rows[0].command);
    expect((await ana.client.from("paper_texts").select("id").eq("paper_id", paper!.id)).data).toEqual([]);
    const { data: job } = await ana.client.from("jobs").select("status, error").eq("target_id", paper!.id).single();
    expect(job).toEqual({ status: "failed", error: expect.stringContaining("Upload the PDF again") });
    // Text that has not expired stays.
    expect((await ben.client.from("paper_texts").select("id")).data).toHaveLength(1);
  });
});

describe("deleting an account", () => {
  const rowsOf = async (user: TestUser) =>
    (await Promise.all([...ROWS.map((r) => r.table), ...READ_ONLY].map(async (t) => (await asAdmin(t).select("*").eq("user_id", user.id)).data as unknown[]))).flat();

  it("removes every row of that user and nothing of anyone else", async () => {
    const cleo = await newUser("cleo");
    const mine: Record<string, string> = {};
    for (const { table, make } of ROWS) mine[table] = (await from(cleo, table).insert(make(mine)).select().single()).data.id;
    await cleo.client.rpc("register_request");
    expect(await rowsOf(cleo)).toHaveLength(ROWS.length + 1);
    const before = await rowsOf(ben);

    expect((await cleo.client.rpc("delete_account")).error).toBeNull();
    expect(await rowsOf(cleo)).toEqual([]);
    expect((await admin.auth.admin.getUserById(cleo.id)).error?.status).toBe(404);
    expect(await rowsOf(ben)).toEqual(before);
    expect((await admin.auth.admin.getUserById(ben.id)).data.user?.id).toBe(ben.id);
    // The old session is worth nothing afterwards.
    expect((await from(cleo, "notes").insert({ target_type: "general", text: "ghost" })).error).not.toBeNull();
    expect((await anonymous().auth.signInWithPassword(cleo)).error?.code).toBe("invalid_credentials");
  });

  it("is refused without a session or with a password entered long ago", async () => {
    expect((await anonymous().rpc("delete_account")).error?.code).toBe("42501");
    const asAna = async (claims: object) => {
      await db.query("begin");
      try {
        await db.query("select set_config('request.jwt.claims', $1, true)", [JSON.stringify({ sub: ana.id, role: "authenticated", ...claims })]);
        await db.query("set local role authenticated");
        await db.query("select public.delete_account()");
        return "deleted";
      } catch (e) {
        return (e as Error).message;
      } finally {
        await db.query("rollback");
      }
    };
    const now = Math.floor(Date.now() / 1000);
    expect(await asAna({ amr: [{ method: "password", timestamp: now - 3600 }] })).toBe("Sign in again first.");
    expect(await asAna({})).toBe("Sign in again first.");
    expect(await asAna({ client_id: "app", amr: [{ method: "password", timestamp: now }] })).toBe("A connected app cannot delete an account.");
    expect(await asAna({ amr: [{ method: "password", timestamp: now }] })).toBe("deleted"); // Rolled back.
    // With Google there is no password, so a fresh sign-in with Google counts.
    expect(await asAna({ amr: [{ method: "oauth", timestamp: now }] })).toBe("deleted"); // Rolled back.
    expect(await asAna({ amr: [{ method: "oauth", timestamp: now - 3600 }] })).toBe("Sign in again first.");
    expect(await asAna({ amr: [{ method: "token_refresh", timestamp: now }] })).toBe("Sign in again first.");
    expect((await admin.auth.admin.getUserById(ana.id)).data.user?.id).toBe(ana.id);
  });
});

describe("the key that starts Claude", () => {
  it("is out of reach for a connected app, also with the user's own permission", async () => {
    const asApp = async (sql: string) => {
      await db.query("begin");
      try {
        await db.query("select set_config('request.jwt.claims', $1, true)", [JSON.stringify({ sub: ana.id, role: "authenticated", client_id: "app" })]);
        await db.query("set local role authenticated");
        return (await db.query(sql)).rowCount;
      } finally {
        await db.query("rollback");
      }
    };
    expect(await asApp("select * from public.notes")).toBeGreaterThan(0);
    expect(await asApp("select * from public.claude_tasks")).toBe(0);
    expect(await asApp("update public.claude_tasks set problem = 'x'")).toBe(0);
    expect(await asApp("delete from public.claude_tasks")).toBe(0);
  });
});

describe("export", () => {
  it("holds everything of the user, from every table, and nothing of the other", async () => {
    const all = (await exportEverything(ben.client, ben.email)) as Record<string, unknown>;
    for (const table of [...ROWS.map((r) => r.table), ...READ_ONLY]) {
      const { data } = await asAdmin(table).select("*").eq("user_id", ben.id);
      expect((all[table] as unknown[]).length, table).toBe(data.length);
      expect(data.length, table).toBeGreaterThan(0);
    }
    expect(JSON.stringify(all)).not.toContain(ana.id);
    expect(JSON.stringify(all)).not.toContain("v1.sealed");
  });
});

describe("signed out", () => {
  it.each([...ROWS.map((r) => r.table), ...READ_ONLY])("cannot read %s", async (table) => {
    const { data, error } = await from({ client: anonymous() }, table).select("*");
    expect(data).toBeNull();
    expect(error?.code).toBe("42501");
  });
});
