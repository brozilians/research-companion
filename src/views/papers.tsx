"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { InAreas, InOtherArea } from "@/components/areas";
import { AskBox, JobNote } from "@/components/claude";
import { Notes, isOn } from "@/components/notes";
import { AccessBadge, AddPaperButton, UploadBox } from "@/components/papers";
import { ConfirmButton, CopyButton, Ext, Hero, HeroBack, List, Loading, Paras, plural, Section, Sources, Table } from "@/components/ui";
import { libraryAsTable, paperAsText } from "@/lib/export";
import { useJob, useKept, useLibrary } from "@/lib/library";
import { areaName, MY_STATUS, PAPER_FILTERS, theoryNamed, type PaperFilter, type PaperRow } from "@/lib/model";
import { authorLine, formatDate, norm } from "@/lib/text";

export function PapersView() {
  const { papers, notes, jobs, actions } = useLibrary();
  const [filter, setFilter] = useKept<PaperFilter>("paper-filter", "all");
  const [query, setQuery] = useKept("paper-search", "");
  const all = [...papers.values()].sort((a, b) => b.created_at.localeCompare(a.created_at));
  const count = (f: PaperFilter) => all.filter(PAPER_FILTERS[f].test).length;
  const q = norm(query);
  const list = all.filter(PAPER_FILTERS[filter].test).filter((p) => !q || norm([p.title, p.authors.join(" "), p.year].join(" ")).includes(q));
  const unasked = all.filter((p) => p.status !== "done" && !jobs.some((j) => j.target_id === p.id && j.status === "waiting"));
  return (
    <>
      <Hero>
        <h1>Papers</h1>
        <p>
          {all.length} in your library · {count("full")} read in full · {count("missing")} where the full paper was not available · {count("unread")} not
          read yet
        </p>
        <div className="row">
          {unasked.length ? (
            <button className="pri" onClick={() => actions.queueMany("read_paper", unasked.map((p) => ({ type: "paper", id: p.id })))}>
              Read {plural(unasked.length, "unread paper")}
            </button>
          ) : null}
          <CopyButton className="" text={() => libraryAsTable(all)}>
            Copy library as a table
          </CopyButton>
        </div>
      </Hero>
      <div className="wrap">
        <AddPapers open={!all.length} />
        <FromOtherAreas />
        <div className="row" style={{ margin: "12px 0" }}>
          <input
            type="search"
            aria-label="Search title, author, year"
            placeholder="Search title, author, year"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            style={{ maxWidth: 360 }}
          />
        </div>
        <div className="tabs">
          {(Object.keys(PAPER_FILTERS) as PaperFilter[]).map((f) => (
            <button key={f} className={filter === f ? "sm on" : "sm"} aria-pressed={filter === f} onClick={() => setFilter(f)}>
              {PAPER_FILTERS[f].label} · {count(f)}
            </button>
          ))}
        </div>
        <div className="list">
          {list.map((p) => {
            const n = notes.filter((x) => isOn(x, { type: "paper", id: p.id })).length;
            return (
              <div className="item" key={p.id}>
                <div>
                  <Link className="t" href={`/papers/${p.id}`}>
                    {p.title}
                  </Link>
                  <div className="mute small">{[authorLine(p.authors), p.year, p.venue].filter(Boolean).join(" · ")}</div>
                  {p.summary?.tldr ? (
                    <p className="small" style={{ margin: "6px 0 0" }}>
                      {p.summary.tldr}
                    </p>
                  ) : null}
                </div>
                <div className="side">
                  <AccessBadge paper={p} />
                  {p.my_status ? <span className="mute small">{MY_STATUS[p.my_status]}</span> : null}
                  {n ? <span className="mute small">{plural(n, "note")}</span> : null}
                </div>
              </div>
            );
          })}
          {list.length ? null : <p className="mute">Nothing here.</p>}
        </div>
      </div>
    </>
  );
}

