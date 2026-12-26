import { randomUUID } from "node:crypto";
import { expect, signIn, test } from "./helpers";

const starts = async (id: string) => (await (await fetch(`http://127.0.0.1:3999/v1/claude_code/routines/${id}/count`)).json()).starts as number;

test("the setup page saves the task, and asking for work then starts Claude", async ({ page, user }) => {
  const task = `trig_${randomUUID().replaceAll("-", "")}`;
  await signIn(page, user);
  await page.getByRole("link", { name: "Set up Claude" }).last().click();
  await expect(page.getByRole("heading", { level: 1, name: "Set up Claude" })).toBeVisible();
  await expect(page.getByText("Not connected yet")).toBeVisible();

  const key = page.getByLabel("Key", { exact: true });
  const address = page.getByLabel("Address of the task");
  const save = page.getByRole("button", { name: "Save" });
  await address.fill(`https://claude.ai/code/routines/${task}`);
  await key.fill("sk-ant-api03-not-this-one");
  await save.click();
  await expect(page.getByText("The key is not right.")).toBeVisible();

  // A key Claude refuses is explained.
  await key.fill("sk-ant-oat01-wrong-key");
  await save.click();
  await page.getByRole("button", { name: "Test" }).click();
  await expect(page.getByText("Claude did not accept the key.").last()).toBeVisible();
  expect(await starts(task)).toBe(0);
  await page.getByRole("button", { name: "Turn off" }).click();
  await page.getByRole("button", { name: "Turn off and remove the key?" }).click();

  await address.fill(`https://claude.ai/code/routines/${task}`);
  await key.fill("sk-ant-oat01-right-key");
  await save.click();
  await page.getByRole("button", { name: "Test" }).click();
  await expect(page.getByText("Waiting until it reaches your library")).toBeVisible();
  await expect.poll(() => starts(task)).toBe(1);
  await user.client.rpc("register_request"); // What the connector does when Claude calls it.
  await expect(page.getByText("It works.")).toBeVisible();

  // The readable key is neither in the database nor in anything the page received.
  const { data } = await user.client.from("claude_tasks").select("*").single();
  expect(JSON.stringify(data)).not.toContain("right-key");
  expect(await page.content()).not.toContain("right-key");

  // Asking for two papers starts Claude once.
  await user.client.from("claude_tasks").update({ last_started_at: null }).eq("user_id", user.id);
  await user.client.from("papers").insert([{ title: "First waiting" }, { title: "Second waiting" }]);
  await page.goto("/papers");
  await page.getByRole("button", { name: "Read 2 unread papers" }).click();
  await expect.poll(async () => (await user.client.from("jobs").select("id")).data?.length).toBe(2);
  await expect.poll(() => starts(task)).toBe(2);
  await page.waitForTimeout(2500);
  expect(await starts(task)).toBe(2);
});

test("on Android the setup links open the browser and not the Claude app", async ({ browser, user }) => {
  const phone = await browser.newContext({ userAgent: "Mozilla/5.0 (Linux; Android 15) Chrome/140 Mobile", viewport: { width: 360, height: 740 } });
  const page = await phone.newPage();
  await signIn(page, user, "/connect");
  await expect(page.getByRole("link", { name: "Claude’s scheduled tasks" })).toHaveAttribute(
    "href",
    "intent://claude.ai/code/routines#Intent;scheme=https;package=com.android.chrome;S.browser_fallback_url=https%3A%2F%2Fclaude.ai%2Fcode%2Froutines;end",
  );
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  await phone.close();
});
