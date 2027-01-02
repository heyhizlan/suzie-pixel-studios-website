/** A tiny in-memory request, so server code can be tested without a running Next.js. */
export const jar = new Map<string, string>();
export const hdrs = new Headers({ "user-agent": "vitest" });
export const cookies = async () => ({ get: (k: string) => (jar.has(k) ? { name: k, value: jar.get(k)! } : undefined), set: (k: string, v: string, o?: { maxAge?: number }) => void (o?.maxAge === 0 ? jar.delete(k) : jar.set(k, v)), delete: (k: string) => void jar.delete(k), getAll: () => [...jar].map(([name, value]) => ({ name, value })) });
export const headers = async () => hdrs;
