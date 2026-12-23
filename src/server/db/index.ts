import "server-only";
import { env } from "../env";
import { requestScope } from "./request-scope";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type Row = Record<string, any>;
export type Sql = <T = Row>(text: string, params?: unknown[]) => Promise<T[]>;
export interface Driver {
  query: Sql;
  tx<T>(fn: (q: Sql) => Promise<T>): Promise<T>;
}

const isWorker = () => typeof navigator !== "undefined" && navigator.userAgent === "Cloudflare-Workers";

async function nodeDriver(url: string): Promise<Driver> {
  const { Pool } = await import("pg");
  const pool = new Pool({ connectionString: url, max: 8 });
  const q: Sql = async (t, p) => (await pool.query(t, p as unknown[])).rows as never;
  return {
    query: q,
    async tx(fn) {
      const c = await pool.connect();
      try {
        await c.query("begin");
        const out = await fn(async (t, p) => (await c.query(t, p as unknown[])).rows as never);
        await c.query("commit");
        return out;
      } catch (e) {
        await c.query("rollback").catch(() => {});
        throw e;
      } finally {
        c.release();
      }
    },
  };
}

/** Workers cannot share sockets between requests, so connections live and die with the request. */
async function workerDriver(url: string): Promise<Driver> {
  const { Client } = await import("pg");
  const open = async () => {
    const c = new Client({ connectionString: url });
    await c.connect();
    return c;
  };
  // One connection per request, shared by everything that request asks for. The runtime closes it with the request.
  const live = new WeakMap<object, ReturnType<typeof open>>();
  const shared = () => {
    const scope = requestScope();
    if (!scope) return open();
    let c = live.get(scope);
    if (!c) { c = open(); live.set(scope, c); c.catch(() => live.delete(scope)); }
    return c;
  };
  return {
    query: async (t, p) => {
      const c = await shared();
      return (await c.query(t, p as unknown[])).rows as never;
    },
    async tx(fn) {
      const c = await open();
      try {
        await c.query("begin");
        const out = await fn(async (t, p) => (await c.query(t, p as unknown[])).rows as never);
        await c.query("commit");
        return out;
      } catch (e) {
        await c.query("rollback").catch(() => {});
        throw e;
      } finally {
        await c.end().catch(() => {});
      }
    },
  };
}

const g = globalThis as unknown as { __suzieDb?: Promise<Driver> };

export function driver(): Promise<Driver> {
  return (g.__suzieDb ??= (async () => {
    const cfg = env.database();
    if (cfg.mode === "live") return isWorker() ? workerDriver(cfg.url) : nodeDriver(cfg.url);
    const { openDemoDatabase } = await import("./dev/pglite");
    return openDemoDatabase();
  })().catch((e) => {
    g.__suzieDb = undefined;
    throw e;
  }));
}

export const query: Sql = async (text, params) => (await driver()).query(text, params);
export async function one<T = Row>(text: string, params?: unknown[]): Promise<T | null> {
  return (await query<T>(text, params))[0] ?? null;
}
/** Inside the callback use only the `q` you are given: it is the transaction. */
export async function tx<T>(fn: (q: Sql) => Promise<T>): Promise<T> {
  return (await driver()).tx(fn);
}

/** Runs queries as the signed-in customer, so Row Level Security filters every row. */
export async function asUser<T>(userId: string, fn: (q: Sql) => Promise<T>): Promise<T> {
  return tx(async (q) => {
    await q("select set_config('request.jwt.claims', $1, true)", [JSON.stringify({ sub: userId, role: "authenticated" })]);
    await q("set local role authenticated");
    return fn(q);
  });
}
