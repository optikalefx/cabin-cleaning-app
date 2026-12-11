import { diffDays } from "./dates";

function utcDate(ymd: string): Date {
  const [y, m, d] = ymd.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

function formatInUtc(ymd: string, options: Intl.DateTimeFormatOptions): string {
  return new Intl.DateTimeFormat("en-US", { timeZone: "UTC", ...options }).format(utcDate(ymd));
}

export function formatWeekdayDate(ymd: string): string {
  return formatInUtc(ymd, { weekday: "long", month: "long", day: "numeric" });
}

export function formatShort(ymd: string): string {
  return formatInUtc(ymd, { weekday: "short", month: "short", day: "numeric" });
}

export function formatMonthYear(year: number, month: number): string {
  return new Intl.DateTimeFormat("en-US", {
    timeZone: "UTC",
    month: "long",
    year: "numeric",
  }).format(new Date(Date.UTC(year, month - 1, 1)));
}

export function formatRange(start: string, end: string): string {
  if (start === end) return formatShort(start);
  return `${formatShort(start)} – ${formatShort(end)}`;
}

/** "Today", "Tomorrow", or "In N days". Past dates read as "N days ago". */
export function relativeDay(today: string, date: string): string {
  const n = diffDays(today, date);
  if (n === 0) return "Today";
  if (n === 1) return "Tomorrow";
  if (n > 1) return `In ${n} days`;
  if (n === -1) return "Yesterday";
  return `${Math.abs(n)} days ago`;
}

export function daysUntil(today: string, date: string): number {
  return diffDays(today, date);
}

/** Visible label for an away day, using the name parsed from the event title. */
export function awayLabel(person: string): string {
  return `${person} away`;
}

/** Legend text when no single cabin is in scope. */
export const SAME_DAY_RESET_LEGEND = "Same-day reset";

/** Label beside one clean. Does not say "today", which would mean the current date. */
export function sameDayResetLabel(cabin: string): string {
  return `${cabin} same-day reset`;
}
