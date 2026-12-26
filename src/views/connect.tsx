"use client";

import Link from "next/link";
import { useState, type ReactNode } from "react";
import { saveTask } from "@/app/(library)/claude-actions";
import { PromptToCopy } from "@/components/claude";
import { ConfirmButton, CopyButton, Ext, Hero } from "@/components/ui";
import { APP_NAME } from "@/lib/app-name";
import { siteUrl } from "@/lib/env";
import { EVERYTHING_PROMPT, TASK_INSTRUCTIONS } from "@/lib/jobs";
import { useLibrary } from "@/lib/library";

const CONNECTORS = "https://claude.ai/customize/connectors";
const TASKS = "https://claude.ai/code/routines";

/** On Android the Claude app takes over links to claude.ai, but it lacks some settings. This opens Chrome instead. */
const inBrowser = (url: string) =>
  /Android/i.test(navigator.userAgent)
    ? `intent://${url.slice("https://".length)}#Intent;scheme=https;package=com.android.chrome;S.browser_fallback_url=${encodeURIComponent(url)};end`
    : url;

function BrowserLink({ url, children }: { url: string; children: ReactNode }) {
  const href = inBrowser(url);
  return (
    <>
      <a className="btn sm" href={href} target={href === url ? "_blank" : undefined} rel="noopener noreferrer">
        {children}
      </a>{" "}
      <CopyButton text={url}>Copy link</CopyButton>
    </>
  );
}

function Status({ done, yes, no }: { done: boolean; yes: string; no: string }) {
  return (
    <p role="status">
      <span className="chip">{done ? `✓ ${yes}` : no}</span>
    </p>
  );
}

