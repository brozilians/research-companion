"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { PostgrestError } from "@supabase/supabase-js";
import { startClaude } from "@/app/(library)/claude-actions";
import type { TablesInsert } from "@/lib/database.types";
import { fetchAll } from "@/lib/fetch-all";
import type { JobKind } from "@/lib/jobs";
import {
  findPaper,
  type GuideRow,
  type JobRow,
  type NoteRow,
  type PaperRow,
  type ProfileRow,
  type RadarRow,
  type ResearcherRow,
  type TheoryRow,
} from "@/lib/model";
import { createBrowserSupabase } from "@/lib/supabase/browser";
import { cleanText, findDoi, norm, slugify, splitText } from "@/lib/text";
import { isHttps } from "@/schemas";

/** The user's library, loaded once, kept in memory and updated live when Claude or another device saves something. */
type Data = {
  profiles: Map<string, ProfileRow>;
  guides: Map<string, GuideRow>;
  theories: Map<string, TheoryRow>;
  papers: Map<string, PaperRow>;
  researchers: Map<string, ResearcherRow>;
  radar_items: Map<string, RadarRow>;
  notes: Map<string, NoteRow>;
  jobs: Map<string, JobRow>;
};
type Table = keyof Data;
const TABLES: Table[] = ["profiles", "guides", "theories", "papers", "researchers", "radar_items", "notes", "jobs"];
const empty = (): Data => Object.fromEntries(TABLES.map((t) => [t, new Map()])) as unknown as Data;

export type NewPaper = { title?: string; authors?: string; year?: string; venue?: string; url?: string; input?: string; origin?: string; why?: string };
export type NoteTarget = { type: "paper" | "theory" | "researcher"; id: string } | { type: "guide" | "general" | "ask" };
type JobTarget = { type: "paper" | "theory" | "researcher"; id: string };

const explain = (e: unknown) => {
  const err = e as Partial<PostgrestError> | undefined;
  if (err?.code === "23514") return "That is longer than the library can keep. Shorten it and try again.";
  return "Could not save. Check your connection and try again.";
};

