import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { admin, mailUrl, newUser } from "../local";
import { fillLibrary, signIn } from "./helpers";

/** Reads the link in the newest message sent to this address by the local mail catcher. */
async function linkFor(email: string, subject: string): Promise<string> {
  let link = "";
  await expect
    .poll(async () => {
      const found = await (await fetch(`${mailUrl}/api/v1/search?query=${encodeURIComponent(`to:${email} subject:"${subject}"`)}`)).json();
      if (!found.messages?.length) return "";
      const mail = await (await fetch(`${mailUrl}/api/v1/message/${found.messages[0].ID}`)).json();
      link = String(mail.HTML).match(/href="([^"]+)"/)?.[1].replaceAll("&amp;", "&") ?? "";
      return link;
    })
    .toContain("/auth/v1/verify?");
  return link;
}

test("a new user can sign up, sign out, sign in and choose a new password", async ({ page }) => {
  const email = `new-${randomUUID().slice(0, 8)}@example.com`;
  const password = "first pass phrase 1";

  await page.goto("/sign-up");
  await page.getByText("Use email and a password instead").click();
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page.getByRole("status")).toContainText("Check your email");

  // Not confirmed yet, so signing in is refused.
  await page.goto("/sign-in");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.locator(".warn")).toContainText("Confirm your email first");

  const confirm = await linkFor(email, "Confirm");
  await page.goto(confirm);
  await expect(page).toHaveURL("/guide");

  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page).toHaveURL("/sign-in");
  await page.goto("/guide");
  await expect(page).toHaveURL(/\/sign-in\?next=%2Fguide$/);

  // A used link does not work twice.
  await page.goto(confirm);
  await expect(page.locator(".warn")).toContainText("expired or was already used");

  await page.goto("/sign-in?next=/guide");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill("not the password");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.locator(".warn")).toContainText("not right");
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL("/guide");
  await page.reload();
  await expect(page.getByRole("button", { name: "Sign out" })).toBeVisible();
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page).toHaveURL("/sign-in");

  await page.goto("/forgot-password");
  await page.getByLabel("Email").fill(email);
  await page.getByRole("button", { name: "Send the link" }).click();
  await expect(page.getByRole("status")).toContainText("Check your email");
  await page.goto(await linkFor(email, "Reset"));
  await page.getByLabel("Password").fill("second pass phrase 2");
  await page.getByRole("button", { name: "Save password" }).click();
  await expect(page).toHaveURL("/guide");

  const { data } = await admin.auth.admin.listUsers({ perPage: 1000 });
  const user = data.users.find((u) => u.email === email);
  if (user) await admin.auth.admin.deleteUser(user.id);
});

test("email links opened in another browser explain what to do", async ({ page, browser }) => {
  const email = `other-${randomUUID().slice(0, 8)}@example.com`;
  const password = "first pass phrase 1";
  await page.goto("/sign-up");
  await page.getByText("Use email and a password instead").click();
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page.getByRole("status")).toContainText("Check your email");

  const other = await browser.newPage();
  await other.goto(await linkFor(email, "Confirm"));
  await expect(other.getByRole("status")).toContainText("Your email link worked");
  await other.getByLabel("Email").fill(email);
  await other.getByLabel("Password").fill(password);
  await other.getByRole("button", { name: "Sign in" }).click();
  await expect(other).toHaveURL("/guide");

  await page.goto("/forgot-password");
  await page.getByLabel("Email").fill(email);
  await page.getByRole("button", { name: "Send the link" }).click();
  await expect(page.getByRole("status")).toContainText("Check your email");
  const third = await browser.newPage();
  await third.goto(await linkFor(email, "Reset"));
  await expect(third.locator(".warn")).toContainText("same browser");
  await other.close();
  await third.close();

  const { data } = await admin.auth.admin.listUsers({ perPage: 1000 });
  const user = data.users.find((u) => u.email === email);
  if (user) await admin.auth.admin.deleteUser(user.id);
});

test("after signing in, only addresses inside the site are followed", async ({ page }) => {
  await page.goto("/sign-in?next=//evil.example/x");
  await expect(page.locator("input[name=next]").last()).toHaveValue("//evil.example/x");
  const { safePath } = await import("../../src/lib/safe-path");
  expect([safePath("//evil.example/x"), safePath("/\\evil.example"), safePath("https://evil.example"), safePath("/papers?a=1")]).toEqual([
    "/guide", "/guide", "/guide", "/papers?a=1",
  ]);
});

