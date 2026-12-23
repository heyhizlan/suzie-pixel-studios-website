/** Aliased in place of ./pglite for the Cloudflare build so the demo database is never shipped. */
export async function openDemoDatabase(): Promise<never> {
  throw new Error("The demo database is not part of this build. Set DATABASE_URL.");
}
