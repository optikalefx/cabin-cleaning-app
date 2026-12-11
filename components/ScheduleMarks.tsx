import { sameDayResetLabel } from "@/lib/format";

export function ResetIcon({ className = "h-4 w-4" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={className}
      aria-hidden="true"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M3 12a9 9 0 1 0 3-6.7" />
      <path d="M3 4v6h6" />
    </svg>
  );
}

export function NoteIcon({ className = "h-4 w-4" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={className}
      aria-hidden="true"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M7 3h8l5 5v13a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1z" />
      <path d="M15 3v6h6" />
      <path d="M9 13h6" />
      <path d="M9 17h4" />
    </svg>
  );
}

export function SameDayResetLabel({
  cabin,
  tone = "default",
}: {
  cabin: string;
  tone?: "default" | "on-dark";
}) {
  const className =
    tone === "on-dark"
      ? "mt-3 flex items-start gap-1.5 rounded-2xl bg-reset-soft px-3 py-2 text-sm font-semibold leading-snug text-reset"
      : "mt-2 flex items-start gap-1.5 text-sm font-semibold leading-snug text-reset";
  return (
    <p className={className}>
      <ResetIcon className="mt-0.5 h-4 w-4 shrink-0" />
      <span>{sameDayResetLabel(cabin)}</span>
    </p>
  );
}

export function NoteBlock({ note, tone = "default" }: { note: string; tone?: "default" | "on-dark" }) {
  const className =
    tone === "on-dark"
      ? "mt-3 flex items-start gap-2 rounded-2xl bg-[#f6f3ea] px-3 py-2 text-sm leading-snug text-ink"
      : "mt-2 flex items-start gap-2 text-sm leading-snug text-ink";
  return (
    <p className={className}>
      <NoteIcon className="mt-0.5 h-4 w-4 shrink-0 text-forest" />
      <span className="sr-only">Note: </span>
      <span className="min-w-0 whitespace-pre-line break-words">{note}</span>
    </p>
  );
}

export function CleanFlags({
  cabin,
  sameDayReset,
  notes,
  tone = "default",
}: {
  cabin: string;
  sameDayReset: boolean;
  notes: string[];
  tone?: "default" | "on-dark";
}) {
  if (!sameDayReset && notes.length === 0) return null;
  return (
    <div>
      {sameDayReset ? <SameDayResetLabel cabin={cabin} tone={tone} /> : null}
      {notes.map((note) => (
        <NoteBlock key={note} note={note} tone={tone} />
      ))}
    </div>
  );
}