/** Papers the user already has in another area. Adding one here does not read it again. */
function FromOtherAreas() {
  const { papers, everything, areas, profile, actions } = useLibrary();
  const [query, setQuery] = useKept("other-papers", "");
  const [busy, setBusy] = useState("");
  const others = [...everything.papers.values()].filter((p) => !papers.has(p.id));
  if (!others.length) return null;
  const q = norm(query);
  const found = others.filter((p) => !q || norm([p.title, p.authors.join(" "), p.year].join(" ")).includes(q)).sort((a, b) => a.title.localeCompare(b.title));
  const areasOf = (id: string) => areas.filter((a) => everything.paperLinks.some((l) => l.paper_id === id && l.area_id === a.id)).map(areaName).join(", ");
  return (
    <details className="box">
      <summary>Add from your other areas · {others.length}</summary>
      <input type="search" aria-label="Search your other areas" placeholder="Search title, author, year" value={query} onChange={(e) => setQuery(e.target.value)} style={{ maxWidth: 360, marginBottom: 12 }} />
      <div className="list">
        {found.slice(0, 30).map((p) => (
          <div className="item" key={p.id}>
            <div>
              <b>{p.title}</b>
              <div className="mute small">{[authorLine(p.authors), p.year, areasOf(p.id)].filter(Boolean).join(" · ")}</div>
            </div>
            <div className="side">
              <button
                className="sm"
                disabled={!!busy}
                onClick={async () => {
                  setBusy(p.id);
                  await actions.setInArea("paper", p.id, profile!.id, true);
                  setBusy("");
                }}
              >
                Add to this area
              </button>
            </div>
          </div>
        ))}
      </div>
      <p className="mute small">{found.length > 30 ? `${found.length - 30} more. Search to find them.` : found.length ? "" : "Nothing found."}</p>
    </details>
  );
}

function AddPapers({ open }: { open: boolean }) {
  const { actions } = useLibrary();
  const router = useRouter();
  const [one, setOne] = useKept("add-one", "");
  const [many, setMany] = useKept("add-many", "");
  const [busy, setBusy] = useState(false);
  return (
    <details className="box" open={open}>
      <summary>Add papers</summary>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          if (!one.trim()) return;
          setBusy(true);
          const id = await actions.addPaper({ input: one.trim() });
          setBusy(false);
          if (id) {
            setOne("");
            router.push(`/papers/${id}`);
          }
        }}
      >
        <label htmlFor="a_one">
          One paper <small>title, DOI, link or full reference</small>
        </label>
        <input
          id="a_one"
          maxLength={5000}
          value={one}
          onChange={(e) => setOne(e.target.value)}
          placeholder="e.g. a title, a DOI such as 10.1000/xyz123, or author and year"
        />
        <div className="row" style={{ marginTop: 8 }}>
          <button className="pri sm" type="submit" disabled={busy}>
            Add and read
          </button>
        </div>
      </form>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          const rows = many
            .split("\n")
            .map((x) => x.replace(/\t+/g, ", ").trim())
            .filter((x) => x.length > 6);
          if (!rows.length) return;
          setBusy(true);
          if ((await actions.addPapers(rows)) !== undefined) setMany("");
          setBusy(false);
        }}
      >
        <label htmlFor="a_many">
          A list <small>one reference per line, pasted from a spreadsheet or reference manager</small>
        </label>
        <textarea id="a_many" value={many} onChange={(e) => setMany(e.target.value)} />
        <div className="row" style={{ margin: "8px 0 14px" }}>
          <button className="sm" type="submit" disabled={busy}>
            {busy ? "Adding…" : "Add all and read"}
          </button>
        </div>
      </form>
    </details>
  );
}

