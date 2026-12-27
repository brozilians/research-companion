"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { OtherArea } from "@/components/areas";
import { AskBox, JobNote } from "@/components/claude";
import { Notes } from "@/components/notes";
import { AddPaperButton } from "@/components/papers";
import { ConfirmButton, CopyButton, Hero, HeroBack, List, Loading, Paras, plural, Progress, Sources, Table } from "@/components/ui";
import { isRunning } from "@/lib/jobs";
import { useJob, useKept, useLibrary } from "@/lib/library";
import { papersForTheory, theoryGroups, UNDERSTANDING, type TheoryRow } from "@/lib/model";
import { formatDate, norm, titleFromApa } from "@/lib/text";

export function TheoriesView() {
  const { theories, guide, actions } = useLibrary();
  const [query, setQuery] = useKept("theory-search", "");
  const [group, setGroup] = useKept("theory-group", "all");
  const groups = theoryGroups(theories, guide);
  const q = norm(query);
  const groupOf = (t: TheoryRow) => t.role || "Other";
  const list = theories.filter(
    (t) =>
      (group === "all" || groupOf(t) === group) &&
      (!q || norm([t.name, t.content?.originators, t.content?.short, t.content?.core, ...(t.content?.constructs ?? []).map((c) => c.term)].join(" ")).includes(q)),
  );
  const confident = theories.filter((t) => t.understanding === "confident").length;
  const learning = theories.filter((t) => t.understanding === "learning").length;
  const compared = theories.filter((t) => t.content?.glance?.predicts);
  return (
    <>
      <Hero>
        <h1>Theories</h1>
        <p>
          The theories, models and frameworks you need to master, each with a full study page: plain explanation, worked example, propositions,
          mechanism, measures, evidence, critiques, how it fits your research questions, hypotheses you could test and what to read.
        </p>
        <p className="small" style={{ margin: "0 0 6px" }}>
          You feel confident about {confident} of {theories.length}
          {learning ? ` and are learning ${learning}` : ""}.
        </p>
        <Progress part={confident} whole={theories.length} />
      </Hero>
      <div className="wrap">
        <div className="row" style={{ margin: "16px 0 0" }}>
          <input
            type="search"
            aria-label="Search theories and constructs"
            placeholder="Search theories and constructs"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            style={{ maxWidth: 360 }}
          />
        </div>
        <div className="tabs">
          {["all", ...groups].map((g) => (
            <button key={g} className={group === g ? "sm on" : "sm"} aria-pressed={group === g} onClick={() => setGroup(g)}>
              {g === "all" ? "All" : g} · {g === "all" ? theories.length : theories.filter((t) => groupOf(t) === g).length}
            </button>
          ))}
        </div>
        {group === "all" && !q ? (
          groups.map((g) => (
            <section key={g}>
              <h2>{g}</h2>
              <Cards theories={list.filter((t) => groupOf(t) === g)} />
            </section>
          ))
        ) : (
          <Cards theories={list} />
        )}
        {list.length ? null : <p className="mute">{theories.length ? "No theory matches." : "No theories yet. Add one below."}</p>}
        {q || group !== "all" ? null : <Suggested />}
        {compared.length ? (
          <details className="box">
            <summary>Compare all theories at a glance</summary>
            <Table
              head={["Theory", "What it predicts or explains", "Timescale"]}
              rows={compared.map((t) => [
                <span key="n">
                  <Link href={`/theories/${t.slug}`}>
                    <b>{t.name}</b>
                  </Link>
                  <span className="mute small" style={{ display: "block" }}>
                    {t.role}
                  </span>
                </span>,
                t.content?.glance?.predicts,
                t.content?.glance?.timescale,
              ])}
            />
          </details>
        ) : null}
        <AddTheory onAdd={actions.addTheory} open={!theories.length} />
      </div>
    </>
  );
}

const Cards = ({ theories }: { theories: TheoryRow[] }) => (
  <div className="grid">
    {theories.map((t) => (
      <Card key={t.id} theory={t} />
    ))}
  </div>
);

