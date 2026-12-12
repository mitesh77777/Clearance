import "dotenv/config";
import { defineConfig } from "@playwright/test";

const baseURL = "http://127.0.0.1:3100";

export default defineConfig({
  testDir: "./tests/browser",
  // The public demo has its own isolated config and database.
  testIgnore: "demo.spec.ts",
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
      "node ./node_modules/next/dist/bin/next start --hostname 127.0.0.1 --port 3100",
    url: baseURL,
    env: {
      BETTER_AUTH_URL: baseURL,
      CLEARANCE_LOCAL_DEMO: "0",
      CLEARANCE_PUBLIC_DEMO: "0",
      CLEARANCE_DEMO_DATABASE: "0",
      CLEARANCE_EMBEDDINGS: "local",
      CLEARANCE_GENERATION: "fixture",
    },
    reuseExistingServer: false,
  },
});