export function PaperView({ id }: { id: string }) {
  const { papers, everything, actions } = useLibrary();
  const router = useRouter();
  const p = papers.get(id);
  const job = useJob(["read_paper", "read_text"], id);
  const elsewhere = everything.papers.get(id);
  if (!p && elsewhere) return <InOtherArea type="paper" id={id} title={elsewhere.title} />;
  if (!p) return <Loading what="This paper is not in your library." back="/papers" label="Back to papers" />;
  const read = () => actions.queue("read_paper", { type: "paper", id });
  const doi = p.doi ? `https://doi.org/${encodeURI(p.doi)}` : "";
  const apa = p.summary?.apa;
  const shared = everything.paperLinks.filter((l) => l.paper_id === id).length > 1;
  return (
    <>
      <Hero>
        <HeroBack href="/papers">Papers</HeroBack>
        <h1>{p.title}</h1>
        <p>{[p.authors.join(", "), p.year, p.venue].filter(Boolean).join(" · ")}</p>
        <div className="row">
          <AccessBadge paper={p} />
          {p.full_text_url ? (
            <Ext className="btn hero-solid" href={p.full_text_url}>
              Open full text
            </Ext>
          ) : null}
          {doi ? (
            <Ext className="btn hero-line" href={doi}>
              DOI
            </Ext>
          ) : p.url ? (
            <Ext className="btn hero-line" href={p.url}>
              Source page
            </Ext>
          ) : null}
          <button className="pri" disabled={job?.status === "waiting"} onClick={read}>
            {job?.status === "waiting" ? "Reading requested" : p.status === "done" ? "Read again" : "Read and summarise"}
          </button>
        </div>
      </Hero>
      <div className="wrap">
        <div className="cols" style={{ marginTop: 8 }}>
          <div className="read">
            <JobNote
              job={job}
              running="Claude is reading this paper."
              onRetry={job?.kind === "read_text" ? undefined : read}
            />
            {p.status === "done" ? <Summary paper={p} /> : <NotRead paper={p} asked={!!job} />}
          </div>
          <aside>
            <div className="card">
              <label htmlFor="my_status" style={{ marginTop: 0 }}>
                My reading status
              </label>
              <select id="my_status" value={p.my_status} onChange={(e) => actions.setPaperStatus(id, e.target.value)}>
                {["", "to-read", "reading", "read"].map((k) => (
                  <option key={k} value={k}>
                    {MY_STATUS[k]}
                  </option>
                ))}
              </select>
              {apa ? (
                <>
                  <h4 className="lbl">Reference</h4>
                  <p className="small" style={{ margin: "0 0 8px" }}>
                    {apa}
                  </p>
                  <CopyButton text={apa}>Copy reference</CopyButton>
                </>
              ) : null}
              {p.status === "done" ? (
                <div style={{ marginTop: 10 }}>
                  <CopyButton text={() => paperAsText(p)}>Copy summary as text</CopyButton>
                </div>
              ) : null}
            </div>
            <Notes target={{ type: "paper", id }} />
            <AskBox type="paper" id={id} placeholder="e.g. How did they collect their data, and could I reuse the method?" />
            <SimilarPapers paper={p} />
            <InAreas type="paper" id={id} />
            <p style={{ marginTop: 30 }}>
              <ConfirmButton
                ask={shared ? "Click again to remove it from every area" : "Click again to remove"}
                onConfirm={async () => {
                  if (await actions.deletePaper(id)) router.push("/papers");
                }}
              >
                Remove from library
              </ConfirmButton>
            </p>
          </aside>
        </div>
      </div>
    </>
  );
}

const NotRead = ({ paper: p, asked }: { paper: PaperRow; asked: boolean }) => (
  <>
    {asked ? null : (
      <div className="note">
        Not read yet. Press <b>Read and summarise</b>: Claude searches the web for the paper, reads the full text if it is openly available, tells you if
        it is not, and writes an academic summary.
      </div>
    )}
    {p.input ? <p className="mute small">As entered: {p.input}</p> : null}
    {p.why ? <p>{p.why}</p> : null}
    <UploadBox paper={p} />
  </>
);

