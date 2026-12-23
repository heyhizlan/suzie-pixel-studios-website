/** Aliased in place of ./demo for the Cloudflare build: simulated payments are never shipped. */
const no = () => { throw new Error("Demo payments are not part of this build."); };
export type DemoOutcome = string;
export const demoWebhookSecret: () => string = no;
export const sendDemoEvent: (...a: unknown[]) => Promise<Response> = no;
