import { expect, fillLibrary, signIn, test } from "./helpers";

/** Every page fits its screen, at phone and desktop width, in light and dark. Pictures go to .test/screens. */
for (const [device, viewport] of [["small phone", { width: 360, height: 740 }], ["phone", { width: 390, height: 844 }], ["desktop", { width: 1280, height: 900 }]] as const) {
  test(`layout on a ${device}`, async ({ page, user }) => {
    const made = await fillLibrary(user);
    await user.client.from("jobs").insert({ kind: "read_paper", target_type: "paper", target_id: made.unread.id });
    await page.setViewportSize(viewport);
    await signIn(page, user);
    const pages: Record<string, string> = {
      guide: "/guide", areas: "/areas", theories: "/theories", theory: `/theories/${made.theory.slug}`, papers: "/papers", paper: `/papers/${made.full.id}`,
      "paper-abstract": `/papers/${made.abstract.id}`, "paper-waiting": `/papers/${made.unread.id}`, researchers: "/researchers", researcher: `/researchers/${made.researcher.id}`,
      "new-research": "/new-research", notes: "/notes", ask: "/ask", search: "/search", connect: "/connect", account: "/account", privacy: "/privacy",
    };
    const problems: string[] = [];
    page.on("pageerror", (e) => problems.push(String(e)));
    page.on("console", (m) => m.type() === "error" && problems.push(m.text()));
    for (const [name, path] of Object.entries(pages)) {
      await page.goto(path);
      await expect(page.locator("main h1")).toBeVisible();
      if (name !== "privacy") await expect(page.locator(".top").getByRole("link", { name: "Setup" })).toBeVisible();
      if (name === "guide") {
        for (const tab of ["Key papers", "People", "Methods", "Debates", "Glossary", "Your focus"]) {
          await page.getByRole("button", { name: tab }).click();
          expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), `${tab} on ${device}`).toBeLessThanOrEqual(0);
        }
        await page.getByRole("button", { name: "Overview" }).click();
      }
      for (const colorScheme of ["light", "dark"] as const) {
        await page.emulateMedia({ colorScheme, reducedMotion: "reduce" });
        expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), `${name} on ${device}`).toBeLessThanOrEqual(0);
        const overlap = await page.evaluate(() => {
          const boxes = [...document.querySelectorAll(".top .brand, .top .tools a, .top .tools button")].filter((e) => e.getClientRects().length).map((e) => {
            const range = document.createRange();
            range.selectNodeContents(e);
            return range.getBoundingClientRect();
          });
          return boxes.some((a, i) => boxes.slice(i + 1).some((b) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom));
        });
        expect(overlap, `header of ${name} on ${device}`).toBe(false);
        const background = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
        expect(background).toBe(colorScheme === "light" ? "rgb(255, 255, 255)" : "rgb(20, 16, 23)");
        await page.screenshot({ path: `.test/screens/${name}-${device}-${colorScheme}.png`, fullPage: true });
      }
    }
    expect(problems).toEqual([]);
  });
}

test("the keyboard reaches the page and shows where it is", async ({ page, user }) => {
  await signIn(page, user, "/papers");
  await page.keyboard.press("Tab");
  await expect(page.getByRole("link", { name: "Skip to the page" })).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(page.getByLabel("Search everything")).toBeFocused();
  expect(await page.getByLabel("Search everything").evaluate((e) => getComputedStyle(e).outlineStyle)).toBe("solid");
});
