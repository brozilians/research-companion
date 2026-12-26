"use server";

import { canStartClaude, findTaskId, findTaskKey, fireTask, seal, unseal } from "@/lib/claude-task";
import { createServerSupabase } from "@/lib/supabase/server";

export type StartResult = { state: "started" | "already" | "nothing" | "off" } | { state: "failed"; problem: string };

const failed = (problem: string): StartResult => ({ state: "failed", problem });
const SIGN_IN = "Sign in again and try once more.";

async function signedIn() {
  const db = await createServerSupabase();
  const { data } = await db.auth.getClaims();
  return data?.claims ? { db, me: data.claims.sub } : null;
}

/** Keeps the task and its key, which is encrypted first. */
export async function saveTask(address: string, key: string): Promise<{ problem: string }> {
  const user = await signedIn();
  if (!user) return { problem: SIGN_IN };
  if (!canStartClaude()) return { problem: "This site is not set up to start Claude." };
  const pasted = `${address}\n${key}`.slice(0, 10_000);
  const task_id = findTaskId(pasted);
  const taskKey = findTaskKey(pasted);
  if (!task_id) return { problem: "The address is not right. It contains “trig_”. Copy it again from the task in Claude." };
  if (!taskKey) return { problem: "The key is not right. It starts with “sk-ant-oat”. Create a new one in the task and copy it." };
  const { error } = await user.db
    .from("claude_tasks")
    .upsert({ user_id: user.me, task_id, key_sealed: seal(taskKey, user.me), last_started_at: null, problem: "" }, { onConflict: "user_id" });
  return { problem: error ? "Could not save. Try again." : "" };
}

/**
 * Starts the user's task in Claude. The page calls this after the user asks for work.
 * `now` is for a button the user pressed: it starts Claude even when nothing is waiting or a job is being done.
 */
export async function startClaude(now = false): Promise<StartResult> {
  const user = await signedIn();
  if (!user) return failed(SIGN_IN);
  const { db, me } = user;
  const { data: task, error } = await db.from("claude_tasks").select("task_id, key_sealed").eq("user_id", me).maybeSingle();
  if (error) return failed("Could not start Claude. Try again.");
  if (!task) return { state: "off" };

  if (now !== true) {
    const jobs = await db.from("jobs").select("started_at").eq("status", "waiting");
    if (jobs.error) return failed("Could not start Claude. Try again.");
    if (!jobs.data.length) return { state: "nothing" };
    // The task looks for new work before it ends, so one that is busy also takes the new jobs.
    if (jobs.data.some((j) => j.started_at && Date.now() - Date.parse(j.started_at) < 15 * 60_000)) return { state: "already" };
  }
  // One start at a time, also with two tabs open. The database decides who is first.
  const free = new Date(Date.now() - (now === true ? 10_000 : 60_000)).toISOString();
  const claim = await db
    .from("claude_tasks")
    .update({ last_started_at: new Date().toISOString() })
    .eq("user_id", me)
    .or(`last_started_at.is.null,last_started_at.lt.${free}`)
    .select("id");
  if (claim.error) return failed("Could not start Claude. Try again.");
  if (!claim.data.length) return { state: "already" };

  const key = unseal(task.key_sealed, me);
  const problem = key ? await fireTask(task.task_id, key) : "The saved key cannot be read any more. Create a new key in the task and save it on the setup page.";
  await db.from("claude_tasks").update(problem ? { problem, last_started_at: null } : { problem: "" }).eq("user_id", me);
  return problem ? failed(problem) : { state: "started" };
}
