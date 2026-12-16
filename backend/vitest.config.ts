import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
  },
  test: {
    environment: "node",
    include: ["tests/**/*.test.ts", "src/**/*.test.ts"],
    // The default pool fails on some machines with "Cannot read properties of undefined
    // (reading 'config')" (SCRUM-129), so every environment uses the same pool.
    pool: "vmThreads",
    coverage: {
      provider: "v8",
      // Server logic only. Pages, components and thin route files are checked by hand and in the demo.
      include: ["src/lib/**", "src/models/**"],
      reporter: ["text-summary", ["text", { skipFull: false }]],
      // D3 targets: 90% for the game engine and the AI, 70% for the rest of the server code.
      thresholds: {
        "src/lib/game/**": { statements: 90, branches: 90, functions: 90, lines: 90 },
        "src/lib/ai/**": { statements: 90, branches: 90, functions: 90, lines: 90 },
      },
    },
  },
});
