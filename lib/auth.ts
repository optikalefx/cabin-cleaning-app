import { timingSafeEqual } from "node:crypto";
import { passwordMap, type Person } from "./people";

function safeEqual(a: string, b: string): boolean {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  if (left.length !== right.length) {
    timingSafeEqual(left, Buffer.alloc(left.length));
    return false;
  }
  return timingSafeEqual(left, right);
}

/** Case-insensitive. Returns null when the password is not one of the known people. */
export function authenticate(password: string): Person | null {
  const key = password.trim().toLowerCase();
  if (!key) return null;
  let found: Person | null = null;
  for (const [candidate, person] of passwordMap()) {
    if (safeEqual(candidate, key)) found = person;
  }
  return found;
}
