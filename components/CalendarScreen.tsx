import { MonthCalendar } from "@/components/MonthCalendar";
import { addDays, monthStart, nextMonthStart, pad2, shiftMonth, todayInNewYork } from "@/lib/dates";
import { formatMonthYear } from "@/lib/format";
import { loadSchedule } from "@/lib/calendar-source";
import { buildMonth } from "@/lib/month";
import { roleOf } from "@/lib/people";
import { requireSession } from "@/lib/session";

export async function CalendarScreen({
  searchParams,
}: {
  searchParams: Promise<{ month?: string; day?: string }>;
}) {
  const person = await requireSession();
  const today = todayInNewYork();
  const params = await searchParams;
  const current = parseMonth(params.month, today);
  const first = monthStart(current.year, current.month);
  const end = nextMonthStart(current.year, current.month);
  const loaded = await loadSchedule(addDays(first, -45), addDays(end, 14));

  if (!loaded.ok) {
    const copy =
      loaded.reason === "missing-url"
        ? "The cleaning calendar isn’t configured yet. Add CLEANING_CAL_ICS_URL on the server."
        : loaded.reason === "fetch-failed"
          ? "The calendar feed didn’t load. Try again in a few minutes."
          : "The calendar feed couldn’t be read.";
    return (
      <div className="px-5 py-8">
        <h1 className="font-serif text-3xl text-forest">Calendar unavailable</h1>
        <p className="mt-3 text-ink-soft">{copy}</p>
      </div>
    );
  }

  const { weeks, lanes } = buildMonth(current.year, current.month, loaded.schedule);
  const last = addDays(end, -1);
  const requested = params.day;
  const initialSelected =
    requested && requested >= first && requested <= last ? requested : today >= first && today <= last ? today : first;
  const prev = shiftMonth(current.year, current.month, -1);
  const next = shiftMonth(current.year, current.month, 1);

  return (
    <MonthCalendar
      monthLabel={formatMonthYear(current.year, current.month)}
      prevHref={monthHref(prev.year, prev.month)}
      nextHref={monthHref(next.year, next.month)}
      weeks={weeks}
      lanes={lanes}
      today={today}
      viewer={person}
      viewerIsCleaner={roleOf(person) === "cleaner"}
      selected={initialSelected}
      monthQuery={`${current.year}-${pad2(current.month)}`}
    />
  );
}

function parseMonth(param: string | undefined, today: string): { year: number; month: number } {
  const match = /^(\d{4})-(\d{2})$/.exec(param ?? "");
  if (match) {
    const year = Number(match[1]);
    const month = Number(match[2]);
    if (month >= 1 && month <= 12 && year >= 2000 && year <= 2100) return { year, month };
  }
  const [year, month] = today.split("-").map(Number);
  return { year, month };
}

function monthHref(year: number, month: number): string {
  return `/calendar?month=${year}-${pad2(month)}`;
}
