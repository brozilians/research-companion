"use client";

import Link from "next/link";
import { useState, type ReactNode } from "react";
import { JobNote } from "@/components/claude";
import { Notes } from "@/components/notes";
import { AddPaperButton } from "@/components/papers";
import { ConfirmButton, Hero, List, Paras, plural, Progress, Sources, Table } from "@/components/ui";
import { useJob, useKept, useLibrary } from "@/lib/library";
import { pathKey, scanOverdue, theoryGroups, theoryNamed, type GuideRow, type ProfileRow } from "@/lib/model";
import { formatDate, initials, norm } from "@/lib/text";

export function GuideView() {
  const { profile, guide, theories } = useLibrary();
  const groups = theoryGroups(theories, guide);
  return (
    <>
      <Hero>
        <h1>{profile?.name || "Your research field"}</h1>
        <p>{profile?.summary || "Describe what you study, and your own Claude builds an expert guide, reads your papers and looks for new work."}</p>
        {groups.length ? (
          <>
            <div className="flow" style={{ "--n": groups.length } as React.CSSProperties}>
              {groups.map((g) => (
                <div className="col" key={g}>
                  <h4>{g}</h4>
                  {theories
                    .filter((t) => (t.role || "Other") === g)
                    .map((t) => (
                      <Link className="th" key={t.id} href={`/theories/${t.slug}`} style={{ display: "block", textDecoration: "none" }}>
                        {t.name}
                      </Link>
                    ))}
                </div>
              ))}
            </div>
            <p className="small" style={{ margin: "14px 0 0" }}>
              Click a theory to open its study page.
            </p>
          </>
        ) : null}
      </Hero>
      <div className="wrap">{guide ? <GuideTabs guide={guide} /> : <Start />}</div>
    </>
  );
}

function Start() {
  const { profile, actions } = useLibrary();
  const job = useJob("build_guide");
  const build = () => actions.queue("build_guide");
  return (
    <>
      <FocusForm />
      {profile?.name ? (
        <>
          <p className="mute">No guide yet.</p>
          {job ? (
            <JobNote job={job} running="Claude is searching the web and writing your guide. This can take a few minutes." onRetry={build} />
          ) : (
            <button className="pri" onClick={build}>
              Build the expert guide
            </button>
          )}
        </>
      ) : null}
    </>
  );
}

function GuideTabs({ guide }: { guide: GuideRow }) {
  const { theories } = useLibrary();
  const [tab, setTab] = useKept("guide-tab", "overview");
  const g = guide.content;
  const count = (n?: unknown[]) => ` · ${n?.length ?? 0}`;
  const tabs: Record<string, [string, () => ReactNode]> = {
    overview: ["Overview", () => <Overview guide={guide} />],
    path: ["Reading path", () => <ReadingPath guide={guide} />],
    papers: [`Key papers${count(g.keyPapers)}`, () => <KeyPapers guide={guide} />],
    people: [`People${count(g.researchers)}`, () => <People guide={guide} />],
    methods: ["Methods", () => <Methods guide={guide} />],
    debates: ["Debates", () => <Debates guide={guide} />],
    glossary: [`Glossary${count(g.glossary)}`, () => <Glossary guide={guide} />],
    focus: ["Your focus", () => <Focus />],
  };
  const current = tabs[tab] ? tab : "overview";
  return (
    <>
      <div className="tabs gtabs">
        {Object.entries(tabs).map(([key, [label]]) => (
          <button key={key} className={key === current ? "sm on" : "sm"} aria-pressed={key === current} onClick={() => setTab(key)}>
            {label}
          </button>
        ))}
        <Link className="btn sm ghost" href="/theories" style={{ minHeight: 36, padding: "4px 12px", fontSize: 14, borderColor: "var(--line)" }}>
          Theories · {theories.length} →
        </Link>
      </div>
      <section>
        <h2 style={{ marginTop: ".6em" }}>{tabs[current][0].split(" · ")[0]}</h2>
        {tabs[current][1]()}
      </section>
    </>
  );
}