function Summary({ paper: p }: { paper: PaperRow }) {
  const { theories } = useLibrary();
  const s = p.summary ?? {};
  const d = s.design;
  const full = p.access === "full";
  return (
    <>
      {full ? null : (
        <>
          <div className="warn">
            <b>
              {p.access === "none"
                ? "The paper was not found online."
                : p.access === "unknown"
                  ? "The full text was not checked."
                  : "The full paper was not available."}
            </b>{" "}
            {p.access_note} This summary relies on{" "}
            {p.access === "none" || p.access === "unknown" ? "what Claude already knows" : "the abstract and other descriptions"}, so treat methods and
            numbers with care and check them in the paper itself.
          </div>
          <UploadBox paper={p} />
        </>
      )}
      <p className="tldr">{s.tldr}</p>
      <div className="facts">
        <div>
          <b>Type</b>
          {s.paperType}
        </div>
        <div>
          <b>Design</b>
          {d?.design}
        </div>
        <div>
          <b>Evidence strength</b>
          {s.evidenceStrength}
        </div>
        <div>
          <b>Summary confidence</b>
          {s.confidence}
        </div>
      </div>
      <Section title="Research question" show={s.researchQuestion}>
        <Paras text={s.researchQuestion} />
      </Section>
      <Section title="Context and gap" show={s.context}>
        <Paras text={s.context} />
      </Section>
      <Section title="Theory" show={s.theories?.length}>
        <List items={s.theories}>
          {(t) => {
            const page = theoryNamed(t.name, theories);
            return (
              <>
                <b>{t.name}</b>: {t.howUsed}{" "}
                {page ? (
                  <Link className="small" href={`/theories/${page.slug}`}>
                    Study page: {page.name}
                  </Link>
                ) : null}
              </>
            );
          }}
        </List>
      </Section>
      <Section title="Hypotheses and propositions" show={s.hypotheses?.length}>
        <List items={s.hypotheses} />
      </Section>
      <Section title="Method" show={d?.sample || d?.analysis || d?.measures?.length}>
        {d?.sample ? (
          <p>
            <b>Sample.</b> {d.sample}
          </p>
        ) : null}
        {d?.measures?.length ? <Table head={["Construct", "Instrument"]} rows={d.measures.map((m) => [m.construct, m.instrument])} /> : null}
        {d?.analysis ? (
          <p>
            <b>Analysis.</b> {d.analysis}
          </p>
        ) : null}
      </Section>
      <Section title="Findings" show={s.findings?.length}>
        <List items={s.findings}>
          {(f) => (
            <>
              {f.finding}
              {f.evidence ? <div className="mute small">{f.evidence}</div> : null}
            </>
          )}
        </List>
      </Section>
      <Section title="Contributions" show={s.contributions?.length}>
        <List items={s.contributions} />
      </Section>
      <Section title="Limitations the authors state" show={s.limitationsAuthors?.length}>
        <List items={s.limitationsAuthors} />
      </Section>
      <Section title="Critical appraisal" show={s.critique?.length || s.evidenceNote}>
        <List items={s.critique} />
        {s.evidenceNote ? (
          <p className="small">
            <b>Evidence strength:</b> {s.evidenceNote}
          </p>
        ) : null}
      </Section>
      <Section title="Key concepts" show={s.keyConcepts?.length}>
        <Table head={["Term", "Definition"]} rows={(s.keyConcepts ?? []).map((k) => [<b key="t">{k.term}</b>, k.definition])} />
      </Section>
      <Section title="For your research" note show={s.relevance || s.useInMyWork?.length}>
        <Paras text={s.relevance} />
        <List items={s.useInMyWork} />
      </Section>
      <WhyHere type="paper" id={p.id} known={!!(s.relevance || s.useInMyWork?.length)} />
      <Section title="Open questions" show={s.openQuestions?.length}>
        <List items={s.openQuestions} />
      </Section>
      <Section title="References to follow" show={s.keyReferences?.length}>
        <div className="list">
          {s.keyReferences?.map((r, i) => (
            <div className="item" key={i}>
              <div>
                <b>{r.title}</b>
                <div className="mute small">{[r.authors, r.year].filter(Boolean).join(" · ")}</div>
                <p className="small" style={{ margin: "4px 0 0" }}>
                  {r.why}
                </p>
              </div>
              <div className="side">
                <AddPaperButton paper={{ title: r.title, authors: r.authors, year: r.year, origin: "reference" }} />
              </div>
            </div>
          ))}
        </div>
      </Section>
      <Sources sources={p.sources} />
      <p className="mute small">
        Read by Claude {formatDate(p.read_at)}
        {p.full_text_source === "pdf" ? " from your PDF" : p.full_text_source === "paste" ? " from the text you pasted" : ""}. Summaries can contain
        mistakes; check key claims against the paper.
      </p>
      {full ? (
        <details className="box">
          <summary>Re-read from your own PDF</summary>
          <UploadBox paper={p} />
        </details>
      ) : null}
    </>
  );
}