function Card({ theory: t }: { theory: TheoryRow }) {
  const { papers } = useLibrary();
  const job = useJob("write_theory", t.id);
  const n = papersForTheory(t, papers.values()).length;
  return (
    <Link className="card tcard" href={`/theories/${t.slug}`}>
      <span>
        {t.role ? <span className="chip">{t.role}</span> : null}
        {job && isRunning(job) ? (
          <span className="badge b-busy pulse">Being written</span>
        ) : job?.status === "failed" ? (
          <span className="badge b-none">Write-up failed</span>
        ) : t.status === "new" ? (
          <span className="badge b-new">{job ? "Waiting for Claude" : "Not written yet"}</span>
        ) : null}
      </span>
      <h3>{t.name}</h3>
      <span className="mute small">{[t.content?.originators, t.content?.year].filter(Boolean).join(" · ")}</span>
      <p className="small">{t.content?.short}</p>
      <span className="small mute">
        {t.understanding ? (
          <>
            <b style={{ color: "var(--ok)" }}>{UNDERSTANDING[t.understanding]}</b> ·{" "}
          </>
        ) : null}
        {plural(n, "paper")} in your library
      </span>
    </Link>
  );
}

/** Theories the field guide proposes that are not in the library yet. */
function Suggested() {
  const { guide, theories, actions } = useLibrary();
  const list = (guide?.content.newTheories ?? []).filter((x) => !theories.some((t) => norm(t.name) === norm(x.name)));
  if (!list.length) return null;
  return (
    <section>
      <h2>Theories Claude suggests</h2>
      <p className="small mute">Pick the ones you need. Claude writes a study page for each.</p>
      <div className="grid">
        {list.map((x) => (
          <div className="card" key={x.name}>
            {x.group ? <span className="chip">{x.group}</span> : null}
            <h3 style={{ marginTop: 6 }}>{x.name}</h3>
            <p className="small">{x.why}</p>
            <button className="sm" onClick={() => actions.addTheory(x.name, x.why, x.group)}>
              Add this theory
            </button>
          </div>
        ))}
      </div>
    </section>
  );
}

function AddTheory({ onAdd, open }: { onAdd: (name: string, note: string) => Promise<string | undefined>; open: boolean }) {
  const router = useRouter();
  return (
    <details className="box" open={open}>
      <summary>Add a theory</summary>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          const form = new FormData(e.currentTarget);
          const name = String(form.get("name")).trim();
          const slug = name && (await onAdd(name, String(form.get("note")).trim()));
          if (slug) router.push(`/theories/${slug}`);
        }}
      >
        <label htmlFor="t_name">Theory name</label>
        <input id="t_name" name="name" required maxLength={300} placeholder="the name of a theory, model or framework" />
        <label htmlFor="t_note">
          Why you need it <small>optional</small>
        </label>
        <input id="t_note" name="note" maxLength={5000} />
        <div className="row" style={{ margin: "12px 0" }}>
          <button className="pri sm" type="submit">
            Add and ask for the study page
          </button>
        </div>
      </form>
      <p className="small mute">Claude searches the web and writes a full study page in the same format.</p>
    </details>
  );
}