function Overview({ guide }: { guide: GuideRow }) {
  const { previousGuide, theories, actions } = useLibrary();
  const job = useJob("build_guide");
  const refresh = () => actions.queue("build_guide");
  const g = guide.content;
  const suggested = (g.newTheories ?? []).filter((x) => !theories.some((t) => norm(t.name) === norm(x.name)));
  return (
    <>
      <Stats />
      <div className="read">
        <NextSteps guide={guide} />
        <h3>The field in brief</h3>
        <Paras text={g.overview} />
        {g.history?.length ? (
          <>
            <h3>How the field developed</h3>
            <ol className="steps">
              {g.history.map((h, i) => (
                <li key={i}>
                  <b>{h.year}</b> · {h.event}
                </li>
              ))}
            </ol>
          </>
        ) : null}
      </div>
      <JobNote job={job} running="Claude is refreshing the guide." onRetry={refresh} />
      <details className="box">
        <summary>Refresh the guide with new research</summary>
        <p className="small">
          Claude searches the web and rewrites the overview, key papers, people, methods, debates, glossary and reading path. Theory pages, your notes
          and your progress are kept. The current guide is saved first, so you can undo.
        </p>
        <div className="row" style={{ marginBottom: 12 }}>
          <ConfirmButton ask="Click again to refresh" disabled={job?.status === "waiting"} onConfirm={refresh}>
            {job?.status === "waiting" ? "Refresh requested" : "Refresh the guide"}
          </ConfirmButton>
          {previousGuide ? (
            <ConfirmButton ask="Click again to restore" onConfirm={actions.undoGuide}>
              Undo the last refresh ({formatDate(previousGuide.saved_at)})
            </ConfirmButton>
          ) : null}
        </div>
        <p className="small mute">Written by Claude {formatDate(guide.saved_at)}. Check citations before you use them.</p>
        {suggested.length ? (
          <p className="small">
            <b>Theories Claude suggests adding:</b> {suggested.map((x) => x.name).join(", ")}. Add them on the <Link href="/theories">Theories page</Link>.
          </p>
        ) : null}
      </details>
      <Sources sources={guide.sources} />
    </>
  );
}

function Stats() {
  const { theories, papers, radar, notes } = useLibrary();
  const [, setFilter] = useKept("paper-filter", "all");
  const read = [...papers.values()].filter((p) => p.status === "done");
  const full = read.filter((p) => p.access === "full").length;
  const confident = theories.filter((t) => t.understanding === "confident").length;
  const fresh = [...radar.values()].filter((x) => x.state === "new").length;
  return (
    <div className="stats">
      <Link className="stat" href="/theories">
        <b>{theories.length ? `${confident}/${theories.length}` : 0}</b>
        <span>theories you feel confident about</span>
      </Link>
      <Link className="stat" href="/papers" onClick={() => setFilter("full")}>
        <b>{full}</b>
        <span>papers read in full</span>
      </Link>
      <Link className="stat" href="/papers" onClick={() => setFilter("missing")}>
        <b>{read.length - full}</b>
        <span>papers waiting for the full text: upload the PDF</span>
      </Link>
      <Link className="stat" href="/new-research">
        <b>{fresh}</b>
        <span>new research to review</span>
      </Link>
      <Link className="stat" href="/notes">
        <b>{notes.length}</b>
        <span>notes</span>
      </Link>
    </div>
  );
}

function NextSteps({ guide }: { guide: GuideRow }) {
  const { profile, theories, papers, radar, actions } = useLibrary();
  const scan = useJob("scan");
  const steps: ReactNode[] = [];
  const missing = [...papers.values()].filter((p) => p.status === "done" && p.access !== "full");
  if (missing.length) {
    steps.push(
      <>
        Give Claude the full text of {plural(missing.length, "paper")} summarised without it, starting with{" "}
        <Link href={`/papers/${missing[0].id}`}>{missing[0].title}</Link>. Open the paper and upload the PDF.
      </>,
    );
  }
  const theory = theories.find((t) => t.understanding !== "confident");
  if (theory) {
    steps.push(
      <>
        Study the next theory: <Link href={`/theories/${theory.slug}`}>{theory.name}</Link>. Mark it as confident when you can explain it, cite it and
        critique it.
      </>,
    );
  }
  const step = guide.content.readingPath?.find((r) => !profile?.path_done[pathKey(r.title)]);
  if (step) {
    steps.push(
      <>
        Next on your reading path: <b>{step.title}</b>.
      </>,
    );
  }
  const fresh = [...radar.values()].filter((x) => x.state === "new").length;
  if (fresh) {
    steps.push(
      <>
        Review <Link href="/new-research">{plural(fresh, "new item")}</Link> found on the web.
      </>,
    );
  }
  if (scanOverdue(profile)) {
    steps.push(
      <>
        Scan the web for new research (last scan: {profile?.last_scan ? formatDate(profile.last_scan) : "never"}).{" "}
        <button className="sm" disabled={scan?.status === "waiting"} onClick={() => actions.queue("scan")}>
          {scan?.status === "waiting" ? "Scan requested" : "Ask for a scan"}
        </button>
      </>,
    );
  }
  if (!steps.length) return null;
  return (
    <>
      <h3>Your next steps</h3>
      <ol className="steps">
        {steps.map((s, i) => (
          <li key={i}>{s}</li>
        ))}
      </ol>
    </>
  );
}