function useLibraryState(userId: string) {
  const supabase = useMemo(() => createBrowserSupabase(), []);
  const [data, setData] = useState<Data>(empty);
  const [loaded, setLoaded] = useState(false);
  const [offline, setOffline] = useState(false);
  const [message, setMessage] = useState("");
  /** Whether this user lets the site start their Claude, and whether it was started a moment ago. */
  const [autoStart, setAutoStart] = useState(false);
  const [starting, setStarting] = useState(false);
  /** Whether Claude has ever used the connector for this user. */
  const [connected, setConnected] = useState<boolean | null>(null);
  const autoStartNow = useRef(false);
  const startTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const startedTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const latest = useRef(data);
  const lastLoad = useRef(0);
  const complete = useRef(false);
  const live = useRef(false);
  /** When each row was last saved or removed here, so that a slower full load does not undo it. */
  const touched = useRef(new Map<string, number>());

  const change = useCallback((edit: (d: Data) => Data) => {
    latest.current = edit(latest.current);
    setData(latest.current);
  }, []);
  const put = useCallback(
    (table: Table, rows: { id: string; updated_at: string }[]) =>
      change((d) => {
        const next = new Map(d[table] as Map<string, { id: string; updated_at: string }>);
        for (const row of rows) {
          touched.current.set(row.id, performance.now());
          const old = next.get(row.id);
          // Live messages can arrive out of order. The newest version wins.
          if (!old || Date.parse(row.updated_at) >= Date.parse(old.updated_at)) next.set(row.id, row);
        }
        return { ...d, [table]: next };
      }),
    [change],
  );
  const drop = useCallback(
    (table: Table, id: string) =>
      change((d) => {
        touched.current.set(id, performance.now());
        if (!d[table].has(id)) return d;
        const next = new Map(d[table] as Map<string, unknown>);
        next.delete(id);
        return { ...d, [table]: next };
      }),
    [change],
  );

  /** Looks up whether the site may start Claude. The key itself is never read here. */
  const loadAutoStart = useCallback(async () => {
    const { data: rows, error } = await supabase.from("claude_tasks").select("id");
    if (error) return;
    autoStartNow.current = rows.length > 0;
    setAutoStart(rows.length > 0);
  }, [supabase]);
  /** When Claude last used the connector, as the database noted it. */
  const lastContact = useCallback(async () => {
    const { data: rows, error } = await supabase.from("request_counts").select("updated_at");
    if (error) return null;
    setConnected(rows.length > 0);
    return rows[0]?.updated_at ?? null;
  }, [supabase]);
  useEffect(() => {
    const look = () => void Promise.all([loadAutoStart(), lastContact()]);
    const first = setTimeout(look, 0);
    // The user comes back from Claude, where they may just have connected it.
    window.addEventListener("focus", look);
    return () => {
      clearTimeout(first);
      window.removeEventListener("focus", look);
    };
  }, [lastContact, loadAutoStart]);

  /** Starts the user's Claude, and says so when that does not work. The jobs stay in the list either way. */
  const start = useCallback(async (now: boolean) => {
    const result = await startClaude(now).catch(() => ({ state: "failed" as const, problem: "Could not start Claude. Check your connection and try again." }));
    if (result.state === "failed") setMessage(`Claude did not start. ${result.problem}`);
    if (result.state === "started" || result.state === "already") {
      setStarting(true);
      clearTimeout(startedTimer.current);
      startedTimer.current = setTimeout(() => setStarting(false), 3 * 60_000);
    }
    return result;
  }, []);
  /** Waits a moment, so that asking for ten papers starts Claude once. */
  const startSoon = useCallback(() => {
    if (!autoStartNow.current) return;
    clearTimeout(startTimer.current);
    startTimer.current = setTimeout(() => void start(false), 1200);
  }, [start]);

  /** Loads the whole library. */
  const reload = useCallback(async () => {
    lastLoad.current = Date.now();
    const started = performance.now();
    try {
      const all = await Promise.all(
        TABLES.map((t) => fetchAll((from, to) => supabase.from(t).select("*").order("created_at").order("id").range(from, to))),
      );
      const isNewer = (id: string) => (touched.current.get(id) ?? -1) >= started;
      change((d) => {
        const merged = TABLES.map((t, i) => {
          const rows = new Map<string, unknown>(all[i].filter((r) => !isNewer(r.id)).map((r) => [r.id, r]));
          for (const [id, row] of d[t] as Map<string, unknown>) if (isNewer(id)) rows.set(id, row);
          return [t, rows];
        });
        return Object.fromEntries(merged) as Data;
      });
      complete.current = true;
      setLoaded(true);
      setOffline(false);
    } catch {
      setOffline(true);
    }
  }, [change, supabase]);

  /** Fetches only what changed since the newest row on the page. This keeps data use low. */
  const catchUp = useCallback(async () => {
    if (!complete.current) return reload();
    lastLoad.current = Date.now();
    const newest = Math.max(0, ...TABLES.flatMap((t) => [...latest.current[t].values()].map((r) => Date.parse(r.updated_at))));
    // A little overlap, for a save that was still being finished at that moment.
    const since = new Date(Math.max(0, newest - 10_000)).toISOString();
    try {
      const all = await Promise.all(
        TABLES.map((t) => fetchAll((from, to) => supabase.from(t).select("*").gte("updated_at", since).order("updated_at").order("id").range(from, to))),
      );
      TABLES.forEach((t, i) => all[i].length && put(t, all[i]));
      setOffline(false);
    } catch {
      setOffline(true);
    }
  }, [put, reload, supabase]);

  useEffect(() => {
    let channel = supabase.channel(`library-${userId}`);
    for (const table of TABLES) {
      channel = channel.on("postgres_changes", { event: "*", schema: "public", table }, (m) => {
        if (m.eventType === "DELETE") drop(table, String((m.old as { id?: string }).id));
        else put(table, [m.new as { id: string; updated_at: string }]);
      });
    }
    let connectedBefore = false;
    channel
      .on("system", {}, (m: { status?: string }) => {
        if (m.status !== "ok") return;
        live.current = true;
        // Anything saved before listening really started is fetched now. After a dropped connection
        // the whole library is loaded, because removals may have been missed too.
        void (connectedBefore ? reload() : catchUp());
        connectedBefore = true;
      })
      .subscribe((status) => {
        if (status !== "SUBSCRIBED") live.current = false;
      });
    // Do not wait for the live connection to show the library.
    const first = setTimeout(() => void reload(), 0);
    const refresh = () => {
      if (document.visibilityState === "visible" && Date.now() - lastLoad.current > 20_000) void catchUp();
    };
    document.addEventListener("visibilitychange", refresh);
    window.addEventListener("online", refresh);
    return () => {
      clearTimeout(first);
      document.removeEventListener("visibilitychange", refresh);
      window.removeEventListener("online", refresh);
      void supabase.removeChannel(channel);
    };
  }, [catchUp, drop, put, reload, supabase, userId]);

  // While work is waiting for Claude and the live connection is down or blocked, look now and then.
  const waiting = [...data.jobs.values()].some((j) => j.status === "waiting");
  useEffect(() => {
    if (!waiting) return;
    const timer = setInterval(() => {
      if (!live.current && document.visibilityState === "visible") void catchUp();
    }, 20_000);
    return () => clearInterval(timer);
  }, [catchUp, waiting]);

  const actions = useMemo(() => {
    /** Runs a save, puts the saved rows on the page, and shows a message if it failed. */
    async function run<T>(work: () => Promise<T>): Promise<T | undefined> {
      try {
        return await work();
      } catch (e) {
        console.error((e as { code?: string })?.code ?? "save failed");
        setMessage(explain(e));
        return undefined;
      }
    }
    async function save<T extends { id: string; updated_at: string }>(
      table: Table,
      query: PromiseLike<{ data: T[] | null; error: PostgrestError | null }>,
    ): Promise<T[]> {
      const { data: rows, error } = await query;
      if (error) throw error;
      put(table, rows ?? []);
      return rows ?? [];
    }
    async function remove(table: Table, id: string) {
      const { error } = await supabase.from(table).delete().eq("id", id);
      if (error) throw error;
      drop(table, id);
    }

    async function queue(kind: JobKind, target?: JobTarget, question = "") {
      const waiting = [...latest.current.jobs.values()].find(
        (j) => j.status === "waiting" && j.kind === kind && kind !== "ask" && j.target_id === (target?.id ?? null),
      );
      if (waiting) {
        startSoon();
        return waiting;
      }
      // A newer request replaces the message about an earlier failure.
      for (const j of latest.current.jobs.values()) {
        if (j.status === "failed" && j.kind === kind && j.target_id === (target?.id ?? null)) await remove("jobs", j.id);
      }
      const { data: rows, error } = await supabase
        .from("jobs")
        .insert({ kind, target_type: target?.type ?? null, target_id: target?.id ?? null, question })
        .select();
      if (error?.code === "23505") return void (await reload()); // Already queued from another tab.
      if (error) throw error;
      put("jobs", rows);
      startSoon();
      return rows[0];
    }

    async function addPaper(o: NewPaper, read = true): Promise<string> {
      const input = cleanText(o.input?.trim() || [o.title, o.authors, o.year, o.venue].filter(Boolean).join(", ")).slice(0, 5000);
      const doi = findDoi(o.input) || findDoi(o.url);
      const known = findPaper(latest.current.papers.values(), { title: o.title, doi, input });
      let id = known?.id;
      if (!id) {
        const row: TablesInsert<"papers"> = {
          title: cleanText(o.title?.trim() || input).slice(0, o.title ? 1000 : 160),
          input,
          doi,
          authors: (o.authors ?? "").split(/;\s*/).filter(Boolean),
          year: o.year ?? "",
          venue: o.venue ?? "",
          url: isHttps(o.url) ? o.url : isHttps(input) ? input : "",
          origin: o.origin ?? "user",
          why: o.why ?? "",
        };
        id = (await save("papers", supabase.from("papers").insert(row).select()))[0].id;
      }
      if (read && known?.status !== "done") await queue("read_paper", { type: "paper", id });
      return id;
    }

    return {
      say: setMessage,
      startClaude: () => start(true),
      loadAutoStart,
      lastContact,
      turnOffAutoStart: () =>
        run(async () => {
          const { error } = await supabase.from("claude_tasks").delete().eq("user_id", userId);
          if (error) throw error;
          await loadAutoStart();
        }),
      saveFocus: (focus: { name: string; summary: string; areas: string[]; questions: string[]; keywords: string[]; exclude: string; scan_days: number }) =>
        run(() => save("profiles", supabase.from("profiles").upsert({ user_id: userId, ...focus }, { onConflict: "user_id" }).select())),
      togglePath: (key: string) =>
        run(() => {
          const now = [...latest.current.profiles.values()][0]?.path_done ?? {};
          return save("profiles", supabase.from("profiles").upsert({ user_id: userId, path_done: { ...now, [key]: !now[key] } }, { onConflict: "user_id" }).select());
        }),
      undoGuide: () =>
        run(async () => {
          const { error } = await supabase.rpc("undo_guide");
          if (error) throw error;
          await reload();
          setMessage("The previous guide was restored.");
        }),
      queue: (kind: JobKind, target?: JobTarget, question?: string) => run(() => queue(kind, target, question && cleanText(question))),
      queueMany: (kind: JobKind, targets: JobTarget[]) =>
        run(async () => {
          for (const t of targets) await queue(kind, t);
        }),
      dropJob: (id: string) => run(() => remove("jobs", id)),
      addPaper: (paper: NewPaper) => run(() => addPaper(paper)),
      addPapers: (lines: string[]) =>
        run(async () => {
          const before = latest.current.papers.size;
          for (const input of lines) await addPaper({ input });
          const added = latest.current.papers.size - before;
          const skipped = lines.length - added;
          setMessage(`Added ${added} paper${added === 1 ? "" : "s"}.${skipped ? ` ${skipped} already in your library.` : ""}`);
          return added;
        }),
      setPaperStatus: (id: string, my_status: string) => run(() => save("papers", supabase.from("papers").update({ my_status }).eq("id", id).select())),
      deletePaper: (id: string) => run(async () => (await remove("papers", id), true)),
      /** Keeps the text of a paper, in parts, until Claude has read it or 7 days have passed. */
      saveText: (id: string, text: string, source: "pdf" | "paste", pages: number) =>
        run(async () => {
          const parts = splitText(cleanText(text));
          const gone = await supabase.from("paper_texts").delete().eq("paper_id", id);
          if (gone.error) throw gone.error;
          const { error } = await supabase.from("paper_texts").insert(
            parts.map((part, i) => ({ paper_id: id, part: i + 1, part_count: parts.length, text: part, source, page_count: pages })),
          );
          if (error) throw error;
          // The uploaded text replaces a search for the same paper online.
          for (const j of latest.current.jobs.values()) {
            if (j.target_id === id && j.status !== "done" && (j.kind === "read_paper" || j.kind === "read_text")) await remove("jobs", j.id);
          }
          await queue("read_text", { type: "paper", id });
          return parts.length;
        }),
      addTheory: (name: string, note = "", role = "") =>
        run(async () => {
          const all = [...latest.current.theories.values()];
          const known = all.find((t) => norm(t.name) === norm(name));
          if (known) return known.slug;
          const base = slugify(name);
          let slug = base;
          for (let n = 2; all.some((t) => t.slug === slug); n++) slug = `${base}-${n}`;
          const [row] = await save("theories", supabase.from("theories").insert({ slug, name, note, role, sort_order: 100 + all.length }).select());
          await queue("write_theory", { type: "theory", id: row.id });
          return row.slug;
        }),
      setUnderstanding: (id: string, understanding: string) =>
        run(() => save("theories", supabase.from("theories").update({ understanding }).eq("id", id).select())),
      deleteTheory: (id: string) => run(async () => (await remove("theories", id), true)),
      follow: (name: string, affiliation = "", note = "") =>
        run(async () => {
          const known = [...latest.current.researchers.values()].find((r) => norm(r.name) === norm(name));
          if (known) return known.id;
          const [row] = await save("researchers", supabase.from("researchers").insert({ name, affiliation, note }).select());
          await queue("profile_researcher", { type: "researcher", id: row.id });
          return row.id;
        }),
      unfollow: (id: string) => run(async () => (await remove("researchers", id), true)),
      setRadarState: (id: string, state: "new" | "added" | "dismissed") =>
        run(() => save("radar_items", supabase.from("radar_items").update({ state }).eq("id", id).select())),
      addFromRadar: (x: RadarRow) =>
        run(async () => {
          await addPaper({ title: x.title, authors: x.authors, year: x.year, venue: x.venue, url: x.url, why: x.why, origin: "new research" });
          await save("radar_items", supabase.from("radar_items").update({ state: "added" }).eq("id", x.id).select());
        }),
      addNote: (target: NoteTarget, text: string) =>
        run(() =>
          save("notes", supabase.from("notes").insert({ target_type: target.type, target_id: "id" in target ? target.id : null, text: cleanText(text) }).select()),
        ),
      deleteNote: (id: string) => run(() => remove("notes", id)),
    };
  }, [drop, lastContact, loadAutoStart, put, reload, start, startSoon, supabase, userId]);

  const view = useMemo(() => {
    const guides = [...data.guides.values()];
    return {
      profile: [...data.profiles.values()][0] ?? null,
      guide: guides.find((g) => !g.is_previous) ?? null,
      previousGuide: guides.find((g) => g.is_previous) ?? null,
      theories: [...data.theories.values()].sort((a, b) => a.sort_order - b.sort_order || a.name.localeCompare(b.name)),
      papers: data.papers,
      researchers: data.researchers,
      radar: data.radar_items,
      notes: [...data.notes.values()].sort((a, b) => b.created_at.localeCompare(a.created_at)),
      jobs: [...data.jobs.values()].sort((a, b) => a.requested_at.localeCompare(b.requested_at)),
    };
  }, [data]);

  return { ...view, loaded, offline, message, autoStart, starting, connected: connected === true, neverConnected: connected === false, actions, reload };
}

