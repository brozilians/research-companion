"use client";

import Link from "next/link";
import { useState } from "react";
import { claudeLink, EVERYTHING_PROMPT, isRunning, JOB_LABELS, JOB_PROMPTS, promptFor, type JobKind } from "@/lib/jobs";
import { useKept, useLibrary } from "@/lib/library";
import { areaName, type JobRow } from "@/lib/model";
import { CopyButton, Ext, plural } from "@/components/ui";

export const OpenInClaude = ({ prompt, className = "btn sm" }: { prompt: string; className?: string }) => (
  <Ext className={className} href={claudeLink(prompt)}>
    Open in Claude
  </Ext>
);

export function StartClaude() {
  const { actions } = useLibrary();
  const [busy, setBusy] = useState(false);
  return (
    <button
      type="button"
      className="sm pri"
      disabled={busy}
      onClick={async () => {
        setBusy(true);
        await actions.startClaude();
        setBusy(false);
      }}
    >
      {busy ? "Starting…" : "Start Claude"}
    </button>
  );
}

/** The prompt to send in Claude. When the user has set that up, the site starts their Claude instead. */
export function PromptToCopy({ prompt, help = true }: { prompt: string; help?: boolean }) {
  const { autoStart, starting } = useLibrary();
  if (autoStart && help) {
    return starting ? (
      <p className="small" style={{ marginBottom: 0 }}>
        <span className="pulse">Claude was started.</span> It usually picks the work up within a minute.
      </p>
    ) : (
      <div className="row" style={{ marginTop: 8 }}>
        <StartClaude />
        <OpenInClaude prompt={prompt} />
      </div>
    );
  }
  return (
    <div className="prompt">
      <p>
        <q>{prompt}</q>
      </p>
      <div className="row">
        <OpenInClaude prompt={prompt} className="btn sm pri" />
        <CopyButton text={prompt}>Copy prompt</CopyButton>
        {help ? (
          <Link className="small" href="/connect">
            Set up Claude
          </Link>
        ) : null}
      </div>
    </div>
  );
}

/** What is happening with one piece of work: waiting, being done, or failed. */
export function JobNote({ job, running, onRetry }: { job?: JobRow; running: string; onRetry?: () => void }) {
  const { autoStart } = useLibrary();
  if (!job) return null;
  if (job.status === "failed") {
    return (
      <div className="warn" role="status">
        <b>Claude could not finish this.</b> {job.error}{" "}
        {onRetry ? (
          <button className="sm" onClick={onRetry}>
            Try again
          </button>
        ) : null}
      </div>
    );
  }
  if (isRunning(job)) {
    return (
      <div className="note" role="status">
        <span className="pulse">{running}</span> This page updates by itself.
        {job.error ? <p className="small">The last try to save was refused: {job.error}</p> : null}
      </div>
    );
  }
  return (
    <div className="note" role="status">
      <b>Waiting for Claude.</b> {autoStart ? "" : "Open Claude and send this. "}The page updates by itself when the work is saved.
      <PromptToCopy prompt={JOB_PROMPTS[job.kind as JobKind]} />
    </div>
  );
}

function useJobName() {
  const { everything: all, areas, profile } = useLibrary();
  return (job: JobRow) => {
    const label = JOB_LABELS[job.kind as JobKind];
    const id = job.target_id ?? "";
    const about = job.kind === "ask" ? job.question : (all.papers.get(id)?.title ?? all.researchers.get(id)?.name ?? all.theories.get(id)?.name);
    // The list holds the work of every area, so work for another one says so.
    const elsewhere = job.area_id !== profile?.id && areas.find((a) => a.id === job.area_id);
    return `${label}${about ? `: ${about}` : ""}${elsewhere ? ` (${areaName(elsewhere)})` : ""}`;
  };
}

/** The bar at the top: messages, and the work that is waiting for Claude. */
export function JobBar() {
  const { message, autoStart, starting, actions, everything } = useLibrary();
  const { jobs } = everything;
  const [open, setOpen] = useKept("jobs-open", false);
  const nameOf = useJobName();
  const waiting = jobs.filter((j) => j.status === "waiting");
  const failed = jobs.filter((j) => j.status === "failed");
  if (!message && !waiting.length && !failed.length) return null;
  const running = waiting.find((j) => isRunning(j));
  const prompt = promptFor(waiting.map((j) => j.kind as JobKind));
  return (
    <div className="bar">
      {message ? (
        <div className="wrap" role="status">
          <span>{message}</span>
          <button className="sm" onClick={() => actions.say("")}>
            Dismiss
          </button>
        </div>
      ) : null}
      {waiting.length || failed.length ? (
        <div className="wrap">
          <span className={running ? "pulse" : undefined}>
            {running
              ? `Claude is working on: ${nameOf(running)}`
              : waiting.length
                ? `${plural(waiting.length, "job")} waiting for Claude`
                : `${plural(failed.length, "job")} could not be finished`}
          </span>
          {waiting.length ? (
            <>
              {autoStart ? running || starting ? null : <StartClaude /> : <OpenInClaude prompt={prompt} />}
              <CopyButton text={prompt}>Copy prompt</CopyButton>
            </>
          ) : null}
          <button className="sm" aria-expanded={open} onClick={() => setOpen(!open)}>
            {open ? "Hide" : "Show"}
          </button>
        </div>
      ) : null}
      {open ? (
        <div className="wrap">
          <ul className="queue">
            {[...failed, ...waiting].map((j) => (
              <li key={j.id}>
                <span>
                  {nameOf(j)}
                  {j.status === "failed" ? ` · failed: ${j.error}` : j.error ? ` · last try refused: ${j.error}` : ""}
                </span>
                <button className="sm" onClick={() => actions.dropJob(j.id)} aria-label={`Remove from the list: ${nameOf(j)}`}>
                  Remove
                </button>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
}

/** Questions about one paper or theory. The answer comes back as a note on the same page. */
export function AskBox({ type, id, placeholder }: { type: "paper" | "theory"; id: string; placeholder: string }) {
  const { jobs, actions } = useLibrary();
  const [question, setQuestion] = useKept(`ask-${id}`, "");
  const [busy, setBusy] = useState(false);
  const open = jobs.filter((j) => j.kind === "ask" && j.target_id === id && j.status === "waiting");
  return (
    <section className="sec">
      <h3>Ask Claude</h3>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          if (!question.trim()) return;
          setBusy(true);
          if (await actions.queue("ask", { type, id }, question.trim())) setQuestion("");
          setBusy(false);
        }}
      >
        <textarea aria-label="Your question" placeholder={placeholder} maxLength={5000} value={question} onChange={(e) => setQuestion(e.target.value)} />
        <div className="row" style={{ marginTop: 8 }}>
          <button className="sm" type="submit" disabled={busy}>
            Ask Claude
          </button>
        </div>
      </form>
      {open.length ? (
        <div className="note" role="status">
          {open.map((j) => (
            <p key={j.id} className="small">
              <b>{isRunning(j) ? "Being answered:" : "Waiting:"}</b> {j.question}
            </p>
          ))}
          <p className="small mute">The answer appears under Your notes.</p>
          <PromptToCopy prompt={open.length > 1 ? EVERYTHING_PROMPT : JOB_PROMPTS.ask} />
        </div>
      ) : null}
    </section>
  );
}
