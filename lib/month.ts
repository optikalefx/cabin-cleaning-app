import { addDays, monthStart, nextMonthStart, weekdayIndex } from "./dates";
import { cabinSort } from "./cabins";
import type { DayModel, Schedule } from "./types";

export function buildMonth(
  year: number,
  month: number,
  schedule: Schedule,
): { weeks: (DayModel | null)[][]; lanes: string[] } {
  const first = monthStart(year, month);
  const last = addDays(nextMonthStart(year, month), -1);
  const lead = weekdayIndex(first);
  const cells: (DayModel | null)[] = [];
  for (let i = 0; i < lead; i += 1) cells.push(null);

  const cabins = new Set<string>();
  for (let date = first; date <= last; date = addDays(date, 1)) {
    const day = dayModel(date, schedule);
    for (const booking of day.bookings) cabins.add(booking.cabin);
    cells.push(day);
  }
  while (cells.length % 7 !== 0) cells.push(null);

  const weeks: (DayModel | null)[][] = [];
  for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7));
  return { weeks, lanes: [...cabins].sort(cabinSort) };
}

function dayModel(date: string, schedule: Schedule): DayModel {
  const bookings = schedule.bookings
    .filter((booking) => booking.checkIn <= date && booking.checkOut >= date)
    .map((booking) => ({
      cabin: booking.cabin,
      checkIn: booking.checkIn,
      checkOut: booking.checkOut,
      starts: booking.checkIn === date,
      ends: booking.checkOut === date,
      note: booking.note,
    }))
    .sort((a, b) => cabinSort(a.cabin, b.cabin));

  const cleans = schedule.cleans
    .filter((clean) => clean.date === date)
    .map((clean) => ({
      cabin: clean.cabin,
      cleaner: clean.cleaner,
      note: clean.note,
      sameDayReset: clean.sameDayReset,
    }))
    .sort((a, b) => cabinSort(a.cabin, b.cabin) || a.cleaner.localeCompare(b.cleaner));

  const aways = schedule.aways
    .filter((away) => away.start <= date && away.end >= date)
    .map((away) => away.person)
    .sort();

  return { date, bookings, cleans, aways };
}
