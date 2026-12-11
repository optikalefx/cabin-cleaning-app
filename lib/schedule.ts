import { addDays } from "./dates";
import { occurrencesInRange, parseIcs } from "./ics";
import { displayName } from "./people";
import type { Away, Booking, Clean, Schedule } from "./types";

export type Classified =
  | { kind: "booking"; cabin: string }
  | { kind: "clean"; cabin: string; cleaner: string }
  | { kind: "away"; person: string };

const DASH = "[—–−-]";

function tidy(value: string): string {
  return value.replace(/\s+/g, " ").trim();
}

/**
 * Keep lines that start with "Note:" (any capitalization). Everything else in the
 * description, including an "iCal UID …" line, is ignored.
 */
export function noteFromDescription(description: string): string | null {
  const notes: string[] = [];
  for (const rawLine of description.split(/\r?\n/)) {
    const match = /^\s*note:\s*(.*?)\s*$/i.exec(rawLine);
    if (!match) continue;
    const text = tidy(match[1]);
    if (text) notes.push(text);
  }
  return notes.length > 0 ? notes.join("\n") : null;
}

function resetKey(cabin: string, date: string): string {
  return `${cabin.toLowerCase()}|${date}`;
}

/**
 * Bookings end with "Booked". Away days are "<Name> Away".
 * Cleans are "<Cabin> — <Cleaner>" or the older "<Cabin> Cleaning — <Cleaner>".
 * Dashes may be an em dash, en dash, hyphen, or minus.
 */
export function classifySummary(summary: string): Classified | null {
  const text = tidy(summary);
  if (!text) return null;

  const booked = text.match(/^(.+?)\s+Booked$/i);
  if (booked) {
    const cabin = tidy(booked[1]);
    if (!cabin) return null;
    return { kind: "booking", cabin: displayName(cabin) };
  }

  const away = text.match(/^(.+?)\s+Away$/i);
  if (away) {
    const person = displayName(away[1]);
    if (!person) return null;
    return { kind: "away", person };
  }

  const cleaning = text.match(new RegExp(`^(.+?)\\s+Cleaning\\s*${DASH}\\s*(.+)$`, "i"));
  if (cleaning) {
    return clean(cleaning[1], cleaning[2]);
  }

  const dashed = text.match(new RegExp(`^(.+?)\\s*${DASH}\\s*(.+)$`, "i"));
  if (dashed) {
    return clean(dashed[1], dashed[2]);
  }

  return null;
}

function clean(cabinRaw: string, cleanerRaw: string): Classified | null {
  const cabin = displayName(tidy(cabinRaw).replace(/\s+Cleaning$/i, ""));
  const cleaner = displayName(tidy(cleanerRaw));
  if (!cabin || !cleaner) return null;
  if (/booked/i.test(cabin) || /booked/i.test(cleaner)) return null;
  return { kind: "clean", cabin, cleaner };
}

export function buildSchedule(ics: string, rangeStart: string, rangeEnd: string): Schedule {
  const occurrences = occurrencesInRange(parseIcs(ics), rangeStart, rangeEnd);
  const bookings: Booking[] = [];
  const cleans: Clean[] = [];
  const aways: Away[] = [];

  for (const item of occurrences) {
    const classified = classifySummary(item.summary);
    if (!classified) continue;
    const endInclusive = addDays(item.endExclusive, -1);
    if (endInclusive < item.start) continue;

    const note = noteFromDescription(item.description);

    if (classified.kind === "booking") {
      bookings.push({
        cabin: classified.cabin,
        checkIn: item.start,
        checkOut: endInclusive,
        uid: item.uid,
        note,
      });
      continue;
    }

    if (classified.kind === "away") {
      aways.push({
        person: classified.person,
        start: item.start,
        end: endInclusive,
        uid: item.uid,
      });
      continue;
    }

    let date = item.start;
    while (date <= endInclusive) {
      cleans.push({
        cabin: classified.cabin,
        cleaner: classified.cleaner,
        date,
        uid: item.uid,
        note,
        sameDayReset: false,
      });
      date = addDays(date, 1);
    }
  }

  const checkIns = new Set(bookings.map((booking) => resetKey(booking.cabin, booking.checkIn)));
  for (const clean of cleans) {
    clean.sameDayReset = checkIns.has(resetKey(clean.cabin, clean.date));
  }

  bookings.sort((a, b) => a.checkIn.localeCompare(b.checkIn) || a.cabin.localeCompare(b.cabin));
  cleans.sort((a, b) => a.date.localeCompare(b.date) || a.cabin.localeCompare(b.cabin) || a.cleaner.localeCompare(b.cleaner));
  aways.sort((a, b) => a.start.localeCompare(b.start) || a.person.localeCompare(b.person));
  return { bookings, cleans, aways };
}

export function unassignedCheckouts(schedule: Schedule, today: string): Booking[] {
  return schedule.bookings.filter((booking) => {
    if (booking.checkOut < today) return false;
    return !schedule.cleans.some(
      (clean) =>
        clean.date === booking.checkOut && clean.cabin.toLowerCase() === booking.cabin.toLowerCase(),
    );
  });
}

/**
 * Notes to show beside a clean in the upcoming list, where the booking itself is not a row.
 * Includes the clean's own note and notes from stays that check out or check in that day.
 */
export function notesForClean(clean: Clean, bookings: Booking[]): string[] {
  const notes: string[] = [];
  const push = (note: string | null) => {
    if (note && !notes.includes(note)) notes.push(note);
  };
  push(clean.note);
  const cabin = clean.cabin.toLowerCase();
  for (const booking of bookings) {
    if (booking.cabin.toLowerCase() !== cabin) continue;
    if (booking.checkOut === clean.date || booking.checkIn === clean.date) push(booking.note);
  }
  return notes;
}

export function cleansFor(schedule: Schedule, today: string, person?: string): Clean[] {
  return schedule.cleans.filter((clean) => {
    if (clean.date < today) return false;
    if (!person) return true;
    return clean.cleaner.toLowerCase() === person.toLowerCase();
  });
}

export function upcomingAways(schedule: Schedule, today: string, person: string): Away[] {
  return schedule.aways.filter(
    (away) => away.end >= today && away.person.toLowerCase() === person.toLowerCase(),
  );
}
