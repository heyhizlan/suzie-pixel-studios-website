import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { GET } from "@/app/auth/callback/route";
import { requestCode, signOut } from "@/app/actions";
import { getUser } from "@/server/auth";
import { supabaseAuth } from "@/server/auth/supabase";
import { one, query } from "@/server/db";
import { jar } from "./stubs/headers";
import { fakeSupabase } from "./stubs/supabase";

vi.mock("next/navigation", () => ({ redirect: (to: string) => { throw new Error(`redirect:${to}`); }, notFound: () => { throw new Error("notFound"); } }));
const URL_ = "http://supabase.test", SITE = "http://localhost:3000", sb = fakeSupabase(URL_);
const form = (o: Record<string, string>) => { const f = new FormData(); for (const [k, v] of Object.entries(o)) f.set(k, v); return f; };
const open = async (q: string) => { const r = await GET(new Request(`${SITE}/auth/callback${q}`)); return { status: r.status, to: r.headers.get("location")!.replace(SITE, "") }; };
const ask = (next = "/account", email = "linkuser@example.com") => requestCode(null, form({ email, next }));
const session = () => [...jar.keys()].filter((k) => /-auth-token(\.\d+)?$/.test(k));

describe("signing in by email link", () => {
  beforeAll(async () => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", URL_); vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "sb_publishable_test"); vi.stubEnv("NEXT_PUBLIC_SITE_URL", SITE);
    vi.stubGlobal("fetch", (i: RequestInfo | URL, o?: RequestInit) => sb.handle(new Request(i, o)));
    sb.state.users.set("linkuser@example.com", (await one("insert into auth.users (email) values ('linkuser@example.com') returning id"))!.id);
  });
  afterAll(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); });
  beforeEach(async () => { jar.clear(); sb.state.limit = null; await query("delete from rate_limits"); });

  it("signs in, saves every part of the session and returns to the asked page", async () => {
    expect(await ask("/account/orders")).toMatchObject({ ok: true, step: "code" });
    expect(await open(`?code=${sb.state.last}`)).toEqual({ status: 303, to: "/account/orders" });
    expect(session().length).toBeGreaterThan(1); // long sessions are split over several cookies
    expect(jar.has("sps_email_next")).toBe(false);
    expect((await supabaseAuth.current())?.email).toBe("linkuser@example.com");
    expect((await getUser())?.email).toBe("linkuser@example.com");
  });
  it("explains a link opened in another browser, without spending the code", async () => {
    await ask("/admin"); const here = new Map(jar), calls = sb.state.tokenCalls;
    jar.clear();
    expect((await open(`?code=${sb.state.last}`)).to).toBe("/login?error=browser");
    expect(sb.state.tokenCalls).toBe(calls); expect(session()).toEqual([]);
    here.forEach((v, k) => jar.set(k, v));
    expect((await open(`?code=${sb.state.last}`)).to).toBe("/admin");
  });
  it("tells used, expired and broken links apart and keeps the return page", async () => {
    await ask("/checkout"); const used = sb.state.last;
    await open(`?code=${used}`); jar.clear(); await ask("/checkout");
    expect((await open(`?code=${used}`)).to).toBe("/login?error=expired&next=%2Fcheckout");
    expect((await open("?error=access_denied&error_code=otp_expired")).to).toBe("/login?error=expired&next=%2Fcheckout");
    expect((await open("")).to).toBe("/login?error=link&next=%2Fcheckout");
  });
  it("keeps the first link working when a second request is refused", async () => {
    await ask(); const first = sb.state.last;
    sb.state.limit = "For security purposes, you can only request this after 42 seconds.";
    expect((await ask())?.error).toContain("42 seconds");
    sb.state.limit = "email rate limit exceeded";
    expect((await ask())?.error).toContain("limit for sign-in emails");
    expect((await open(`?code=${first}`)).to).toBe("/account");
  });
  it("never returns to another site", async () => {
    for (const next of ["https://evil.example", "//evil.example", "/\\evil.example"]) {
      jar.clear(); await ask(next);
      expect((await open(`?code=${sb.state.last}&next=${encodeURIComponent(next)}`)).to).toBe("/account");
    }
  });
  it("signs out", async () => {
    await ask(); await open(`?code=${sb.state.last}`); expect(await supabaseAuth.current()).not.toBeNull();
    await expect(signOut(form({}))).rejects.toThrow("redirect:/");
    expect(session()).toEqual([]); expect(await supabaseAuth.current()).toBeNull();
  });
  it("stops after five requests for one address", async () => {
    for (let i = 0; i < 5; i++) expect((await ask())?.ok).toBe(true);
    const before = sb.state.last; expect((await ask())?.ok).toBe(false); expect(sb.state.last).toBe(before);
  });
});
