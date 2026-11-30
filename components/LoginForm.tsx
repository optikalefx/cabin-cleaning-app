"use client";

import { useActionState } from "react";
import { login, type LoginState } from "@/app/actions";

export function LoginForm() {
  const [state, action, pending] = useActionState<LoginState, FormData>(login, undefined);

  return (
    <form action={action} className="mt-8">
      <label htmlFor="password" className="text-sm font-semibold text-ink">
        Password
      </label>
      <input
        id="password"
        name="password"
        type="password"
        autoComplete="current-password"
        autoCapitalize="none"
        autoCorrect="off"
        spellCheck={false}
        required
        enterKeyHint="go"
        className="mt-2 h-12 w-full rounded-2xl border border-line bg-card px-4 text-base text-ink"
      />
      {state?.error ? (
        <p role="alert" className="mt-3 text-sm font-semibold text-alert">
          {state.error}
        </p>
      ) : null}
      <button
        type="submit"
        disabled={pending}
        className="mt-4 h-12 w-full rounded-full bg-forest text-base font-semibold text-[#f6f3ea] disabled:opacity-60"
      >
        {pending ? "Checking…" : "Continue"}
      </button>
    </form>
  );
}