export function ConnectView() {
  const { connected, autoStart, canStart, profile } = useLibrary();
  const address = `${siteUrl()}/mcp`;
  return (
    <>
      <Hero>
        <h1>Set up Claude</h1>
        <p>Your own Claude does the reading and writing, and this site keeps the results. You set it up once. A computer is easiest.</p>
      </Hero>
      <div className="wrap read">
        <h2>What you need</h2>
        <ul>
          <li>
            A <Ext href="https://claude.ai">Claude account</Ext>. Part 1 works on every plan. The free plan allows only one connector of this kind.
          </li>
          <li>For part 2, which is optional: a paid Claude plan (Pro or higher).</li>
          <li>The work counts towards your own Claude usage. This site is free and never asks for payment details.</li>
        </ul>

        <h2>Part 1. Connect your library</h2>
        <Status done={connected} yes="Claude has reached your library" no="Not connected yet" />
        <ol className="steps">
          <li>
            Copy the address of your library:
            <p style={{ margin: "8px 0" }}>
              <code>{address}</code> <CopyButton text={address}>Copy address</CopyButton>
            </p>
          </li>
          <li>
            Open{" "}
            <BrowserLink url={CONNECTORS}>Claude’s connectors</BrowserLink>
            <br />
            Choose <b>Add</b>, then <b>Add custom connector</b>.
          </li>
          <li>
            Paste the address and choose <b>Continue</b>. Name it <b>{APP_NAME}</b>. If Claude asks for a sign-in method, choose <b>OAuth</b>. Then
            choose <b>Add</b>.
          </li>
          <li>
            Choose <b>Connect</b>. This site opens. Sign in if you are asked, then choose <b>Allow</b>.
          </li>
          <li>
            In a Claude chat, press <b>+</b> and check that <b>web search</b> is on and that <b>{APP_NAME}</b> is on under Connectors. Without web
            search, Claude cannot find papers.
          </li>
          <li>
            The first time, Claude may ask before it uses your library. Choose <b>Allow always</b> if you do not want to be asked again.
          </li>
        </ol>
        <details className="box">
          <summary>My Claude account is from a university or company</summary>
          <p>
            On Team and Enterprise plans, an owner of the organization has to add the connector first, under{" "}
            <Ext href="https://claude.ai/admin-settings/connectors">Organization settings, Connectors</Ext>. Send them the address above. After that you
            only need to choose <b>Connect</b>. They may also have to allow web search.
          </p>
        </details>

        <h3>How to use it</h3>
        <p>
          {profile?.name ? "" : <>First, <Link href="/guide">describe your research focus</Link>. </>}
          Then ask for work on any page, such as reading a paper. Choose <b>Open in Claude</b> and send the text that is already typed there. This one
          does everything that is waiting:
        </p>
        <PromptToCopy prompt={EVERYTHING_PROMPT} help={false} />

        {canStart ? (
          <>
            <h2>Part 2. Start Claude from this site (optional)</h2>
            <p>
              With this, you press a button here, such as <b>Read</b>, and Claude starts by itself. You do not have to open Claude. Finish part 1 first.
            </p>
            <div className="note">
              <b>You do not need a paid API key.</b> Claude makes a free key for your own task in the steps below. It uses your normal Claude plan.
              <br />
              <b>Use Claude in a browser for this part, not the Claude app.</b> The app does not show the API trigger. A computer is easiest. On a phone,
              if the app still opens, choose Copy link and paste it in your browser. If something is missing there, turn on “Desktop site” in the
              browser’s menu. You do this only once.
            </div>
            <Status done={autoStart} yes="On" no="Off" />
            {autoStart ? <TaskOn /> : <TaskSetup />}
            <details className="box">
              <summary>Good to know</summary>
              <ul>
                <li>Claude does the work and saves the results without asking you first. It can add to your library but not delete from it.</li>
                <li>The key can only start this one task. It cannot read your chats. It is kept encrypted, and this page never shows it again.</li>
                <li>Do not send the key to anyone and do not paste it in a chat.</li>
                <li>
                  To see what Claude did, open <Ext href={TASKS}>your scheduled tasks</Ext> and choose the task.
                </li>
                <li>Anthropic still calls this feature a preview, so it may change. Open in Claude keeps working either way.</li>
              </ul>
            </details>
          </>
        ) : null}

        <h2>If something does not work</h2>
        <details className="box">
          <summary>Claude says it cannot find my library</summary>
          <p>
            Open <Ext href={CONNECTORS}>Claude’s connectors</Ext>, find {APP_NAME} and choose <b>Connect</b> again. In the chat, press <b>+</b>, then
            Connectors, and switch it on.
          </p>
        </details>
        <details className="box">
          <summary>A paper was read as “abstract only”</summary>
          <p>Claude found no free full text. If you have the PDF, choose it on the paper’s page. Claude then reads the whole paper.</p>
        </details>
        <details className="box">
          <summary>I asked for work and nothing happens</summary>
          <p>
            Work waits until Claude is started. Look at the bar at the top of the page and choose <b>{autoStart ? "Start Claude" : "Open in Claude"}</b>.
            If Claude reached a limit of your plan, the work stays in the list and you can start it later.
          </p>
        </details>
        <details className="box">
          <summary>I want to disconnect Claude</summary>
          <p>
            Remove {APP_NAME} from <Ext href={CONNECTORS}>Claude’s connectors</Ext>. If you did part 2, also turn it off above and delete the task in
            Claude. Your library stays here.
          </p>
        </details>
        <div className="note small">
          Claude can read your library and add to it. It cannot delete anything. This site works with Claude, but it is not made or endorsed by Anthropic.
        </div>
      </div>
    </>
  );
}

