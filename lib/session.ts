import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import type { Person } from "./people";
import { COOKIE_NAME, readSessionToken } from "./session-token";

export async function getSession(): Promise<Person | null> {
  const jar = await cookies();
  return readSessionToken(jar.get(COOKIE_NAME)?.value);
}

export async function requireSession(): Promise<Person> {
  const person = await getSession();
  if (!person) redirect("/login");
  return person;
}
