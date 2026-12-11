import Link from "next/link";
import { cabinColor } from "@/lib/cabins";
import {
  SAME_DAY_RESET_LEGEND,
  awayLabel,
  formatShort,
  formatWeekdayDate,
  relativeDay,
  sameDayResetLabel,
} from "@/lib/format";
import { NoteBlock, NoteIcon, ResetIcon, SameDayResetLabel } from "@/components/ScheduleMarks";
import type { DayModel } from "@/lib/types";

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export function MonthCalendar({
  monthLabel,
  prevHref,
  nextHref,
  weeks,
  lanes,
  today,
  viewer,
  viewerIsCleaner,
  selected,
  monthQuery,
}: {
  monthLabel: string;
  prevHref: string;
  nextHref: string;
  weeks: (DayModel | null)[][];
  lanes: string[];
  today: string;
  viewer: string;
  viewerIsCleaner: boolean;
  selected: string;
  monthQuery: string;
}) {
  const selectedDay = weeks.flat().find((day) => day?.date === selected) ?? null;

  return (
    <div className="px-4 pb-4 pt-3">
      <div className="flex items-center justify-between gap-2">
        <Link
          href={prevHref}
          aria-label="Previous month"
          className="grid h-11 w-11 place-items-center rounded-full text-2xl text-forest"
        >
          ‹
        </Link>
        <h1 className="font-serif text-2xl text-forest">{monthLabel}</h1>
        <Link
          href={nextHref}
          aria-label="Next month"
          className="grid h-11 w-11 place-items-center rounded-full text-2xl text-forest"
        >
          ›
        </Link>
      </div>

      <div className="mt-3 overflow-hidden rounded-3xl border border-line bg-card" aria-label={monthLabel}>
        <div className="grid grid-cols-7 border-b border-line">
          {WEEKDAYS.map((day) => (
            <div
              key={day}
              className="py-2 text-center text-[10px] font-semibold uppercase tracking-wide text-ink-soft"
            >
              {day}
            </div>
          ))}
        </div>
        {weeks.map((week, weekIndex) => (
          <div key={weekIndex} className="grid grid-cols-7">
            {week.map((day, dayIndex) =>
              day ? (
                <DayCell
                  key={day.date}
                  day={day}
                  lanes={lanes}
                  today={today}
                  viewer={viewer}
                  viewerIsCleaner={viewerIsCleaner}
                  selected={day.date === selected}
                  href={`/calendar?month=${monthQuery}&day=${day.date}#day`}
                />
              ) : (
                <div key={`empty-${weekIndex}-${dayIndex}`} className="min-h-[4.6rem] bg-paper/40" />
              ),
            )}
          </div>
        ))}
      </div>

      <ul className="mt-3 flex flex-wrap gap-x-3 gap-y-1 px-1 text-xs text-ink-soft">
        {lanes.map((cabin) => (
          <li key={cabin} className="flex items-center gap-1.5">
            <span className="inline-block h-2 w-4 rounded-full" style={{ background: cabinColor(cabin) }} />
            {cabin}
          </li>
        ))}
        <li>Away days show the person’s name</li>
        {viewerIsCleaner ? <li>Your cleans are highlighted</li> : null}
        <li className="flex items-start gap-1.5 font-semibold text-reset">
          <ResetIcon className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          <span>{SAME_DAY_RESET_LEGEND}</span>
        </li>
        <li className="flex items-center gap-1.5">
          <NoteIcon className="h-3.5 w-3.5 shrink-0 text-forest" />
          Note on that booking or clean
        </li>
      </ul>

      <DayDetail day={selectedDay} today={today} viewer={viewer} viewerIsCleaner={viewerIsCleaner} />
    </div>
  );
}

