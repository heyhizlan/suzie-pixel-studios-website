import { fileURLToPath } from "node:url";
import { defineConfig, type Plugin } from "vite";
import vinext from "vinext";
import { cloudflare } from "@cloudflare/vite-plugin";
import { kvDataAdapter } from "@vinext/cloudflare/cache/kv-data-adapter";

/** Builds the shop for Cloudflare Workers. `next dev` and `next build` do not use this file. */
const at = (p: string) => fileURLToPath(new URL(p, import.meta.url));

/**
 * The local demo stand-ins (embedded database, demo sign-in, simulated payments) are swapped for files
 * that only throw, so none of that code exists in what gets deployed.
 */
const swaps = new Map([
  ["src/server/db/dev/pglite.ts", "src/server/db/dev/pglite.stub.ts"],
  ["src/server/auth/demo.ts", "src/server/auth/demo.stub.ts"],
  ["src/server/payments/demo.ts", "src/server/payments/demo.stub.ts"],
  ["src/server/db/request-scope.ts", "src/server/db/request-scope.worker.ts"],
].map(([a, b]) => [at(`./${a}`), at(`./${b}`)]));
const productionOnly = (): Plugin => ({
  name: "production-only", enforce: "pre",
  async resolveId(id, importer, options) {
    if (!/(pglite|demo|request-scope)$/.test(id)) return;
    const found = await this.resolve(id, importer, { ...options, skipSelf: true });
    return found && swaps.get(found.id.split("?")[0]);
  },
});

export default defineConfig({
  plugins: [productionOnly(), vinext({ cache: { data: kvDataAdapter() } }), cloudflare({ viteEnvironment: { name: "rsc", childEnvironments: ["ssr"] } })],
});