function TaskSetup() {
  const { actions } = useLibrary();
  const [address, setAddress] = useState("");
  const [key, setKey] = useState("");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  return (
    <>
      <ol className="steps">
        <li>
          Open{" "}
          <BrowserLink url={TASKS}>Claude’s scheduled tasks</BrowserLink>
          <br />
          Choose <b>New task</b>. As the name, type <b>{APP_NAME}</b>.
        </li>
        <li>
          Copy these instructions and paste them in the instructions box: <CopyButton text={TASK_INSTRUCTIONS}>Copy instructions</CopyButton>
          <details>
            <summary className="small">Read them first</summary>
            <p className="small" style={{ whiteSpace: "pre-wrap" }}>
              {TASK_INSTRUCTIONS}
            </p>
          </details>
        </li>
        <li>
          As the trigger, choose <b>API</b>. That is only the name of the button, and it costs nothing extra. You do not need a schedule or a repository.
        </li>
        <li>
          Open <b>Advanced settings</b>, then <b>Connectors</b>. Keep <b>{APP_NAME}</b> and remove all others.
        </li>
        <li>
          Choose <b>Create</b>. Claude now makes the key and shows it (“API token”) <b>only once</b>. Copy it and paste it here:
          <input
            type="password"
            autoComplete="off"
            aria-label="Key"
            placeholder="Key, starts with sk-ant-oat"
            value={key}
            onChange={(e) => setKey(e.target.value)}
            style={{ marginTop: 8 }}
          />
        </li>
        <li>
          Copy the address of the task as well (“Fire URL”, or the address of the task’s page in your browser). It contains <code>trig_</code>.
          <input
            autoComplete="off"
            aria-label="Address of the task"
            placeholder="https://…trig_…"
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            style={{ marginTop: 8 }}
          />
        </li>
      </ol>
      <div className="row">
        <button
          className="pri"
          disabled={busy || !key.trim() || !address.trim()}
          onClick={async () => {
            setBusy(true);
            const result = await saveTask(address, key).catch(() => ({ problem: "Could not save. Check your connection and try again." }));
            setProblem(result.problem);
            if (!result.problem) {
              setKey("");
              await actions.loadAutoStart();
            }
            setBusy(false);
          }}
        >
          {busy ? "Saving…" : "Save"}
        </button>
      </div>
      {problem ? (
        <div className="warn" role="alert">
          {problem}
        </div>
      ) : null}
      <details className="box">
        <summary>I already have the task, or I lost the key</summary>
        <p>
          Open the task in Claude in your browser, then its menu, and choose <b>Edit</b>. In the trigger row press <b>+</b> and choose <b>API</b>. Copy the <b>Fire URL</b>.
          Then choose <b>Generate token</b>, or <b>Regenerate</b> if there was one before, and copy the token.
        </p>
      </details>
      <details className="box">
        <summary>I do not see scheduled tasks</summary>
        <p>
          They need a paid plan. On Team and Enterprise plans, an owner of the organization has to switch on <b>Scheduled tasks</b> under{" "}
          <Ext href="https://claude.ai/admin-settings/capabilities">Organization settings, Capabilities</Ext>.
        </p>
      </details>
    </>
  );
}

const RESULTS = {
  testing: "Claude was started. Waiting until it reaches your library. This can take up to two minutes.",
  works: "It works. Claude started and reached your library. From now on, it starts when you ask for work here.",
  silent:
    "Claude started, but it did not reach your library. Open the task in Claude, choose Edit, and check under Advanced settings, Connectors that " +
    `${APP_NAME} is there. Then test again.`,
} as const;

function TaskOn() {
  const { actions } = useLibrary();
  const [state, setState] = useState<"" | keyof typeof RESULTS>("");
  const [problem, setProblem] = useState("");
  const busy = state === "testing";

  async function test() {
    setProblem("");
    setState("testing");
    const before = await actions.lastContact();
    const result = await actions.startClaude();
    if (result.state === "failed" || result.state === "off") {
      setState("");
      setProblem(result.state === "failed" ? result.problem : "The key is no longer saved here. Reload the page.");
      return;
    }
    for (let i = 0; i < 40; i++) {
      await new Promise((r) => setTimeout(r, 3000));
      const now = await actions.lastContact();
      if (now && now !== before) return setState("works");
    }
    setState("silent");
  }

  return (
    <>
      <p>The key is saved. Test it once, so you know that everything is connected.</p>
      <div className="row">
        <button className="pri" disabled={busy} onClick={test}>
          {busy ? "Testing…" : "Test"}
        </button>
        <ConfirmButton ask="Turn off and remove the key?" disabled={busy} onConfirm={() => actions.turnOffAutoStart()}>
          Turn off
        </ConfirmButton>
      </div>
      {state ? (
        <div className={state === "silent" ? "warn" : "note"} role="status">
          <span className={busy ? "pulse" : undefined}>{RESULTS[state]}</span>
        </div>
      ) : null}
      {problem ? (
        <div className="warn" role="alert">
          <b>Claude did not start.</b> {problem} To save a new key, turn this off and do the steps again.
        </div>
      ) : null}
    </>
  );
}
