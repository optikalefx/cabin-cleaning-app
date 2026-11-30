import { afterEach, describe, expect, it, vi } from "vitest";
import { authenticate } from "../lib/auth";
import { createSessionToken, readSessionToken } from "../lib/session-token";

describe("passwords", () => {
  const previous = process.env.CLEANING_PASSWORDS;

  afterEach(() => {
    if (previous === undefined) delete process.env.CLEANING_PASSWORDS;
    else process.env.CLEANING_PASSWORDS = previous;
  });

  it("maps the default passwords regardless of case", () => {
    expect(authenticate("penny")).toBe("Penny");
    expect(authenticate("LYNN")).toBe("Lynn");
    expect(authenticate(" Stephen ")).toBe("Stephen");
    expect(authenticate("sean")).toBe("Sean");
    expect(authenticate("nope")).toBeNull();
    expect(authenticate("")).toBeNull();
  });

  it("lets CLEANING_PASSWORDS replace the defaults", () => {
    process.env.CLEANING_PASSWORDS = "creek:Penny,woods:Sean";
    expect(authenticate("creek")).toBe("Penny");
    expect(authenticate("penny")).toBeNull();
    expect(authenticate("woods")).toBe("Sean");
  });
});

describe("session cookie", () => {
  it("round-trips a signed token for about 90 days", async () => {
    const now = Date.parse("2026-11-30T12:00:00Z");
    const token = await createSessionToken("Penny", now);
    expect(token).toBeTruthy();
    expect(await readSessionToken(token!, now + 89 * 24 * 60 * 60 * 1000)).toBe("Penny");
    expect(await readSessionToken(token!, now + 91 * 24 * 60 * 60 * 1000)).toBeNull();
  });

  it("rejects a tampered token", async () => {
    const token = await createSessionToken("Sean", Date.parse("2026-11-30T12:00:00Z"));
    const [body, sig] = token!.split(".");
    const flipped = `${body}.${sig.slice(0, -1)}${sig.endsWith("a") ? "b" : "a"}`;
    expect(await readSessionToken(flipped)).toBeNull();
    expect(await readSessionToken(`${body}x.${sig}`)).toBeNull();
  });

  it("fails closed in production when SESSION_SECRET is missing", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("SESSION_SECRET", "");
    expect(await createSessionToken("Lynn")).toBeNull();
    expect(await readSessionToken("anything.goes")).toBeNull();
    vi.unstubAllEnvs();
  });
});
