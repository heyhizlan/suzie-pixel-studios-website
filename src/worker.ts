import handler from "vinext/server/fetch-handler";

type Env = { CRON_SECRET?: string; NEXT_PUBLIC_SITE_URL?: string };
type Ctx = { waitUntil(p: Promise<unknown>): void; passThroughOnException(): void };

/** The Cloudflare entry: the shop itself, plus the clean-up job that runs every 15 minutes. */
const worker = {
  fetch: (req: Request, env: Env, ctx: Ctx) => (handler as { fetch(r: Request, e: Env, c: Ctx): Promise<Response> }).fetch(req, env, ctx),
  async scheduled(_event: unknown, env: Env, ctx: Ctx) {
    const url = new URL("/api/cron/reconcile", env.NEXT_PUBLIC_SITE_URL ?? "http://localhost");
    const res = await worker.fetch(new Request(url, { method: "POST", headers: { authorization: `Bearer ${env.CRON_SECRET ?? ""}` } }), env, ctx);
    if (!res.ok) throw new Error(`The clean-up job answered ${res.status}`); // shows up as a failed run in Cloudflare
  },
};
export default worker;
