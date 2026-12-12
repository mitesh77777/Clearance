import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    // Tests must not inherit the operator's loopback demo flag from .env.
    env: { CLEARANCE_LOCAL_DEMO: "0" },
    projects: [
      { test: { name: "unit", include: ["tests/unit/**/*.test.ts"] } },
      {
        test: {
          name: "database",
          include: ["tests/database/**/*.test.ts"],
          testTimeout: 30_000,
        },
      },
    ],
  },
});
