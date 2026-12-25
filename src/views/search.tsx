"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { TargetLabel } from "@/components/notes";
import { List } from "@/components/ui";
import { useKept, useLibrary } from "@/lib/library";
import { authorLine, norm } from "@/lib/text";

export function SearchView() {
  const { theories, papers, researchers, guide, notes } = useLibrary();
  const [query] = useKept("search", "");
  const q = norm(query);
  if (q.length < 2) {
    return (
      <div className="wrap read">
        <h1 style={{ marginTop: 30 }}>Search</h1>
        <p className="mute">Type in the search box at the top to search theories, papers, researchers, the glossary and your notes.</p>
      </div>
    );
  }
  const has = (...texts: (string | undefined)[]) => norm(texts.join(" ")).includes(q);
  const found = {
    theories: theories.filter((t) => has(t.name, t.content?.originators, t.content?.short, t.content?.core, t.content?.plain, ...(t.content?.constructs ?? []).map((c) => c.term))),
    papers: [...papers.values()].filter((p) =>
      has(p.title, ...p.authors, p.year, p.venue, p.doi, p.summary?.tldr, ...(p.summary?.theories ?? []).map((x) => x.name), ...(p.summary?.keyConcepts ?? []).map((x) => x.term)),
    ),
    people: [...researchers.values()].filter((r) => has(r.name, r.affiliation, r.profile?.bio, ...(r.profile?.areas ?? []))),
    glossary: (guide?.content.glossary ?? []).filter((x) => has(x.term, x.def)),
    notes: notes.filter((n) => has(n.text)),
  };
  const block = (title: string, n: number, body: ReactNode) =>
    n ? (
      <section>
        <h2>
          {title} · {n}
        </h2>
        {body}
      </section>
    ) : null;
  return (
    <div className="wrap read" style={{ maxWidth: 900 }}>
      <h1 style={{ marginTop: 30 }}>Results for “{query}”</h1>
      {block(
        "Theories",
        found.theories.length,
        <List items={found.theories}>
          {(t) => (
            <>
              <Link href={`/theories/${t.slug}`}>{t.name}</Link>
              <div className="small mute">{t.content?.short}</div>
            </>
          )}
        </List>,
      )}
      {block(
        "Papers",
        found.papers.length,
        <List items={found.papers}>
          {(p) => (
            <>
              <Link href={`/papers/${p.id}`}>{p.title}</Link>{" "}
              <span className="mute small">
                {authorLine(p.authors)} {p.year}
              </span>
            </>
          )}
        </List>,
      )}
      {block("Researchers", found.people.length, <List items={found.people}>{(r) => <Link href={`/researchers/${r.id}`}>{r.name}</Link>}</List>)}
      {block(
        "Glossary",
        found.glossary.length,
        <List items={found.glossary}>
          {(x) => (
            <>
              <b>{x.term}</b>: {x.def}
            </>
          )}
        </List>,
      )}
      {block(
        "Notes",
        found.notes.length,
        <List items={found.notes}>
          {(n) => (
            <>
              {n.text.slice(0, 240)}{" "}
              <span className="small">
                <TargetLabel note={n} />
              </span>
            </>
          )}
        </List>,
      )}
      {Object.values(found).some((x) => x.length) ? null : <p className="mute">Nothing found.</p>}
    </div>
  );
}
