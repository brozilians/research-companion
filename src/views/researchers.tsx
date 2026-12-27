"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { InAreas, InOtherArea } from "@/components/areas";
import { JobNote } from "@/components/claude";
import { Notes } from "@/components/notes";
import { AddPaperButton } from "@/components/papers";
import { ConfirmButton, Ext, Hero, HeroBack, List, Loading, Paras, plural, Section, Sources } from "@/components/ui";
import { isRunning } from "@/lib/jobs";
import { useJob, useLibrary } from "@/lib/library";
import { papersByPerson, type ResearcherRow } from "@/lib/model";
import { formatDate, initials } from "@/lib/text";
import { WhyHere } from "@/views/papers";

export function ResearchersView() {
  const { researchers, jobs, actions } = useLibrary();
  const router = useRouter();
  const all = [...researchers.values()].sort((a, b) => a.name.localeCompare(b.name));
  const pending = all.filter((r) => r.status !== "done" && !jobs.some((j) => j.target_id === r.id && j.status === "waiting"));
  return (
    <>
      <Hero>
        <h1>Researchers</h1>
        <p>
          The people whose work you follow. Each profile covers their research programme, key contributions and works, methods, critiques and how it bears
          on your questions.
        </p>
        {pending.length ? (
          <button className="pri" onClick={() => actions.queueMany("profile_researcher", pending.map((r) => ({ type: "researcher", id: r.id })))}>
            Profile {plural(pending.length, "researcher")}
          </button>
        ) : null}
      </Hero>
      <div className="wrap">
        <details className="box" open={!all.length}>
          <summary>Follow a researcher</summary>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const form = new FormData(e.currentTarget);
              const get = (k: string) => String(form.get(k)).trim();
              const id = get("name") && (await actions.follow(get("name"), get("affiliation"), get("note")));
              if (id) router.push(`/researchers/${id}`);
            }}
          >
            <div className="grid" style={{ gap: "0 16px" }}>
              <div>
                <label htmlFor="r_name">Name</label>
                <input id="r_name" name="name" required maxLength={300} />
              </div>
              <div>
                <label htmlFor="r_aff">
                  Affiliation <small>optional, helps to find the right person</small>
                </label>
                <input id="r_aff" name="affiliation" maxLength={500} />
              </div>
            </div>
            <label htmlFor="r_note">
              Why you follow them <small>optional</small>
            </label>
            <input id="r_note" name="note" maxLength={5000} />
            <div className="row" style={{ margin: "12px 0" }}>
              <button className="pri sm" type="submit">
                Follow and profile
              </button>
            </div>
          </form>
        </details>
        <div className="grid" style={{ marginTop: 16 }}>
          {all.map((r) => (
            <Card key={r.id} person={r} />
          ))}
          {all.length ? null : <p className="mute">You do not follow anyone yet.</p>}
        </div>
      </div>
    </>
  );
}

function Card({ person: r }: { person: ResearcherRow }) {
  const job = useJob("profile_researcher", r.id);
  const bio = r.profile?.bio ?? "";
  return (
    <Link className="card person" href={`/researchers/${r.id}`} style={{ textDecoration: "none", color: "inherit" }}>
      <div className="av" aria-hidden>
        {initials(r.name)}
      </div>
      <div>
        <h3 style={{ margin: 0 }}>{r.name}</h3>
        <p className="mute small" style={{ margin: "2px 0 6px" }}>
          {r.profile?.position || r.affiliation}
        </p>
        {job && isRunning(job) ? (
          <span className="badge b-busy pulse">Profiling now</span>
        ) : r.status === "done" ? (
          <p className="small" style={{ margin: 0 }}>
            {bio.length > 180 ? `${bio.slice(0, 180)}…` : bio}
          </p>
        ) : job?.status === "failed" ? (
          <span className="badge b-none">Profile failed</span>
        ) : (
          <span className="badge b-new">{job ? "Waiting for Claude" : "Not profiled yet"}</span>
        )}
      </div>
    </Link>
  );
}

