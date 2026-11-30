import { Redis } from "@upstash/redis";

const KEY = "cleaning:logins";

export type LoginRecord = {
  who: string;
  at: string;
  ua: string;
};

function redis(): Redis | null {
  const url = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!url || !token) return null;
  return new Redis({ url, token });
}

function asRecord(row: unknown): LoginRecord | null {
  try {
    const value = typeof row === "string" ? (JSON.parse(row) as unknown) : row;
    if (!value || typeof value !== "object") return null;
    const record = value as Partial<LoginRecord>;
    if (typeof record.who !== "string" || typeof record.at !== "string") return null;
    return { who: record.who, at: record.at, ua: typeof record.ua === "string" ? record.ua : "" };
  } catch {
    return null;
  }
}

/** Always logs `LOGIN who=<name> at=<iso>`. Stores the same record when Upstash is configured. */
export async function recordLogin(who: string, userAgent: string): Promise<void> {
  const at = new Date().toISOString();
  const ua = userAgent.replace(/[\r\n]/g, " ").slice(0, 300);
  console.log(`LOGIN who=${who} at=${at} ua=${JSON.stringify(ua)}`);

  const client = redis();
  if (!client) return;
  try {
    await client.lpush(KEY, JSON.stringify({ who, at, ua }));
    await client.ltrim(KEY, 0, 199);
  } catch {
    console.error("LOGIN store failed");
  }
}

export async function recentLogins(limit = 8): Promise<LoginRecord[]> {
  const client = redis();
  if (!client) return [];
  try {
    const rows = await client.lrange(KEY, 0, Math.max(0, limit - 1));
    return rows.map(asRecord).filter((row): row is LoginRecord => row !== null);
  } catch {
    console.error("LOGIN store read failed");
    return [];
  }
}