export function TheoryView({ slug }: { slug: string }) {
  const { theories, papers, profile, areas, everything, actions } = useLibrary();
  const router = useRouter();
  const t = theories.find((x) => x.slug === slug);
  const job = useJob("write_theory", t?.id ?? "none");
  const elsewhere = [...everything.theories.values()].filter((x) => x.slug === slug);
  if (!t && elsewhere.length) return <OtherArea title={elsewhere[0].name} here={profile} its={areas.filter((a) => elsewhere.some((x) => x.area_id === a.id))} />;
  if (!t) return <Loading what="This theory is not in your library." back="/theories" label="Back to theories" />;
  const c = t.content ?? {};
  const write = () => actions.queue("write_theory", { type: "theory", id: t.id });
  const mine = papersForTheory(t, papers.values());
  const waiting = job?.status === "waiting";
  return (
    <>
      <Hero>
        <HeroBack href="/theories">Theories</HeroBack>
        <span className="badge">{t.role || "Theory"}</span>
        <h1 style={{ marginTop: 12 }}>{t.name}</h1>
        <p>{[c.originators, c.year].filter(Boolean).join(" · ")}</p>
        {c.short ? <p className="lead">{c.short}</p> : null}
      </Hero>
      <div className="wrap">
        <div className="cols" style={{ marginTop: 8 }}>
          <div className="read">
            <JobNote job={job} running="Claude is searching the literature and writing this study page." onRetry={write} />
            {t.status === "done" ? (
              <StudyPage theory={t} />
            ) : job ? null : (
              <div className="note">
                <p style={{ marginTop: 0 }}>This study page is not written yet.</p>
                <button className="pri sm" onClick={write}>
                  Write the study page
                </button>
              </div>
            )}
          </div>
          <aside>
            <div className="card">
              <label htmlFor="understanding" style={{ marginTop: 0 }}>
                My understanding
              </label>
              <select id="understanding" value={t.understanding} onChange={(e) => actions.setUnderstanding(t.id, e.target.value)}>
                {Object.entries(UNDERSTANDING).map(([k, label]) => (
                  <option key={k} value={k}>
                    {label}
                  </option>
                ))}
              </select>
              {c.cite ? (
                <>
                  <h4 className="lbl">Key source</h4>
                  <p className="small" style={{ margin: "0 0 8px" }}>
                    {c.cite}
                  </p>
                  <CopyButton text={c.cite}>Copy reference</CopyButton>
                </>
              ) : null}
            </div>
            <section className="sec">
              <h3>In your library</h3>
              {mine.length ? (
                <List items={mine}>
                  {(p) => (
                    <>
                      <Link href={`/papers/${p.id}`}>{p.title}</Link> <span className="mute small">{p.year}</span>
                    </>
                  )}
                </List>
              ) : (
                <p className="mute small">No paper in your library mentions it yet.</p>
              )}
            </section>
            <Notes target={{ type: "theory", id: t.id }} />
            <AskBox type="theory" id={t.id} placeholder="e.g. How could I use or test this in my own research?" />
            <p className="row" style={{ marginTop: 24 }}>
              {t.status === "done" ? (
                <ConfirmButton ask="Click again: Claude rewrites this page" disabled={waiting} onConfirm={write}>
                  {waiting ? "Rewrite requested" : "Rewrite with Claude"}
                </ConfirmButton>
              ) : null}
              <ConfirmButton
                ask="Click again to remove"
                onConfirm={async () => {
                  if (await actions.deleteTheory(t.id)) router.push("/theories");
                }}
              >
                Remove this theory
              </ConfirmButton>
            </p>
          </aside>
        </div>
      </div>
    </>
  );
}

