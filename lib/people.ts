export const PEOPLE = ["Lynn", "Penny", "Stephen", "Sean"] as const;

export type Person = (typeof PEOPLE)[number];

export type Role = "cleaner" | "owner";

const DEFAULT_PASSWORDS: Record<string, Person> = {
  penny: "Penny",
  lynn: "Lynn",
  stephen: "Stephen",
  sean: "Sean",
};

export function isPerson(value: string): value is Person {
  return (PEOPLE as readonly string[]).includes(value);
}

export function roleOf(person: Person): Role {
  return person === "Lynn" || person === "Penny" ? "cleaner" : "owner";
}

export function canonicalPerson(name: string): Person | null {
  const match = PEOPLE.find((person) => person.toLowerCase() === name.trim().toLowerCase());
  return match ?? null;
}

/** Title-case a cleaner or away name, keeping the four known people exact. */
export function displayName(name: string): string {
  const known = canonicalPerson(name);
  if (known) return known;
  return name
    .trim()
    .replace(/\s+/g, " ")
    .replace(/\b[a-z]/g, (letter) => letter.toUpperCase());
}

/**
 * Password → person. Defaults are the first names, case-insensitive.
 * CLEANING_PASSWORDS replaces the map when set: `password:Person,password:Person`.
 */
export function passwordMap(): Map<string, Person> {
  const raw = process.env.CLEANING_PASSWORDS?.trim();
  if (!raw) {
    return new Map(Object.entries(DEFAULT_PASSWORDS));
  }
  const map = new Map<string, Person>();
  for (const part of raw.split(",")) {
    const idx = part.indexOf(":");
    if (idx <= 0) continue;
    const password = part.slice(0, idx).trim().toLowerCase();
    const person = canonicalPerson(part.slice(idx + 1));
    if (password && person) map.set(password, person);
  }
  if (map.size === 0) {
    console.error("CLEANING_PASSWORDS is set but has no valid people");
  }
  return map;
}
