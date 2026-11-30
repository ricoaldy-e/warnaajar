import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "./tests/e2e",
  forbidOnly: !!process.env.CI,
  workers: 1,
  timeout: 60_000,
  use: { baseURL: "http://localhost:3100", trace: 'retain-on-failure', screenshot: 'only-on-failure' },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"], channel: 'chrome' } }],
  webServer: {
    command: "node tests/e2e/server.mjs",
    url: "http://localhost:3100",
    reuseExistingServer: false,
    timeout: 120_000,
  },
});
