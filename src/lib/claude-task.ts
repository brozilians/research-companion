import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";

/**
 * Starts the user's own scheduled task in Claude. Server only.
 * The key can only start that one task. It is encrypted before it is saved, and never sent to the browser.
 */

const secret = () => {
  const key = Buffer.from(process.env.CLAUDE_TASK_SECRET ?? "", "base64");
  return key.length === 32 ? key : null;
};
export const canStartClaude = () => secret() !== null;

/** The user id is part of the seal, so a sealed key copied to another account cannot be opened. */
export function seal(text: string, userId: string): string {
  const key = secret();
  if (!key) throw new Error("CLAUDE_TASK_SECRET is not set. See .env.example.");
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, iv).setAAD(Buffer.from(userId));
  const data = Buffer.concat([cipher.update(text, "utf8"), cipher.final()]);
  return ["v1", iv, cipher.getAuthTag(), data].map((x) => (typeof x === "string" ? x : x.toString("base64url"))).join(".");
}

export function unseal(sealed: string, userId: string): string | null {
  const key = secret();
  const [version, iv, tag, data] = sealed.split(".");
  if (!key || version !== "v1" || !iv || !tag || !data) return null;
  try {
    const open = createDecipheriv("aes-256-gcm", key, Buffer.from(iv, "base64url"), { authTagLength: 16 });
    open.setAAD(Buffer.from(userId)).setAuthTag(Buffer.from(tag, "base64url"));
    return Buffer.concat([open.update(Buffer.from(data, "base64url")), open.final()]).toString("utf8");
  } catch {
    return null;
  }
}

/** Finds the task and its key in whatever the user pasted: the address, the key, or Claude's whole example. */
export const findTaskId = (text: string) => /\btrig_[A-Za-z0-9]{8,100}\b/.exec(text)?.[0] ?? "";
export const findTaskKey = (text: string) => /\bsk-ant-oat[A-Za-z0-9_-]{8,500}/.exec(text)?.[0] ?? "";

const PROBLEMS: Record<number, string> = {
  400: "The task is paused in Claude. Switch it on there and try again.",
  401: "Claude did not accept the key. Create a new key in the task and save it on the setup page.",
  403: "Your Claude account may not start this task. Check your plan, or ask the owner of your organization.",
  404: "Claude cannot find this task. It may have been deleted. Make a new one with the setup page.",
  429: "Your Claude plan has reached a limit. Wait a while and try again.",
};
const NO_ANSWER = "Claude is not answering right now. Try again in a few minutes.";

// Another address is only possible on the same computer, for the tests.
const local = process.env.CLAUDE_TASK_TEST_API ?? "";
const API = /^http:\/\/127\.0\.0\.1:\d+$/.test(local) ? local : "https://api.anthropic.com";

/** Returns an empty text when the task started, or the problem in plain words. */
export async function fireTask(taskId: string, key: string): Promise<string> {
  try {
    const answer = await fetch(`${API}/v1/claude_code/routines/${encodeURIComponent(taskId)}/fire`, {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "anthropic-version": "2023-06-01", "anthropic-beta": "experimental-cc-routine-2026-04-01" },
      redirect: "error",
      cache: "no-store",
      signal: AbortSignal.timeout(20_000),
    });
    return answer.ok ? "" : (PROBLEMS[answer.status] ?? NO_ANSWER);
  } catch {
    return NO_ANSWER;
  }
}