export function ResearcherView({ id }: { id: string }) {
  const { researchers, papers, everything, actions } = useLibrary();
  const router = useRouter();
  const r = researchers.get(id);
  const job = useJob("profile_researcher", id);
  const elsewhere = everything.researchers.get(id);
  if (!r && elsewhere) return <InOtherArea type="researcher" id={id} title={elsewhere.name} />;
  if (!r) return <Loading what="You do not follow this person." back="/researchers" label="Back to researchers" />;
  const p = r.profile ?? {};
  const build = () => actions.queue("profile_researcher", { type: "researcher", id });
  const mine = papersByPerson(r.name, papers.values());
  return (
    <>
      <Hero>
        <HeroBack href="/researchers">Researchers</HeroBack>
        <div className="person">
          <div className="av" aria-hidden style={{ background: "transparent", color: "#fff", borderColor: "#cbbcd6" }}>
            {initials(r.name)}
          </div>
          <div>
            <h1>{r.name}</h1>
            <p style={{ margin: 0 }}>{p.position || r.affiliation}</p>
          </div>
        </div>
        <div className="row" style={{ marginTop: 14 }}>
          <button className="pri" disabled={job?.status === "waiting"} onClick={build}>
            {job?.status === "waiting" ? "Profile requested" : r.status === "done" ? "Update profile" : "Build profile"}
          </button>
          {p.homepage ? (
            <Ext className="btn hero-line" href={p.homepage}>
              Homepage
            </Ext>
          ) : null}
        </div>
      </Hero>
      <div className="wrap">
        <div className="cols" style={{ marginTop: 8 }}>
          <div className="read">
            <JobNote job={job} running="Claude is searching for their work and writing the profile." onRetry={build} />
            {r.status === "done" ? (
              <Profile person={r} />
            ) : job ? null : (
              <div className="note">
                No profile yet. Press <b>Build profile</b>.
              </div>
            )}
          </div>
          <aside>
            {r.note ? (
              <div className="note small">
                <b>Why you follow them:</b> {r.note}
              </div>
            ) : null}
            <section className="sec">
              <h3>In your library</h3>
              {mine.length ? (
                <List items={mine}>
                  {(x) => (
                    <>
                      <Link href={`/papers/${x.id}`}>{x.title}</Link> <span className="mute small">{x.year}</span>
                    </>
                  )}
                </List>
              ) : (
                <p className="mute small">None of their papers yet.</p>
              )}
            </section>
            <Notes target={{ type: "researcher", id }} />
            <InAreas type="researcher" id={id} />
            <p style={{ marginTop: 30 }}>
              <ConfirmButton
                ask={everything.researcherLinks.filter((l) => l.researcher_id === id).length > 1 ? "Click again to unfollow in every area" : "Click again to unfollow"}
                onConfirm={async () => {
                  if (await actions.unfollow(id)) router.push("/researchers");
                }}
              >
                Unfollow
              </ConfirmButton>
            </p>
          </aside>
        </div>
      </div>
    </>
  );
}

function Profile({ person: r }: { person: ResearcherRow }) {
  const p = r.profile ?? {};
  const chips = (items: string[]) => (
    <p>
      {items.map((x, i) => (
        <span className="chip" key={i}>
          {x}
        </span>
      ))}
    </p>
  );
  return (
    <>
      <p className="tldr">{p.bio}</p>
      {p.areas?.length ? chips(p.areas) : null}
      <Section title="Research programme" show={p.trajectory}>
        <Paras text={p.trajectory} />
      </Section>
      <Section title="Key contributions" show={p.keyContributions?.length}>
        {p.keyContributions?.map((c, i) => (
          <p key={i}>
            <b>{c.contribution.replace(/\.$/, "")}.</b> {c.explanation}
          </p>
        ))}
      </Section>
      <Section title="Theories" show={p.theories?.length}>
        <List items={p.theories}>
          {(t) => (
            <>
              <b>{t.name}</b> <span className="mute small">{t.role}</span>
            </>
          )}
        </List>
      </Section>
      <Section title="Key works" show={p.keyWorks?.length}>
        <div className="list">
          {p.keyWorks?.map((w, i) => (
            <div className="item" key={i}>
              <div>
                <b>{w.title}</b>
                <div className="mute small">{[w.year, w.venue].filter(Boolean).join(" · ")}</div>
                <p className="small" style={{ margin: "4px 0 0" }}>
                  {w.why}
                </p>
              </div>
              <div className="side">
                <AddPaperButton paper={{ title: w.title, authors: r.name, year: w.year, venue: w.venue, origin: "researcher" }} />
              </div>
            </div>
          ))}
        </div>
      </Section>
      <Section title="Recent work" show={p.recentWork?.length}>
        <List items={p.recentWork}>
          {(w) => (
            <>
              <b>{w.title}</b> <span className="mute small">{[w.year, w.venue].filter(Boolean).join(" · ")}</span>
              <div className="small">{w.gist}</div>
            </>
          )}
        </List>
      </Section>
      <Section title="Methods they use" show={p.methods?.length}>
        <List items={p.methods} />
      </Section>
      <Section title="Debates and critiques" show={p.critiques?.length}>
        <List items={p.critiques} />
      </Section>
      <Section title="For your research" note show={p.howRelates}>
        <Paras text={p.howRelates} />
      </Section>
      <WhyHere type="researcher" id={r.id} known={!!p.howRelates} />
      <Section title="Read their work in this order" show={p.readingOrder?.length}>
        <ol className="steps">
          {p.readingOrder?.map((x, i) => (
            <li key={i}>
              <b>{x.title}</b>
              <div className="small">{x.why}</div>
            </li>
          ))}
        </ol>
      </Section>
      <Section title="Frequent collaborators" show={p.collaborators?.length}>
        {chips(p.collaborators ?? [])}
      </Section>
      <Sources sources={r.sources} />
      <p className="mute small">
        Profile by Claude {formatDate(r.read_at)} · confidence {p.confidence}. Check key claims before you rely on them.
      </p>
    </>
  );
}