function DayCell({
  day,
  lanes,
  today,
  viewer,
  viewerIsCleaner,
  selected,
  href,
}: {
  day: DayModel;
  lanes: string[];
  today: string;
  viewer: string;
  viewerIsCleaner: boolean;
  selected: boolean;
  href: string;
}) {
  const mine = viewerIsCleaner && day.cleans.some((clean) => clean.cleaner === viewer);
  const dayNumber = Number(day.date.slice(8));
  const hasNote = day.bookings.some((booking) => booking.note) || day.cleans.some((clean) => clean.note);
  const label = [
    formatWeekdayDate(day.date),
    ...day.bookings.map((booking) =>
      booking.note ? `${booking.cabin} booked, note: ${booking.note}` : `${booking.cabin} booked`,
    ),
    ...day.cleans.map((clean) => {
      const parts = [`${clean.cleaner} cleans ${clean.cabin}`];
      if (clean.sameDayReset) parts.push(sameDayResetLabel(clean.cabin));
      if (clean.note) parts.push(`note: ${clean.note}`);
      return parts.join(", ");
    }),
    ...day.aways.map((person) => awayLabel(person)),
  ].join(", ");

  return (
    <Link
      href={href}
      aria-label={label}
      aria-current={selected ? "date" : undefined}
      className={`flex min-h-[4.6rem] min-w-0 flex-col overflow-hidden border-t border-line px-0.5 py-1 text-left ${
        mine ? "bg-moss" : ""
      } ${selected ? "ring-2 ring-inset ring-forest" : ""}`}
    >
      <span className="flex items-center justify-between pr-0.5">
        <span
          className={`ml-0.5 inline-grid h-5 w-5 place-items-center rounded-full text-[11px] font-semibold ${
            day.date === today ? "bg-forest text-[#f6f3ea]" : "text-ink"
          }`}
        >
          {dayNumber}
        </span>
        {hasNote ? <NoteIcon className="h-3 w-3 shrink-0 text-forest" /> : null}
      </span>
      <span className="mt-1 flex flex-col gap-0.5">
        {lanes.map((cabin) => {
          const hits = day.bookings.filter((booking) => booking.cabin === cabin);
          if (hits.length === 0) return <span key={cabin} className="block h-1.5" />;
          const starts = hits.some((booking) => booking.starts);
          const ends = hits.some((booking) => booking.ends);
          return (
            <span
              key={cabin}
              className={`block h-1.5 ${starts ? "ml-0.5 rounded-l-full" : ""} ${ends ? "mr-0.5 rounded-r-full" : ""}`}
              style={{ background: cabinColor(cabin) }}
            />
          );
        })}
      </span>
      <span className="mt-0.5 space-y-0.5">
        {day.cleans.slice(0, 2).map((clean) => (
          <span
            key={`${clean.cabin}-${clean.cleaner}`}
            className={`flex items-center justify-center gap-0.5 text-center text-[10px] leading-tight font-semibold ${
              clean.sameDayReset
                ? "text-reset"
                : viewerIsCleaner && clean.cleaner === viewer
                  ? "text-forest"
                  : "text-ink"
            }`}
          >
            {clean.sameDayReset ? <ResetIcon className="h-2.5 w-2.5 shrink-0" /> : null}
            <span className="truncate">{clean.cleaner}</span>
          </span>
        ))}
        {day.aways.map((person) => (
          <span key={person} className="block truncate text-center text-[9px] leading-tight text-ink-soft">
            {awayLabel(person)}
          </span>
        ))}
      </span>
    </Link>
  );
}

function DayDetail({
  day,
  today,
  viewer,
  viewerIsCleaner,
}: {
  day: DayModel | null;
  today: string;
  viewer: string;
  viewerIsCleaner: boolean;
}) {
  if (!day) return null;
  const empty = day.bookings.length === 0 && day.cleans.length === 0 && day.aways.length === 0;
  return (
    <section id="day" aria-live="polite" className="mt-4 scroll-mb-28 rounded-3xl bg-card px-4 py-4">
      <h2 className="font-serif text-2xl text-forest">{formatWeekdayDate(day.date)}</h2>
      <p className="text-sm text-ink-soft">{relativeDay(today, day.date)}</p>
      {empty ? <p className="mt-3 text-sm text-ink-soft">Nothing scheduled.</p> : null}
      <ul className="mt-3 space-y-3">
        {uniqueBookings(day).map((booking) => (
          <li key={`${booking.cabin}-${booking.checkIn}`}>
            <p className="font-semibold" style={{ color: cabinColor(booking.cabin) }}>
              {booking.cabin}
            </p>
            <p className="text-sm text-ink-soft">
              Booked {formatShort(booking.checkIn)} – {formatShort(booking.checkOut)}
              {booking.starts ? " · check-in" : ""}
              {booking.ends ? " · checkout" : ""}
            </p>
            {booking.note ? <NoteBlock note={booking.note} /> : null}
          </li>
        ))}
        {day.cleans.map((clean) => {
          const mine = viewerIsCleaner && clean.cleaner === viewer;
          return (
            <li key={`${clean.cabin}-${clean.cleaner}`}>
              <p className={`text-sm ${mine ? "font-semibold text-forest" : ""}`}>
                {clean.cleaner} cleans {clean.cabin}
                {mine ? " · yours" : ""}
              </p>
              {clean.sameDayReset ? <SameDayResetLabel cabin={clean.cabin} /> : null}
              {clean.note ? <NoteBlock note={clean.note} /> : null}
            </li>
          );
        })}
        {day.aways.map((person) => (
          <li key={person} className="text-sm text-ink-soft">
            {awayLabel(person)}
            {person === viewer ? " · you" : ""}
          </li>
        ))}
      </ul>
    </section>
  );
}

function uniqueBookings(day: DayModel) {
  const seen = new Set<string>();
  return day.bookings.filter((booking) => {
    const key = `${booking.cabin}|${booking.checkIn}|${booking.checkOut}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}
