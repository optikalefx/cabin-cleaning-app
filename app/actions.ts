"use server";

import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { authenticate } from "@/lib/auth";
import { recordLogin } from "@/lib/logins";
import {
  COOKIE_NAME,
  SESSION_MAX_AGE_SECONDS,
  createSessionToken,
  sessionCookieOptions,
} from "@/lib/session-token";

export type LoginState = { error: string } | undefined;

export async function login(_prev: LoginState, formData: FormData): Promise<LoginState> {
  const password = String(formData.get("password") ?? "");
  const person = authenticate(password);
  if (!person) return { error: "That password isn’t right." };

  const token = await createSessionToken(person);
  if (!token) return { error: "Sign-in isn’t available right now." };

  const jar = await cookies();
  jar.set(COOKIE_NAME, token, sessionCookieOptions(SESSION_MAX_AGE_SECONDS));

  const headerList = await headers();
  await recordLogin(person, headerList.get("user-agent") ?? "");
  redirect("/");
}

export async function logout(): Promise<void> {
  const jar = await cookies();
  jar.set(COOKIE_NAME, "", sessionCookieOptions(0));
  redirect("/login");
}