/** For an item that was added to this area later: asks why it matters here, and shows what was written for other areas. */
export function WhyHere({ type, id, known }: { type: "paper" | "researcher"; id: string; known: boolean }) {
  const { everything, areas, profile, actions } = useLibrary();
  const job = useJob("relate", id);
  const links = type === "paper" ? everything.paperLinks.filter((l) => l.paper_id === id) : everything.researcherLinks.filter((l) => l.researcher_id === id);
  const others = links.filter((l) => l.area_id !== profile?.id && l.relevance?.relevance);
  const ask = () => actions.queue("relate", { type, id });
  return (
    <>
      {known || !links.length ? null : (
        <section className="sec">
          <h3>For your research</h3>
          {job ? (
            <JobNote job={job} running="Claude is writing why this matters for this area." onRetry={ask} />
          ) : (
            <button className="sm" onClick={ask}>
              Explain why it matters for {areaName(profile)}
            </button>
          )}
        </section>
      )}
      {others.length ? (
        <details className="box">
          <summary>Why it matters for your other areas</summary>
          {others.map((l) => (
            <div key={l.id}>
              <h4 className="lbl">{areaName(areas.find((a) => a.id === l.area_id))}</h4>
              <Paras text={l.relevance?.relevance} />
              <List items={l.relevance?.useInMyWork} />
            </div>
          ))}
        </details>
      ) : null}
    </>
  );
}

function SimilarPapers({ paper: p }: { paper: PaperRow }) {
  const { actions } = useLibrary();
  const job = useJob("similar_papers", p.id);
  const find = () => actions.queue("similar_papers", { type: "paper", id: p.id });
  return (
    <section className="sec">
      <h3>Similar papers</h3>
      {p.similar_papers.length ? (
        <div className="list">
          {p.similar_papers.map((x, i) => (
            <div className="item" style={{ gridTemplateColumns: "1fr" }} key={i}>
              <div>
                <b>
                  <Ext href={x.url}>{x.title}</Ext>
                </b>
                <div className="mute small">
                  {[x.authors, x.year, x.venue].filter(Boolean).join(" · ")} {x.relation ? <span className="chip">{x.relation}</span> : null}
                </div>
                <p className="small" style={{ margin: "4px 0" }}>
                  {x.why}
                </p>
                <AddPaperButton paper={{ title: x.title, authors: x.authors, year: x.year, venue: x.venue, url: x.url, origin: "similar" }} />
              </div>
            </div>
          ))}
        </div>
      ) : null}
      {job ? (
        <JobNote job={job} running="Claude is searching for related work." onRetry={find} />
      ) : (
        <button className="sm" onClick={find}>
          {p.similar_papers.length ? "Search again" : "Find similar papers"}
        </button>
      )}
    </section>
  );
}
