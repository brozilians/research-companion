import type { JobRow } from "@/lib/model";

export type JobKind = "read_paper" | "read_text" | "similar_papers" | "write_theory" | "profile_researcher" | "build_guide" | "scan" | "ask";

/** The short prompt the user copies into Claude for each kind of work. */
export const JOB_PROMPTS: Record<JobKind, string> = {
  read_paper: "Read my waiting papers and save the summaries.",
  read_text: "Read my waiting papers and save the summaries.",
  similar_papers: "Find the similar papers I asked for in my research library and save them.",
  write_theory: "Write my waiting theory pages and save them to my research library.",
  profile_researcher: "Profile the researchers waiting in my research library and save the profiles.",
  build_guide: "Build my field guide and save it to my research library.",
  scan: "Scan the web for new research in my field and save what you find to my research library.",
  ask: "Answer my waiting research questions and save the answers to my research library.",
};
export const EVERYTHING_PROMPT = "Do all the jobs waiting in my research library and save the results.";

export const promptFor = (kinds: JobKind[]) => {
  const prompts = new Set(kinds.map((k) => JOB_PROMPTS[k]));
  return prompts.size === 1 ? [...prompts][0] : EVERYTHING_PROMPT;
};

/** Opens a new chat in Claude with the prompt already typed. The user still sends it. */
export const claudeLink = (prompt: string) => `https://claude.ai/new?q=${encodeURIComponent(prompt)}`;

export const JOB_LABELS: Record<JobKind, string> = {
  read_paper: "Read",
  read_text: "Read the full text of",
  similar_papers: "Find papers similar to",
  write_theory: "Write the study page",
  profile_researcher: "Profile",
  build_guide: "Write the field guide",
  scan: "Scan the web for new research",
  ask: "Answer",
};

/** Claude picked the job up a short while ago and has not finished yet. */
export const isRunning = (job: JobRow, now = Date.now()) =>
  job.status === "waiting" && !!job.started_at && now - Date.parse(job.started_at) < 30 * 60_000;
