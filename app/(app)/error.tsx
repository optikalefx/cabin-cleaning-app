"use client";

export default function Error({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="px-5 py-10">
      <h1 className="font-serif text-3xl text-forest">Something went wrong</h1>
      <p className="mt-3 text-ink-soft">The schedule couldn’t be shown. Try again.</p>
      <button
        type="button"
        onClick={reset}
        className="mt-5 h-11 rounded-full bg-forest px-5 text-sm font-semibold text-[#f6f3ea]"
      >
        Try again
      </button>
    </div>
  );
}
