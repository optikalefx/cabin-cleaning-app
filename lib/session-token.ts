import { timingSafeEqual } from "node:crypto";
import { isPerson, type Person } from "./people";

export const COOKIE_NAME = "cabin_session";
export const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 90;

type Payload = { name: Person; exp: number };

export function getSessionSecret(): string | null {
  const secret = process.env.SESSION_SECRET?.trim();
  if (secret) return secret;
  if (process.env.NODE_ENV === "production") return null;
  return "dev-only-insecure-session-secret";
}

export function sessionCookieOptions(maxAge: number) {
  return {
    httpOnly: true as const,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax" as const,
    path: "/",
    maxAge,
  };
}

function toB64url(bytes: Uint8Array): string {
  return Buffer.from(bytes).toString("base64url");
}

async function sign(payload: string, secret: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const sig = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(payload));
  return toB64url(new Uint8Array(sig));
}

function safeEqual(a: string, b: string): boolean {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  if (left.length !== right.length) return false;
  return timingSafeEqual(left, right);
}

export async function createSessionToken(name: Person, now = Date.now()): Promise<string | null> {
  const secret = getSessionSecret();
  if (!secret) return null;
  const payload: Payload = { name, exp: now + SESSION_MAX_AGE_SECONDS * 1000 };
  const body = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  const sig = await sign(body, secret);
  return `${body}.${sig}`;
}

export async function readSessionToken(token: string | undefined | null, now?: number): Promise<Person | null> {
  if (!token || token.length > 512) return null;
  const secret = getSessionSecret();
  if (!secret) return null;
  const current = now ?? Date.now();
  const dot = token.indexOf(".");
  if (dot <= 0) return null;
  const body = token.slice(0, dot);
  const sig = token.slice(dot + 1);
  const expected = await sign(body, secret);
  if (!safeEqual(sig, expected)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(body, "base64url").toString("utf8")) as Partial<Payload>;
    if (!parsed.name || !isPerson(parsed.name)) return null;
    if (typeof parsed.exp !== "number" || parsed.exp <= current) return null;
    return parsed.name;
  } catch {
    return null;
  }
}
