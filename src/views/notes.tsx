"use client";

import { NoteForm, NoteItem } from "@/components/notes";
import { Hero, plural } from "@/components/ui";
import { useKept, useLibrary } from "@/lib/library";
import { norm } from "@/lib/text";

export function NotesView() {
  const { notes } = useLibrary();
  const [query, setQuery] = useKept("note-search", "");
  const q = norm(query);
  const list = notes.filter((n) => !q || norm(n.text).includes(q));
  return (
    <>
      <Hero>
        <h1>Notes</h1>
        <p>Everything you have written or saved from Claude, across papers, theories, researchers and the field guide. Newest first.</p>
      </Hero>
      <div className="wrap read" style={{ maxWidth: 860 }}>
        <div className="row" style={{ margin: "16px 0" }}>
          <input
            type="search"
            aria-label="Search your notes"
            placeholder="Search your notes"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            style={{ maxWidth: 360 }}
          />
          <span className="mute small">{plural(list.length, "note")}</span>
        </div>
        <details className="box">
          <summary>Write a general note</summary>
          <NoteForm target={{ type: "general" }} />
          <br />
        </details>
        {list.map((n) => (
          <NoteItem key={n.id} note={n} label />
        ))}
        {list.length ? null : (
          <p className="mute">{notes.length ? "No note matches." : "No notes yet. Add notes on any paper, theory or researcher page, or save answers from Claude."}</p>
        )}
      </div>
    </>
  );
}