test("a user can download everything and then delete the account", async ({ page }) => {
  const user = await newUser("leaving");
  await fillLibrary(user);
  await signIn(page, user, "/account");
  const [file] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Download my data" }).click()]);
  expect(file.suggestedFilename()).toMatch(/^research-library-\d{4}-\d\d-\d\d\.json$/);
  const all = JSON.parse(await readFile(await file.path(), "utf8"));
  expect(all.account.email).toBe(user.email);
  expect([all.papers.length, all.theories.length, all.notes.length, all.guides.length]).toEqual([3, 1, 2, 1]);

  await page.getByText("Delete my account and everything in it").click();
  const button = page.getByRole("button", { name: "Delete my account for good" });
  await page.getByLabel("Your password").fill("not my password");
  await button.click(); // The box is not ticked, so the browser stops it.
  await expect(page).toHaveURL("/account");
  await page.getByLabel(/I understand/).check();
  await button.click();
  await expect(page.locator(".warn")).toHaveText("The password is not right. Nothing was deleted.");
  expect((await admin.from("papers").select("id").eq("user_id", user.id)).data).toHaveLength(3);

  await page.getByLabel(/I understand/).check();
  await page.getByLabel("Your password").fill(user.password);
  await button.click();
  await expect(page.getByText("Your account and your library were deleted.")).toBeVisible();
  expect((await admin.from("papers").select("id").eq("user_id", user.id)).data).toEqual([]);
  expect((await admin.auth.admin.getUserById(user.id)).data.user).toBeNull();
  await page.goto("/guide");
  await expect(page).toHaveURL(/sign-in/);
});

test("the privacy notice opens without an account and says it is a draft", async ({ page }) => {
  await page.goto("/sign-in");
  await page.getByRole("link", { name: "Privacy notice" }).click();
  await expect(page.locator(".warn")).toContainText("Draft.");
});

test("Continue with Google leads to Google and back to the page the person wanted", async ({ page }) => {
  // The local database cannot reach Google, so this checks the request that leads there.
  const [asked] = await Promise.all([
    page.waitForRequest((r) => r.url().includes("/auth/v1/authorize")),
    page.goto("/sign-in?next=/papers").then(() => page.getByRole("button", { name: "Continue with Google" }).click()),
  ]);
  const sent = new URL(asked.url()).searchParams;
  expect(sent.get("provider")).toBe("google");
  expect(sent.get("prompt")).toBe("select_account");
  expect(sent.get("code_challenge")).toBeTruthy();
  expect(sent.get("redirect_to")).toBe("http://localhost:3000/auth/callback?next=%2Fpapers");

  // Stopping at Google, or a code from elsewhere, signs nobody in.
  for (const path of ["/auth/callback?error=access_denied&next=/papers", "/auth/callback?code=made-up&next=/papers"]) {
    await page.goto(path);
    await expect(page).toHaveURL("/sign-in?problem=google&next=%2Fpapers");
    await expect(page.locator(".warn")).toContainText("did not work");
  }
  await page.goto("/auth/callback?error=x&next=//evil.example");
  await expect(page).toHaveURL("/sign-in?problem=google&next=%2Fguide");
});

test("someone who only uses Google is not asked for a password they do not have", async ({ page }) => {
  const user = await newUser("google");
  await admin.auth.admin.updateUserById(user.id, { app_metadata: { provider: "google", providers: ["google"] } });
  await signIn(page, user, "/account");
  await expect(page.getByText("Choose a new password")).toHaveCount(0);
  await page.getByText("Delete my account and everything in it").click();
  await expect(page.getByRole("button", { name: "Confirm with Google" })).toBeVisible();
  await expect(page.getByLabel("Your password")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Delete my account for good" })).toBeDisabled();
  await page.goto("/account?confirmed=delete");
  await expect(page.getByText(`Google confirmed that you are ${user.email}.`)).toBeVisible();
  await page.getByLabel(/I understand/).check();
  await page.getByRole("button", { name: "Delete my account for good" }).click();
  await expect(page.getByText("Your account and your library were deleted.")).toBeVisible();
  expect((await admin.auth.admin.getUserById(user.id)).data.user).toBeNull();
});
