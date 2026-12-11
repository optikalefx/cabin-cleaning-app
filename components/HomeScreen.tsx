import { addDays, todayInNewYork } from "@/lib/dates";
import { awayLabel, formatRange, formatShort, formatWeekdayDate, relativeDay } from "@/lib/format";
import { recentLogins, type LoginRecord } from "@/lib/logins";
import { roleOf } from "@/lib/people";
import { loadSchedule, type LoadFailure } from "@/lib/calendar-source";
import { cleansFor, notesForClean, unassignedCheckouts, upcomingAways } from "@/lib/schedule";
import { requireSession } from "@/lib/session";
import { cabinColor } from "@/lib/cabins";
import { CleanFlags, NoteBlock } from "@/components/ScheduleMarks";
import type { Away, Booking, Clean } from "@/lib/types";

export async function HomeScreen() {
  const person = await requireSession();
  const today = todayInNewYork();
  const loaded = await loadSchedule(addDays(today, -60), addDays(today, 400));
  if (!loaded.ok) return <ScheduleProblem reason={loaded.reason} />;

  if (roleOf(person) === "owner") {
    const cleans = cleansFor(loaded.schedule, today).slice(0, 12);
    const gaps = unassignedCheckouts(loaded.schedule, today);
    const logins = await recentLogins();
    return (
      <OwnerHome
        person={person}
        today={today}
        cleans={cleans}
        gaps={gaps}
        bookings={loaded.schedule.bookings}
        logins={logins}
      />
    );
  }

  const mine = cleansFor(loaded.schedule, today, person);
  const heroDate = mine[0]?.date;
  const hero = heroDate ? mine.filter((clean) => clean.date === heroDate) : [];
  const upcoming = mine.filter((clean) => clean.date !== heroDate).slice(0, 3);
  const aways = upcomingAways(loaded.schedule, today, person);
  const awayNow = aways.find((away) => away.start <= today && away.end >= today) ?? null;
  const awayNext = aways.filter((away) => away !== awayNow).slice(0, 3);

  return (
    <CleanerHome
      person={person}
      today={today}
      hero={hero}
      upcoming={upcoming}
      bookings={loaded.schedule.bookings}
      awayNow={awayNow}
      awayNext={awayNext}
    />
  );
}

function ScheduleProblem({ reason }: { reason: LoadFailure | "parse-failed" }) {
  const copy =
    reason === "missing-url"
      ? "The cleaning calendar isn’t configured yet. Add CLEANING_CAL_ICS_URL on the server."
      : reason === "fetch-failed"
        ? "The calendar feed didn’t load. Try again in a few minutes."
        : "The calendar feed couldn’t be read.";
  return (
    <div className="px-5 py-8">
      <h1 className="font-serif text-3xl text-forest">Schedule unavailable</h1>
      <p className="mt-3 text-ink-soft">{copy}</p>
    </div>
  );
}

