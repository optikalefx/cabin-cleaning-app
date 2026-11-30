import { LoginForm } from "@/components/LoginForm";
import { getSessionSecret } from "@/lib/session-token";

export default function LoginPage() {
  const closed = process.env.NODE_ENV === "production" && !getSessionSecret();

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-between px-6 py-10">
      <div>
        <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-ink-soft">Cabins</p>
        <h1 className="mt-3 font-serif text-4xl leading-tight text-forest">The cleaning schedule</h1>
        <p className="mt-3 text-lg text-ink-soft">
          Bookings, cleans, and days away for the people who take care of the cabins.
        </p>
        {closed ? (
          <p role="alert" className="mt-6 rounded-2xl bg-alert-soft px-4 py-3 text-sm text-alert">
            Sign-in isn’t available until SESSION_SECRET is set.
          </p>
        ) : (
          <LoginForm />
        )}
      </div>
      <p className="pt-10 text-sm text-ink-soft">Lynn, Penny, Stephen, and Sean.</p>
    </main>
  );
}
