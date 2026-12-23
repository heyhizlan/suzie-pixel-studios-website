/** Aliased in place of ./demo for the Cloudflare build: the local sign-in bypass is never shipped. */
export const demoAuth = new Proxy({}, { get() { throw new Error("Demo sign-in is not part of this build."); } }) as never;
export const peekDemoCodes = async () => { throw new Error("Not available."); };
