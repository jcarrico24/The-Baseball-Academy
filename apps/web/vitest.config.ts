import { fileURLToPath } from "node:url";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      "@": fileURLToPath(new URL(".", import.meta.url)),
    },
  },
  test: {
    environment: "jsdom",
    include: ["**/*.test.{ts,tsx}"],
    exclude: ["e2e/**", "node_modules/**", ".next/**"],
    setupFiles: ["./vitest.setup.ts"],
    // The integration suites (app/api/v1/__tests__) all read and write one
    // shared Postgres test database, including a global lesson catalog
    // with no per-test scoping (by design — API_CONTRACT.md's catalog
    // routes aren't tenant-scoped). Running test files in parallel let two
    // files' fixtures coexist in that catalog at once, which is how a
    // generate-plan assertion in one file could intermittently miss its
    // own fixture lesson among another file's concurrently-created ones —
    // real flakiness this surfaced, not a planner bug. Serializing files
    // removes the race instead of chasing it fixture by fixture.
    fileParallelism: false,
  },
});
