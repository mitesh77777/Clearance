import { config } from "dotenv";
import { defineConfig } from "@playwright/test";

// The demo test runs against the isolated demo database and origin. It uses
// the deterministic adapters so the recorded-example fallback is exercised
// without paid provider calls.
config({ path: ".env.demo" });

const baseURL = "http://127.0.0.1:3200";

export default defineConfig({
  testDir: "./tests/browser",
  testMatch: "demo.spec.ts",
  forbidOnly: !!process.env.CI,
  workers: 1,
  expect: { timeout: 15_000 },
  use: { baseURL },
  projects: [
    { name: "desktop", use: { viewport: { width: 1280, height: 800 } } },
    { name: "narrow", use: { viewport: { width: 360, height: 740 } } },
  ],
  webServer: {
    command:
      "node ./node_modules/next/dist/bin/next start --hostname 127.0.0.1 --port 3200",
    url: baseURL,
    reuseExistingServer: true,
    env: {
      ...process.env,
      BETTER_AUTH_URL: baseURL,
      CLEARANCE_GENERATION: "fixture",
      CLEARANCE_EMBEDDINGS: "local",
    },
  },
});
