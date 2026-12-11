import { cookies } from "next/headers";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import type { Person } from "./people";
import { COOKIE_NAME, readSessionToken } from "./session-token";

export async function getSession(): Promise<Person | null> {
  // Session expiry uses the request clock. Stop prerender before that read.
  await connection();
  const jar = await cookies();
  return readSessionToken(jar.get(COOKIE_NAME)?.value, Date.now());
}

export async function requireSession(): Promise<Person> {
  const person = await getSession();
  if (!person) redirect("/login");
  return person;
}
