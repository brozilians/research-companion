"use client";

import Link from "next/link";
import { useKept, useLibrary, type NoteTarget } from "@/lib/library";
import type { NoteRow } from "@/lib/model";
import { formatDate } from "@/lib/text";
import { ConfirmButton, CopyButton } from "@/components/ui";

export const isOn = (n: NoteRow, target: NoteTarget) => n.target_type === target.type && n.target_id === ("id" in target ? target.id : null);

export function NoteForm({ target }: { target: NoteTarget }) {
  const { actions } = useLibrary();
  const [text, setText] = useKept(`note-${target.type}-${"id" in target ? target.id : ""}`, "");
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        if (text.trim() && (await actions.addNote(target, text.trim()))) setText("");
      }}
    >
      <textarea aria-label="Your note" placeholder="Your comment, critique, quote or idea" maxLength={50000} value={text} onChange={(e) => setText(e.target.value)} />
      <div className="row" style={{ marginTop: 8 }}>
        <button className="pri sm" type="submit">
          Save note
        </button>
      </div>
    </form>
  );
}

export function NoteItem({ note, label }: { note: NoteRow; label?: boolean }) {
  const { actions } = useLibrary();
  return (
    <div className="cmt">
      {label ? (
        <div className="small" style={{ marginBottom: 4 }}>
          <TargetLabel note={note} />
        </div>
      ) : null}
      {note.text}
      <div className="mute">
        {formatDate(note.created_at)}
        {note.author === "claude" ? " · answer saved from Claude" : ""} ·{" "}
        <ConfirmButton ask="Click again to delete" onConfirm={() => actions.deleteNote(note.id)}>
          Delete
        </ConfirmButton>{" "}
        {note.author === "claude" ? (
          <CopyButton className="sm ghost" text={note.text}>
            Copy
          </CopyButton>
        ) : null}
      </div>
    </div>
  );
}

export function Notes({ target, title = "Your notes" }: { target: NoteTarget; title?: string }) {
  const { notes } = useLibrary();
  const mine = notes.filter((n) => isOn(n, target));
  return (
    <section className="sec">
      <h3>{title}</h3>
      <NoteForm target={target} />
      {mine.length ? mine.map((n) => <NoteItem key={n.id} note={n} />) : <p className="mute small">No notes yet.</p>}
    </section>
  );
}

/** What a note is about, with a link to it. */
export function TargetLabel({ note }: { note: NoteRow }) {
  const { theories, everything } = useLibrary();
  const { papers, researchers } = everything;
  const id = note.target_id ?? "";
  switch (note.target_type) {
    case "paper":
      return papers.has(id) ? <Link href={`/papers/${id}`}>{papers.get(id)?.title}</Link> : <>A removed paper</>;
    case "theory": {
      const t = theories.find((x) => x.id === id);
      return t ? <Link href={`/theories/${t.slug}`}>{t.name}</Link> : <>A removed theory</>;
    }
    case "researcher":
      return researchers.has(id) ? <Link href={`/researchers/${id}`}>{researchers.get(id)?.name}</Link> : <>A removed researcher</>;
    case "guide":
      return <Link href="/guide">The field guide</Link>;
    case "ask":
      return <Link href="/ask">Ask Claude</Link>;
    default:
      return <span className="mute">General note</span>;
  }
}
