import crypto from "node:crypto";
import { cookies } from "next/headers";

export const ADMIN_SESSION_COOKIE = "lukas_admin_session";
const SESSION_TTL_SECONDS = 60 * 60 * 8; // 8 hours

function getExpectedPasscode(): { passcode: string; usingDemoDefault: boolean } {
  const configured = process.env.ADMIN_PASSCODE?.trim();
  if (configured && configured.length >= 4) {
    return { passcode: configured, usingDemoDefault: false };
  }
  return { passcode: "lukas-admin-2026", usingDemoDefault: true };
}

function getSigningSecret(): string {
  return (
    process.env.ADMIN_SESSION_SECRET?.trim() ||
    process.env.GROQ_API_KEY?.trim() ||
    "lukas-local-session-key"
  );
}

export function isUsingDemoAdminPasscode(): boolean {
  return getExpectedPasscode().usingDemoDefault;
}

export function verifyAdminPasscode(input: string): boolean {
  const expected = getExpectedPasscode().passcode;
  const a = Buffer.from(input.trim(), "utf8");
  const b = Buffer.from(expected, "utf8");
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export function createAdminSessionToken(): string {
  const exp = Math.floor(Date.now() / 1000) + SESSION_TTL_SECONDS;
  const payload = String(exp);
  const sig = crypto
    .createHmac("sha256", getSigningSecret())
    .update(payload)
    .digest("hex");
  return `${payload}.${sig}`;
}

export function verifyAdminSessionToken(token: string | undefined): boolean {
  if (!token) return false;
  const parts = token.split(".");
  if (parts.length !== 2) return false;
  const [payload, sig] = parts;
  const exp = Number(payload);
  if (!Number.isFinite(exp) || exp < Math.floor(Date.now() / 1000)) {
    return false;
  }
  const expectedSig = crypto
    .createHmac("sha256", getSigningSecret())
    .update(payload)
    .digest("hex");
  const a = Buffer.from(sig, "utf8");
  const b = Buffer.from(expectedSig, "utf8");
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export async function isAdminRequestAuthenticated(): Promise<boolean> {
  const store = await cookies();
  const token = store.get(ADMIN_SESSION_COOKIE)?.value;
  return verifyAdminSessionToken(token);
}