function CleanerHome({
  person,
  today,
  hero,
  upcoming,
  bookings,
  awayNow,
  awayNext,
}: {
  person: string;
  today: string;
  hero: Clean[];
  upcoming: Clean[];
  bookings: Booking[];
  awayNow: Away | null;
  awayNext: Away[];
}) {
  return (
    <div className="px-5 pb-4 pt-4">
      <h1 className="font-serif text-4xl text-forest">Hi {person}</h1>
      {awayNow ? (
        <p className="mt-4 rounded-2xl bg-paper-deep px-4 py-3 text-sm">
          {awayLabel(awayNow.person)} {awayNow.end === today ? "today" : `through ${formatShort(awayNow.end)}`}.
        </p>
      ) : null}

      {hero.length > 0 ? (
        <section className="mt-5 rounded-[28px] bg-forest px-5 py-6 text-[#f6f3ea]">
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#f6f3ea]/70">
            {hero.length > 1 ? "Next cleans" : "Next clean"}
          </p>
          <h2 className="mt-2 font-serif text-[2rem] leading-tight">{formatWeekdayDate(hero[0].date)}</h2>
          <ul className="mt-3 space-y-3">
            {hero.map((clean) => (
              <li key={`${clean.uid}-${clean.cabin}`}>
                <p className="text-lg">{clean.cabin}</p>
                <CleanFlags
                  cabin={clean.cabin}
                  tone="on-dark"
                  sameDayReset={clean.sameDayReset}
                  notes={notesForClean(clean, bookings)}
                />
              </li>
            ))}
          </ul>
          <p className="mt-4 text-sm font-semibold uppercase tracking-[0.12em] text-[#f6f3ea]/80">
            {relativeDay(today, hero[0].date)}
          </p>
        </section>
      ) : (
        <section className="mt-5 rounded-[28px] bg-card px-5 py-6">
          <h2 className="font-serif text-2xl text-forest">No upcoming cleans</h2>
          <p className="mt-2 text-ink-soft">Nothing with your name is on the calendar yet.</p>
        </section>
      )}

      {upcoming.length > 0 ? (
        <section className="mt-6">
          <h2 className="text-[11px] font-semibold uppercase tracking-[0.16em] text-ink-soft">Coming up</h2>
          <ul className="mt-3 divide-y divide-line overflow-hidden rounded-3xl bg-card">
            {upcoming.map((clean) => (
              <li
                key={`${clean.uid}-${clean.date}-${clean.cabin}`}
                className={`px-4 py-3 ${clean.sameDayReset ? "bg-reset-soft" : ""}`}
              >
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <p className="font-semibold">{clean.cabin}</p>
                    <p className="text-sm text-ink-soft">{formatShort(clean.date)}</p>
                  </div>
                  <p className="shrink-0 text-sm font-semibold text-forest">{relativeDay(today, clean.date)}</p>
                </div>
                <CleanFlags
                  cabin={clean.cabin}
                  sameDayReset={clean.sameDayReset}
                  notes={notesForClean(clean, bookings)}
                />
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {awayNext.length > 0 || !awayNow ? (
        <section className="mt-6">
          <h2 className="text-[11px] font-semibold uppercase tracking-[0.16em] text-ink-soft">Days away</h2>
          {awayNext.length === 0 ? (
            <p className="mt-3 text-sm text-ink-soft">No upcoming days away.</p>
          ) : (
            <ul className="mt-3 space-y-2">
              {awayNext.map((away) => (
                <li key={`${away.uid}-${away.start}`} className="rounded-2xl bg-card px-4 py-3 text-sm">
                  <p className="font-semibold">{awayLabel(away.person)}</p>
                  <p className="text-ink-soft">{formatRange(away.start, away.end)}</p>
                </li>
              ))}
            </ul>
          )}
        </section>
      ) : null}
    </div>
  );
}

function OwnerHome({
  person,
  today,
  cleans,
  gaps,
  bookings,
  logins,
}: {
  person: string;
  today: string;
  cleans: Clean[];
  gaps: Booking[];
  bookings: Booking[];
  logins: LoginRecord[];
}) {
  const groups = groupCleans(cleans);
  return (
    <div className="px-5 pb-4 pt-4">
      <h1 className="font-serif text-4xl text-forest">Hi {person}</h1>

      {gaps.length > 0 ? (
        <section className="mt-5 rounded-3xl bg-alert-soft px-4 py-4 text-alert">
          <h2 className="text-sm font-semibold uppercase tracking-[0.14em]">Needs a cleaner</h2>
          <ul className="mt-2 space-y-2">
            {gaps.map((gap) => (
              <li key={`${gap.uid}-${gap.checkOut}`}>
                <span className="font-semibold">{gap.cabin}</span> checks out {formatShort(gap.checkOut)} and no
                clean is assigned.
                {gap.note ? <NoteBlock note={gap.note} /> : null}
              </li>
            ))}
          </ul>
        </section>
      ) : (
        <p className="mt-4 rounded-2xl bg-moss px-4 py-3 text-sm text-forest">
          Every upcoming checkout has a cleaner assigned.
        </p>
      )}

      <section className="mt-6">
        <h2 className="text-[11px] font-semibold uppercase tracking-[0.16em] text-ink-soft">Upcoming cleans</h2>
        {groups.length === 0 ? (
          <p className="mt-3 text-sm text-ink-soft">No cleans on the calendar.</p>
        ) : (
          <ul className="mt-3 space-y-4">
            {groups.map((group) => (
              <li key={group.date}>
                <div className="flex items-baseline justify-between gap-3">
                  <h3 className="font-serif text-xl">{formatShort(group.date)}</h3>
                  <p className="text-sm text-ink-soft">{relativeDay(today, group.date)}</p>
                </div>
                <ul className="mt-2 space-y-2">
                  {group.items.map((clean) => (
                    <li
                      key={`${clean.uid}-${clean.cabin}`}
                      className={`rounded-2xl px-4 py-3 ${clean.sameDayReset ? "bg-reset-soft" : "bg-card"}`}
                    >
                      <div className="flex items-center gap-3">
                        <span
                          className="h-2.5 w-2.5 shrink-0 rounded-full"
                          style={{ background: cabinColor(clean.cabin) }}
                          aria-hidden
                        />
                        <span className="font-semibold">{clean.cabin}</span>
                        <span className="text-ink-soft">{clean.cleaner}</span>
                      </div>
                      <CleanFlags
                        cabin={clean.cabin}
                        sameDayReset={clean.sameDayReset}
                        notes={notesForClean(clean, bookings)}
                      />
                    </li>
                  ))}
                </ul>
              </li>
            ))}
          </ul>
        )}
      </section>

      {logins.length > 0 ? (
        <section className="mt-8">
          <h2 className="text-[11px] font-semibold uppercase tracking-[0.16em] text-ink-soft">Recent sign-ins</h2>
          <ul className="mt-3 space-y-2">
            {logins.map((login) => (
              <li key={`${login.at}-${login.who}`} className="rounded-2xl bg-card px-4 py-3 text-sm">
                <p className="font-semibold">{login.who}</p>
                <p className="text-ink-soft">{formatLoginTime(login.at)}</p>
                {login.ua ? (
                  <p className="truncate text-ink-soft" title={login.ua}>
                    {shortAgent(login.ua)}
                  </p>
                ) : null}
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}

function groupCleans(cleans: Clean[]): { date: string; items: Clean[] }[] {
  const groups: { date: string; items: Clean[] }[] = [];
  for (const clean of cleans) {
    const last = groups[groups.length - 1];
    if (last?.date === clean.date) last.items.push(clean);
    else groups.push({ date: clean.date, items: [clean] });
  }
  return groups;
}

function formatLoginTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat("en-US", {
    timeZone: "America/New_York",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(date);
}

function shortAgent(ua: string): string {
  if (/iPhone|iPad/.test(ua)) return "iPhone";
  if (/Android/.test(ua)) return "Android";
  if (/Mac OS/.test(ua)) return "Mac";
  if (/Windows/.test(ua)) return "Windows";
  return "Browser";
}
