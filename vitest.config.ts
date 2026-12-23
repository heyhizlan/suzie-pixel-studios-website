import { defineConfig } from "vitest/config";
import { fileURLToPath } from "node:url";
const p = (s: string) => fileURLToPath(new URL(s, import.meta.url));
export default defineConfig({
  resolve: { alias: { "@": p("./src"), "server-only": p("./tests/stubs/empty.ts"), "next/headers": p("./tests/stubs/headers.ts"), "next/cache": p("./tests/stubs/cache.ts") } },
  test: { include: ["tests/**/*.test.ts"], testTimeout: 60000, hookTimeout: 90000, env: { DEMO_DATA_DIR: "" } },
});
