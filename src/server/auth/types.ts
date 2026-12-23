export interface AuthIdentity { id: string; email: string; aal: "aal1" | "aal2"; authenticatedAt?: number }
export type AuthResult = { ok: true } | { ok: false; error: string };
export interface AuthAdapter {
  name: "supabase" | "demo";
  current(): Promise<AuthIdentity | null>;
  /** Sends a six-digit code. New customers are created on first successful code. */
  requestCode(i: { email: string; firstName?: string; captcha?: string }): Promise<AuthResult>;
  verifyCode(i: { email: string; code: string }): Promise<AuthResult>;
  googleUrl(next: string): Promise<string | null>;
  signOut(everywhere?: boolean): Promise<void>;
  mfa: null | {
    status(): Promise<{ enrolled: boolean; factorId: string | null }>;
    enroll(): Promise<{ factorId: string; qr: string; secret: string } | { error: string }>;
    verify(factorId: string, code: string): Promise<AuthResult>;
  };
}