function StudyPage({ theory: t }: { theory: TheoryRow }) {
  const { theories } = useLibrary();
  const c = t.content ?? {};
  const you = c.forYou;
  const parts: [string, string, unknown, React.ReactNode][] = [
    [
      "plain",
      "In plain words",
      c.plain || c.example,
      <>
        <div className="minute">
          <Paras text={c.plain} />
        </div>
        {c.example ? (
          <div className="ex">
            <b>An example</b>
            <Paras text={c.example} />
          </div>
        ) : null}
      </>,
    ],
    [
      "you",
      "For your research",
      you?.place || you?.rqs?.length || you?.hypotheses?.length || you?.pitfalls?.length,
      <div className="note" key="you">
        <Paras text={you?.place} />
        {you?.rqs?.length ? <Table head={["Research question", "How this theory helps"]} rows={you.rqs.map((r) => [<b key="q">{r.rq}</b>, r.how])} /> : null}
        {you?.hypotheses?.length ? (
          <>
            <h3>Hypotheses you could test</h3>
            <List items={you.hypotheses} />
          </>
        ) : null}
        {you?.pitfalls?.length ? (
          <>
            <h3>Pitfalls to avoid</h3>
            <List items={you.pitfalls} />
          </>
        ) : null}
      </div>,
    ],
    ["core", "The theory in depth", c.core, <Paras key="core" text={c.core} />],
    [
      "props",
      "Key propositions",
      c.propositions?.length,
      <ol className="steps" key="props">
        {c.propositions?.map((x, i) => <li key={i}>{x}</li>)}
      </ol>,
    ],
    [
      "mech",
      "How it works",
      c.mechanism?.length,
      <ol className="chain" key="mech">
        {c.mechanism?.map((x, i) => <li key={i}>{x}</li>)}
      </ol>,
    ],
    ["cons", "Key constructs", c.constructs?.length, <Table key="cons" head={["Construct", "Definition"]} rows={(c.constructs ?? []).map((x) => [<b key="t">{x.term}</b>, x.def])} />],
    ["meas", "How it is measured", c.measures?.length, <Table key="meas" head={["Measure", "What it is and when to use it"]} rows={(c.measures ?? []).map((x) => [<b key="n">{x.name}</b>, x.what])} />],
    [
      "evid",
      "What the evidence shows",
      c.evidence?.length,
      <List key="evid" items={c.evidence}>
        {(e) => (
          <>
            {e.claim}
            <div className="mute small">{e.source}</div>
          </>
        )}
      </List>,
    ],
    ["bound", "When it applies", c.boundary?.length, <List key="bound" items={c.boundary} />],
    ["crit", "Critiques and limits", c.critique?.length, <List key="crit" items={c.critique} />],
    [
      "rel",
      "Related and rival theories",
      c.related?.length,
      <div className="grid" key="rel">
        {c.related?.map((r, i) => {
          const known = theories.find((x) => x.slug === r.id || norm(x.name) === norm(r.name));
          return (
            <div className="card" key={i}>
              <b>{known ? <Link href={`/theories/${known.slug}`}>{known.name}</Link> : r.name}</b>
              <p className="small" style={{ margin: "6px 0 0" }}>
                {r.relation}
              </p>
            </div>
          );
        })}
      </div>,
    ],
    ["read", "What to read", c.readings?.length, <Readings key="read" theory={t} />],
  ];
  const shown = parts.filter((p) => p[2]);
  return (
    <>
      <nav className="toc" aria-label="On this page">
        {shown.map(([id, title]) => (
          <a key={id} href={`#s-${id}`}>
            {title}
          </a>
        ))}
      </nav>
      {shown.map(([id, title, , body]) => (
        <section className="sec" id={`s-${id}`} key={id}>
          <h2 style={{ fontSize: 26 }}>{title}</h2>
          {body}
        </section>
      ))}
      <Sources sources={t.sources} />
      <p className="mute small">Written by Claude {formatDate(t.written_at)}. Check details against the sources before you cite them.</p>
    </>
  );
}

function Readings({ theory: t }: { theory: TheoryRow }) {
  const readings = t.content?.readings ?? [];
  const levels = [...new Set(["Start here", "Core", "Advanced", ...readings.map((r) => r.level)])].filter((l) => readings.some((r) => r.level === l));
  return levels.map((level) => (
    <div key={level}>
      <div className="lvl">{level}</div>
      {readings
        .filter((r) => r.level === level)
        .map((r, i) => (
          <div className="ref" key={i}>
            <p className="small">{r.apa}</p>
            <p className="small mute">{r.why}</p>
            <div className="row" style={{ marginTop: 6 }}>
              <AddPaperButton
                paper={{ title: titleFromApa(r.apa), year: r.apa.match(/\((\d{4})/)?.[1], input: r.apa, origin: "theory" }}
                openLabel="Open in your library"
              />
              <CopyButton text={r.apa} className="sm ghost">
                Copy reference
              </CopyButton>
            </div>
          </div>
        ))}
    </div>
  ));
}