function ReadingPath({ guide }: { guide: GuideRow }) {
  const { profile, actions } = useLibrary();
  const path = guide.content.readingPath ?? [];
  const isDone = (title: string) => !!profile?.path_done[pathKey(title)];
  const done = path.filter((r) => isDone(r.title)).length;
  return (
    <>
      <p className="mute">
        {done} of {path.length} done. Tick a step when you have read it.
      </p>
      <Progress part={done} whole={path.length} />
      <ol className="read" style={{ listStyle: "none", padding: 0 }}>
        {path.map((r) => (
          <li key={r.title} className="row" style={{ flexWrap: "nowrap", alignItems: "flex-start", padding: "12px 0", borderBottom: "1px solid var(--line)" }}>
            <button
              className={isDone(r.title) ? "check done" : "check"}
              aria-pressed={isDone(r.title)}
              aria-label={`Mark as read: ${r.title}`}
              onClick={() => actions.togglePath(pathKey(r.title))}
            >
              {isDone(r.title) ? "✓" : ""}
            </button>
            <div>
              <b>{r.title}</b>
              <div className="small">{r.why}</div>
            </div>
          </li>
        ))}
      </ol>
    </>
  );
}

const KeyPapers = ({ guide }: { guide: GuideRow }) => (
  <div className="list">
    {(guide.content.keyPapers ?? []).map((k, i) => (
      <div className="item" key={i}>
        <div>
          <span className="t">{k.title}</span>
          <div className="mute small">
            {[k.authors, k.year, k.venue].filter(Boolean).join(" · ")} {k.type ? <span className="chip">{k.type}</span> : null}
          </div>
          <p className="small" style={{ margin: "6px 0 0" }}>
            {k.why}
          </p>
        </div>
        <div className="side">
          <AddPaperButton paper={{ title: k.title, authors: k.authors, year: k.year, venue: k.venue, origin: "guide" }} openLabel="Open in your library" />
        </div>
      </div>
    ))}
  </div>
);

