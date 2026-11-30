import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { unstable_cache } from "next/cache";
import { buildSchedule } from "./schedule";
import type { Schedule } from "./types";

const FIXTURE = path.join(process.cwd(), "fixtures", "sample-calendar.ics");

function fingerprint(url: string): string {
  return createHash("sha256").update(url).digest("hex").slice(0, 16);
}

/** Cached for 5 minutes. The feed URL stays in this server function and is not part of the cache key. */
const fetchFeed = unstable_cache(
  async (fp: string) => {
    const url = process.env.CLEANING_CAL_ICS_URL?.trim();
    if (!url || fingerprint(url) !== fp) {
      throw new Error("Calendar feed is not configured");
    }
    const response = await fetch(url, {
      cache: "no-store",
      signal: AbortSignal.timeout(10_000),
      headers: { accept: "text/calendar" },
    });
    if (!response.ok) {
      throw new Error(`Calendar feed responded ${response.status}`);
    }
    return response.text();
  },
  ["cleaning-cal-ics"],
  { revalidate: 300 },
);

export type LoadFailure = "missing-url" | "fetch-failed";

export async function loadIcsText(): Promise<{ ok: true; text: string } | { ok: false; reason: LoadFailure }> {
  const url = process.env.CLEANING_CAL_ICS_URL?.trim();
  if (!url) {
    if (process.env.NODE_ENV === "production") {
      return { ok: false, reason: "missing-url" };
    }
    const text = await readFile(FIXTURE, "utf8");
    return { ok: true, text };
  }
  try {
    const text = await fetchFeed(fingerprint(url));
    return { ok: true, text };
  } catch {
    console.error("Calendar feed fetch failed");
    return { ok: false, reason: "fetch-failed" };
  }
}

export async function loadSchedule(
  rangeStart: string,
  rangeEnd: string,
): Promise<{ ok: true; schedule: Schedule } | { ok: false; reason: LoadFailure | "parse-failed" }> {
  const loaded = await loadIcsText();
  if (!loaded.ok) return loaded;
  try {
    return { ok: true, schedule: buildSchedule(loaded.text, rangeStart, rangeEnd) };
  } catch {
    console.error("Calendar parse failed");
    return { ok: false, reason: "parse-failed" };
  }
}
