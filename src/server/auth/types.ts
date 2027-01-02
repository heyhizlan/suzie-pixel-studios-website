export interface AuthIdentity { id: string; email: string; aal: "aal1" | "aal2"; authenticatedAt?: number }
export type AuthResult = { ok: true } | { ok: false; error: string };
/** Why an email link did not sign someone in. The wording is in src/lib/sign-in-errors.ts. */
export type LinkProblem = "expired" | "browser" | "link";
export interface AuthAdapter {
  name: "supabase" | "demo";
  current(): Promise<AuthIdentity | null>;
  /** Sends a six-digit code. New customers are created on first successful code. */
  requestCode(i: { email: string; firstName?: string; captcha?: string }): Promise<AuthResult>;
  verifyCode(i: { email: string; code: string }): Promise<AuthResult>;
  /** Turns the one-time code on /auth/callback into a session. Only works in the browser that asked for it. */
  exchangeCode(code: string): Promise<{ ok: true } | { ok: false; reason: LinkProblem }>;
  googleUrl(next: string): Promise<string | null>;
  signOut(everywhere?: boolean): Promise<void>;
  mfa: null | {
    status(): Promise<{ enrolled: boolean; factorId: string | null }>;
    enroll(): Promise<{ factorId: string; qr: string; secret: string } | { error: string }>;
    verify(factorId: string, code: string): Promise<AuthResult>;
  };
}
