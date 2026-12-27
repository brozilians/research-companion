"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { isRunning, JOB_PROMPTS } from "@/lib/jobs";
import { useJob, useKept, useLibrary, type NewPaper } from "@/lib/library";
import { findPaper, type PaperRow } from "@/lib/model";
import { pdfText } from "@/lib/pdf";
import { countWords, findDoi, MAX_TEXT, MIN_WORDS } from "@/lib/text";
import { OpenInClaude } from "@/components/claude";
import { CopyButton } from "@/components/ui";

/** How much of the paper was read. "Full text read" is shown only when that is true. */
export function AccessBadge({ paper }: { paper: PaperRow }) {
  const job = useJob(["read_paper", "read_text"], paper.id);
  if (job && isRunning(job)) return <span className="badge b-busy pulse">Reading now</span>;
  if (paper.status !== "done") {
    if (job?.status === "failed") return <span className="badge b-none">Reading failed</span>;
    return <span className="badge b-new">{job ? "Waiting for Claude" : "Not read yet"}</span>;
  }
  switch (paper.access) {
    case "full":
      return <span className="badge b-full">Full text read</span>;
    case "abstract":
      return <span className="badge b-abstract">Full paper not available · abstract only</span>;
    case "none":
      return <span className="badge b-none">Paper not found online</span>;
    default:
      return <span className="badge b-abstract">Full text not checked</span>;
  }
}

/** Adds a suggested work to the library, or links to it when it is already there. */
export function AddPaperButton({ paper, openLabel }: { paper: NewPaper; openLabel?: string }) {
  const { papers, everything, actions } = useLibrary();
  const [busy, setBusy] = useState(false);
  const wanted = { title: paper.title, doi: findDoi(paper.input) || findDoi(paper.url) };
  const known = findPaper(papers.values(), wanted);
  if (known) {
    return (
      <Link className="small" href={`/papers/${known.id}`}>
        {openLabel ?? "In your library"}
      </Link>
    );
  }
  return (
    <button
      className="sm"
      disabled={busy}
      onClick={async () => {
        setBusy(true);
        await actions.addPaper(paper);
        setBusy(false);
      }}
    >
      {findPaper(everything.papers.values(), wanted) ? "Add to this area" : "Add and read"}
    </button>
  );
}

/** Gives Claude the whole paper, from a PDF or pasted text. */
export function UploadBox({ paper }: { paper: PaperRow }) {
  const { actions } = useLibrary();
  const picker = useRef<HTMLInputElement>(null);
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);
  const [over, setOver] = useState(false);
  const [pasted, setPasted] = useKept(`paste-${paper.id}`, "");

  async function keep(text: string, source: "pdf" | "paste", pages: number) {
    if (text.length > MAX_TEXT) {
      setStatus("This text is too long to keep in one piece. Upload the chapter or part you need.");
      return false;
    }
    const parts = await actions.saveText(paper.id, text, source, pages);
    if (!parts) {
      setStatus("The text could not be saved. Your earlier summary is unchanged. Try again.");
      return false;
    }
    setStatus(
      `Got ${pages ? `${pages} pages, ` : ""}${countWords(text).toLocaleString()} words. Claude reads the whole paper once it is started. The text is deleted once it has been read, or after 7 days.`,
    );
    return true;
  }

  async function take(file?: File) {
    if (!file || busy) return;
    if (!/pdf/i.test(file.type) && !/\.pdf$/i.test(file.name)) return setStatus("That file is not a PDF.");
    setBusy(true);
    setStatus(`Opening ${file.name}…`);
    try {
      const { text, pages } = await pdfText(file, (i, n) => setStatus(`Taking out the text: page ${i} of ${n}…`));
      if (countWords(text) < MIN_WORDS) {
        setStatus("This PDF has almost no text in it (it may be a scanned image). Try another copy, or paste the text below.");
      } else await keep(text, "pdf", pages);
    } catch (e) {
      const locked = (e as Error)?.name === "PasswordException";
      setStatus(`This PDF could not be read${locked ? " because it has a password" : ""}. You can paste the text below instead.`);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div
      className={over ? "drop on" : "drop"}
      onDragOver={(e) => {
        e.preventDefault();
        setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setOver(false);
        void take(e.dataTransfer.files[0]);
      }}
    >
      <h3>{paper.access === "full" ? "Re-read from your own PDF" : "Have the PDF? Give Claude the full paper"}</h3>
      <p className="small">
        Drop the PDF here or choose it. The text is taken out in your browser, Claude reads the whole paper and rewrites this summary, and the page is
        then marked as read in full. The PDF itself is not stored.
      </p>
      <input
        ref={picker}
        type="file"
        accept="application/pdf,.pdf"
        hidden
        aria-label="Choose PDF"
        onChange={(e) => {
          void take(e.target.files?.[0]);
          e.target.value = "";
        }}
      />
      <div className="row">
        <button className="pri sm" disabled={busy} onClick={() => picker.current?.click()}>
          {busy ? "Taking out the text…" : "Choose PDF"}
        </button>
        {status.startsWith("Got ") ? (
          <>
            <OpenInClaude prompt={JOB_PROMPTS.read_text} />
            <CopyButton text={JOB_PROMPTS.read_text}>Copy prompt</CopyButton>
          </>
        ) : null}
      </div>
      {status ? (
        <p className={busy ? "small pulse" : "small"} role="status" style={{ marginBottom: 0 }}>
          {status}
        </p>
      ) : null}
      <details className="box">
        <summary>Or paste the paper’s text</summary>
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (countWords(pasted) < MIN_WORDS) return setStatus("That is too short to be a full paper. Paste the whole text.");
            setBusy(true);
            if (await keep(pasted, "paste", 0)) setPasted("");
            setBusy(false);
          }}
        >
          <textarea aria-label="Full text of the paper" placeholder="Paste the full text of the paper here" value={pasted} onChange={(e) => setPasted(e.target.value)} />
          <div className="row" style={{ margin: "8px 0 12px" }}>
            <button className="sm" type="submit" disabled={busy}>
              Use this text
            </button>
          </div>
        </form>
      </details>
    </div>
  );
}
