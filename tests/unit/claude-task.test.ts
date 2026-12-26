import { randomBytes } from "node:crypto";
import { beforeAll, expect, it } from "vitest";
import { canStartClaude, findTaskId, findTaskKey, seal, unseal } from "@/lib/claude-task";

beforeAll(() => void (process.env.CLAUDE_TASK_SECRET = randomBytes(32).toString("base64")));

it("opens a sealed key only for the same user and only when nothing was changed", () => {
  const sealed = seal("sk-ant-oat01-secret", "ana");
  expect(sealed).not.toContain("secret");
  expect(unseal(sealed, "ana")).toBe("sk-ant-oat01-secret");
  expect(unseal(sealed, "ben")).toBeNull();
  expect(unseal(sealed.slice(0, -2) + (sealed.endsWith("AA") ? "BB" : "AA"), "ana")).toBeNull();
  expect(unseal("rubbish", "ana")).toBeNull();
  process.env.CLAUDE_TASK_SECRET = randomBytes(32).toString("base64");
  expect(unseal(sealed, "ana")).toBeNull();
  process.env.CLAUDE_TASK_SECRET = "";
  expect(canStartClaude()).toBe(false);
});

it("finds the task and the key in what people paste", () => {
  expect(findTaskId("https://api.anthropic.com/v1/claude_code/routines/trig_01ABCdef23/fire")).toBe("trig_01ABCdef23");
  expect(findTaskId("https://claude.ai/code/routines/trig_01ABCdef23")).toBe("trig_01ABCdef23");
  expect(findTaskId("https://claude.ai/code/routines")).toBe("");
  expect(findTaskKey(' -H "Authorization: Bearer sk-ant-oat01-ab_C-9xyz" ')).toBe("sk-ant-oat01-ab_C-9xyz");
  expect(findTaskKey("sk-ant-api03-a-paid-key")).toBe("");
});
