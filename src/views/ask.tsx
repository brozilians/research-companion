"use client";

import { useRef, useState } from "react";
import { PromptToCopy } from "@/components/claude";
import { NoteItem } from "@/components/notes";
import { Hero } from "@/components/ui";
import { isRunning, JOB_PROMPTS } from "@/lib/jobs";
import { useKept, useLibrary } from "@/lib/library";

/** Starting points made from the user's own focus and library, never from a fixed field. */
function useSuggestions(): string[] {
  const { profile, theories } = useLibrary();
  const question = profile?.questions[0];
  const [first, second] = theories;
  return [
    question ? `What does my library already say about this question: ${question}` : "What are the main positions in my field, and where do they disagree?",
    question
      ? `Which theory fits this question best, and what is the strongest counter-argument: ${question}`
      : "Which theory should I start with, and what is the strongest argument against it?",
    first && second ? `How do ${first.name} and ${second.name} differ, and how could I separate them in a study?` : "Suggest a study design for my main research question, with its weak points.",
    "Which papers in my library have the weakest evidence, and why?",
    "What important work is missing from my library?",
    profile?.name ? `What would a critical reviewer attack first in my work on ${profile.name}?` : "What would a critical reviewer attack first in my project?",
  ];
}

export function AskView() {
  const { jobs, notes, actions } = useLibrary();
  const [question, setQuestion] = useKept("ask-field", "");
  const [busy, setBusy] = useState(false);
  const box = useRef<HTMLTextAreaElement>(null);
  const suggestions = useSuggestions();
  const open = jobs.filter((j) => j.kind === "ask" && !j.target_id && j.status === "waiting");
  const answers = notes.filter((n) => n.target_type === "ask");
  return (
    <>
      <Hero>
        <h1>Ask Claude</h1>
        <p>
          Your research thinking partner. Claude answers from your field guide, theory pages, paper summaries and notes, so its answers get better as you
          add to them. It can also search the web for new work.
        </p>
      </Hero>
      <div className="wrap read" style={{ maxWidth: 860 }}>
        <form
          style={{ marginTop: 20 }}
          onSubmit={async (e) => {
            e.preventDefault();
            if (!question.trim()) return;
            setBusy(true);
            if (await actions.queue("ask", undefined, question.trim())) setQuestion("");
            setBusy(false);
          }}
        >
          <label htmlFor="ask_field" style={{ marginTop: 0 }}>
            Your question
          </label>
          <textarea
            id="ask_field"
            ref={box}
            maxLength={5000}
            placeholder="Ask about theories, papers, methods, arguments for your own work…"
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
          />
          <div className="row" style={{ marginTop: 10, justifyContent: "flex-end" }}>
            <button className="pri" type="submit" disabled={busy}>
              Ask
            </button>
          </div>
        </form>
        {open.length ? (
          <div className="note" role="status">
            {open.map((j) => (
              <p key={j.id}>
                <b>{isRunning(j) ? "Being answered:" : "Waiting for Claude:"}</b> {j.question}
              </p>
            ))}
            <p className="small mute">Claude answers in your chat with it. The answer also appears here once it is saved.</p>
            <PromptToCopy prompt={JOB_PROMPTS.ask} />
          </div>
        ) : null}
        <p className="small mute" style={{ marginTop: 18 }}>
          Try one of these:
        </p>
        <div className="chips">
          {suggestions.map((s) => (
            <button
              key={s}
              className="sm"
              onClick={() => {
                setQuestion(s);
                box.current?.focus();
              }}
            >
              {s}
            </button>
          ))}
        </div>
        {answers.length ? <h2>Answers</h2> : null}
        {answers.map((n) => (
          <NoteItem key={n.id} note={n} />
        ))}
        <p className="small mute" style={{ marginTop: 24 }}>
          Answers can contain mistakes. Check claims and references before you use them. Saved answers also appear under Notes.
        </p>
      </div>
    </>
  );
}