/** What the user typed or picked on a page, kept while they move between pages. */
type Kept = { values: Record<string, unknown>; set: (key: string, value: unknown) => void };

const LibraryContext = createContext<(ReturnType<typeof useLibraryState> & { kept: Kept; email: string; canStart: boolean }) | null>(null);

export function LibraryProvider({ userId, email, canStart, children }: { userId: string; email: string; canStart: boolean; children: ReactNode }) {
  const state = useLibraryState(userId);
  const [values, setValues] = useState<Record<string, unknown>>({});
  const set = useCallback((key: string, value: unknown) => setValues((v) => (v[key] === value ? v : { ...v, [key]: value })), []);
  const value = useMemo(() => ({ ...state, email, canStart, kept: { values, set } }), [state, email, canStart, values, set]);
  return <LibraryContext.Provider value={value}>{children}</LibraryContext.Provider>;
}

export function useLibrary() {
  const value = useContext(LibraryContext);
  if (!value) throw new Error("useLibrary needs a LibraryProvider");
  return value;
}

/** Like useState, but the value survives moving to another page and back. */
export function useKept<T>(key: string, initial: T): [T, (value: T) => void] {
  const { kept } = useLibrary();
  const keep = kept.set;
  const set = useCallback((value: T) => keep(key, value), [keep, key]);
  return [key in kept.values ? (kept.values[key] as T) : initial, set];
}

export const useJob = (kind: JobKind | JobKind[], targetId: string | null = null) => {
  const { jobs } = useLibrary();
  const kinds = Array.isArray(kind) ? kind : [kind];
  const mine = jobs.filter((j) => kinds.includes(j.kind as JobKind) && j.target_id === targetId);
  return mine.find((j) => j.status === "waiting") ?? mine.findLast((j) => j.status === "failed");
};