function People({ guide }: { guide: GuideRow }) {
  const { researchers, actions } = useLibrary();
  return (
    <div className="grid">
      {(guide.content.researchers ?? []).map((r, i) => {
        const known = [...researchers.values()].find((x) => norm(x.name) === norm(r.name));
        return (
          <div className="card person" key={i}>
            <div className="av" aria-hidden>
              {initials(r.name)}
            </div>
            <div>
              <h3 style={{ margin: 0 }}>{r.name}</h3>
              <p className="mute small">{r.affiliation}</p>
              <p className="small">{r.why}</p>
              {known ? (
                <Link className="small" href={`/researchers/${known.id}`}>
                  Open profile
                </Link>
              ) : (
                <button className="sm" onClick={() => actions.follow(r.name, r.affiliation, "Suggested by the field guide")}>
                  Follow and profile
                </button>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}

const Methods = ({ guide }: { guide: GuideRow }) => (
  <div className="grid">
    {(guide.content.methods ?? []).map((m, i) => (
      <div className="card" key={i}>
        <h3>{m.name}</h3>
        <p>{m.what}</p>
        {m.when ? (
          <p className="small">
            <b>Use it when:</b> {m.when}
          </p>
        ) : null}
        {m.pitfalls ? (
          <p className="small">
            <b>Watch out:</b> {m.pitfalls}
          </p>
        ) : null}
        {m.example ? <p className="small mute">Example: {m.example}</p> : null}
      </div>
    ))}
  </div>
);

const Debates = ({ guide }: { guide: GuideRow }) => (
  <div className="read">
    {(guide.content.debates ?? []).map((d, i) => (
      <div key={i}>
        <h3>{d.question}</h3>
        {d.sides?.length ? (
          <div className="sides">
            {d.sides.map((s, j) => (
              <div className="card" key={j}>
                <b>{s.view}</b>
                <p className="small" style={{ margin: "6px 0 0" }}>
                  {s.support}
                </p>
              </div>
            ))}
          </div>
        ) : (
          <p>{d.positions}</p>
        )}
        {d.evidence ? (
          <p className="small">
            <b>What the evidence shows:</b> {d.evidence}
          </p>
        ) : null}
        {d.stance ? (
          <div className="note small">
            <b>A position you could defend:</b> {d.stance}
          </div>
        ) : null}
      </div>
    ))}
  </div>
);

function Glossary({ guide }: { guide: GuideRow }) {
  const { theories } = useLibrary();
  const [query, setQuery] = useKept("glossary", "");
  const q = norm(query);
  const terms = (guide.content.glossary ?? []).filter((x) => !q || norm(`${x.term} ${x.def}`).includes(q)).sort((a, b) => a.term.localeCompare(b.term));
  return (
    <>
      <input
        type="search"
        aria-label="Filter terms"
        placeholder="Filter terms"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        style={{ maxWidth: 360, marginBottom: 12 }}
      />
      <Table
        head={["Term", "Meaning", "Theory"]}
        rows={terms.map((x) => {
          const t = theoryNamed(x.term, theories);
          return [<b key="t">{x.term}</b>, x.def, t ? <Link key="l" href={`/theories/${t.slug}`}>{t.name}</Link> : null];
        })}
      />
      {terms.length ? null : <p className="mute">No term matches.</p>}
    </>
  );
}

function Focus() {
  const { profile } = useLibrary();
  return (
    <>
      <div className="read">
        {profile?.areas.length ? (
          <>
            <h3>Areas to master</h3>
            <List items={profile.areas} />
          </>
        ) : null}
        {profile?.questions.length ? (
          <>
            <h3>Research questions</h3>
            <List items={profile.questions} />
          </>
        ) : null}
      </div>
      <FocusForm />
      <Notes target={{ type: "guide" }} title="Your notes on the field" />
    </>
  );
}

function FocusForm() {
  const { profile } = useLibrary();
  const [open, setOpen] = useState(!profile?.name);
  return (
    <details className="box" open={open} onToggle={(e) => setOpen(e.currentTarget.open)}>
      <summary>{profile?.name ? "Edit your research focus" : "Tell the app what you study"}</summary>
      <FocusFields key={profile?.id ?? "new"} profile={profile} onSaved={() => setOpen(false)} />
    </details>
  );
}

const lines = (s: string) => s.split("\n").map((x) => x.trim()).filter(Boolean);

function FocusFields({ profile, onSaved }: { profile: ProfileRow | null; onSaved: () => void }) {
  const { guide, actions } = useLibrary();
  const [busy, setBusy] = useState(false);
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        const form = new FormData(e.currentTarget);
        const get = (name: string) => String(form.get(name) ?? "").trim();
        setBusy(true);
        const saved = await actions.saveFocus({
          name: get("name"),
          summary: get("summary"),
          areas: lines(get("areas")),
          questions: lines(get("questions")),
          keywords: get("keywords").split(",").map((x) => x.trim()).filter(Boolean),
          exclude: get("exclude"),
          scan_days: Math.max(1, Math.min(90, Math.round(Number(get("scan_days"))) || 7)),
        });
        setBusy(false);
        if (saved) {
          actions.say(guide ? "Focus saved. Refresh the guide to reflect it." : "Focus saved. Next: build the expert guide.");
          onSaved();
        }
      }}
    >
      <label htmlFor="f_name">Field or project name</label>
      <input id="f_name" name="name" required maxLength={300} placeholder="e.g. Coastal erosion and housing policy" defaultValue={profile?.name} />
      <label htmlFor="f_sum">What you study, in a few sentences</label>
      <textarea
        id="f_sum"
        name="summary"
        required
        maxLength={10000}
        placeholder="Your topic, the setting or material you study, and what you want to find out"
        defaultValue={profile?.summary}
      />
      <label htmlFor="f_areas">
        Areas you want to master <small>one per line</small>
      </label>
      <textarea id="f_areas" name="areas" maxLength={15000} defaultValue={profile?.areas.join("\n")} />
      <label htmlFor="f_q">
        Research questions <small>one per line</small>
      </label>
      <textarea id="f_q" name="questions" maxLength={15000} defaultValue={profile?.questions.join("\n")} />
      <label htmlFor="f_kw">
        Search keywords <small>comma separated</small>
      </label>
      <input id="f_kw" name="keywords" maxLength={15000} defaultValue={profile?.keywords.join(", ")} />
      <label htmlFor="f_ex">
        Out of scope <small>topics Claude should leave out</small>
      </label>
      <input id="f_ex" name="exclude" maxLength={5000} defaultValue={profile?.exclude} />
      <label htmlFor="f_days">
        Remind me to scan for new research every <small>days</small>
      </label>
      <input id="f_days" name="scan_days" type="number" min={1} max={90} defaultValue={profile?.scan_days ?? 7} />
      <div className="row" style={{ margin: "14px 0" }}>
        <button className="pri" type="submit" disabled={busy}>
          Save focus
        </button>
      </div>
    </form>
  );
}
