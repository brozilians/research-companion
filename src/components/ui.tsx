"use client";

import Link from "next/link";
import { useState, type ReactNode } from "react";
import { isHttps, type Source } from "@/schemas";
import { paragraphs } from "@/lib/text";
import { useLibrary } from "@/lib/library";

export const Hero = ({ children }: { children: ReactNode }) => (
  <div className="hero">
    <div className="wrap">{children}</div>
  </div>
);

export const HeroBack = ({ href, children }: { href: string; children: ReactNode }) => (
  <p className="small" style={{ margin: "0 0 8px" }}>
    <Link href={href} style={{ color: "#fff" }}>
      ← {children}
    </Link>
  </p>
);

/** Only https links can be clicked. Anything else is shown as text. */
export const Ext = ({ href, className, children }: { href?: string | null; className?: string; children: ReactNode }) =>
  isHttps(href) ? (
    <a href={href} className={className} target="_blank" rel="noopener noreferrer">
      {children}
    </a>
  ) : (
    <>{children}</>
  );

export const Paras = ({ text }: { text?: string }) => paragraphs(text).map((p, i) => <p key={i}>{p}</p>);

export function List<T>({ items, children }: { items?: T[]; children?: (item: T) => ReactNode }) {
  if (!items?.length) return null;
  return (
    <ul>
      {items.map((x, i) => (
        <li key={i}>{children ? children(x) : String(x)}</li>
      ))}
    </ul>
  );
}

/** A titled section that disappears when there is nothing to show. */
export function Section({ title, show = true, note, children }: { title: string; show?: unknown; note?: boolean; children: ReactNode }) {
  if (!show || (Array.isArray(show) && !show.length)) return null;
  return (
    <section className={note ? "sec note" : "sec"}>
      <h3 style={note ? { marginTop: 4 } : undefined}>{title}</h3>
      {children}
    </section>
  );
}

/** A table that turns into labelled rows on a phone. */
export function Table({ head, rows }: { head: string[]; rows: ReactNode[][] }) {
  return (
    <table className="stack">
      <thead>
        <tr>
          {head.map((h) => (
            <th key={h}>{h}</th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((row, i) => (
          <tr key={i}>
            {row.map((cell, j) => (
              <td key={j} data-l={head[j]}>
                {cell}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export function CopyButton({ text, className = "sm", children }: { text: string | (() => string); className?: string; children: ReactNode }) {
  const { actions } = useLibrary();
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      className={className}
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(typeof text === "string" ? text : text());
          setCopied(true);
          setTimeout(() => setCopied(false), 1500);
        } catch {
          actions.say("Copy was blocked here. Select the text and copy it yourself.");
        }
      }}
    >
      <span aria-live="polite">{copied ? "Copied" : children}</span>
    </button>
  );
}

/** The first click asks, the second click does it. Moving away cancels. */
export function ConfirmButton({ onConfirm, ask, disabled, children }: { onConfirm: () => unknown; ask: string; disabled?: boolean; children: ReactNode }) {
  const [asking, setAsking] = useState(false);
  return (
    <button
      type="button"
      className="sm ghost"
      disabled={disabled}
      onBlur={() => setAsking(false)}
      onClick={() => {
        if (asking) void onConfirm();
        setAsking(!asking);
      }}
    >
      {asking ? ask : children}
    </button>
  );
}

export const Sources = ({ sources }: { sources: Source[] }) =>
  sources.length ? (
    <details className="box">
      <summary>Web sources Claude used</summary>
      <div className="srcs">
        {sources.map((s, i) => (
          <Ext key={i} href={s.url}>
            {s.title || s.url}
          </Ext>
        ))}
      </div>
    </details>
  ) : null;

export const Progress = ({ part, whole }: { part: number; whole: number }) => (
  <div className="prog" role="progressbar" aria-label="Progress" aria-valuemin={0} aria-valuemax={whole} aria-valuenow={part}>
    <i style={{ width: `${whole ? Math.round((100 * part) / whole) : 0}%` }} />
  </div>
);

export function Loading({ what, back, label }: { what: string; back: string; label: string }) {
  const { loaded } = useLibrary();
  return (
    <div className="wrap">
      <p style={{ padding: "40px 0" }}>
        {loaded ? what : "Loading…"} <Link href={back}>{label}</Link>
      </p>
    </div>
  );
}

export const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;
