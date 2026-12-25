import { existsSync } from "node:fs";
import { defineConfig } from "@playwright/test";

const installed = "/opt/pw-browsers/chromium";

export default defineConfig({
  testDir: "tests/e2e",
  fullyParallel: true,
  workers: 3,
  timeout: 60_000,
  expect: { timeout: 10_000 },
  reporter: "list",
  use: {
    baseURL: "http://localhost:3000",
    launchOptions: existsSync(installed) ? { executablePath: installed } : {},
  },
  // Run "npm run build" first.
  webServer: { command: "npm run start", url: "http://localhost:3000/sign-in", reuseExistingServer: true },
});
