import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { diffDays, todayInNewYork, weekdayIndex } from "../lib/dates";
import { SAME_DAY_RESET_LEGEND, sameDayResetLabel } from "../lib/format";
import { buildMonth } from "../lib/month";
import { buildSchedule, classifySummary, noteFromDescription, notesForClean, unassignedCheckouts } from "../lib/schedule";
import { occurrencesInRange, parseIcs } from "../lib/ics";

const fixture = readFileSync(path.join(process.cwd(), "fixtures", "sample-calendar.ics"), "utf8");

describe("fixture", () => {
  const schedule = buildSchedule(fixture, "2026-09-01", "2027-08-01");

  it("keeps Creekside — Penny on 2027-02-13", () => {
    const clean = schedule.cleans.find(
      (item) => item.date === "2027-02-13" && item.cabin === "Creekside",
    );
    expect(clean?.cleaner).toBe("Penny");
  });

  it("reads both clean title formats", () => {
    expect(schedule.cleans).toContainEqual(
      expect.objectContaining({ date: "2026-10-03", cabin: "Creekside", cleaner: "Lynn" }),
    );
    expect(schedule.cleans).toContainEqual(
      expect.objectContaining({ date: "2026-09-20", cabin: "Trout Run", cleaner: "Penny" }),
    );
    expect(schedule.cleans).toContainEqual(
      expect.objectContaining({ date: "2026-11-15", cabin: "Creekside", cleaner: "Lynn" }),
    );
    expect(schedule.cleans).toContainEqual(
      expect.objectContaining({ date: "2026-11-08", cabin: "Trout Run", cleaner: "Lynn" }),
    );
  });

  it("treats all-day DTEND as exclusive and includes the checkout day", () => {
    const booking = schedule.bookings.find(
      (item) => item.cabin === "Creekside" && item.checkIn === "2026-11-13",
    );
    expect(booking?.checkOut).toBe("2026-11-15");
    expect(schedule.bookings.some((item) => item.checkIn === "2026-11-16" || item.checkOut === "2026-11-16")).toBe(
      false,
    );
    expect(schedule.cleans).toContainEqual(
      expect.objectContaining({ date: "2026-11-15", cabin: "Creekside", cleaner: "Lynn" }),
    );
  });

  it("expands Lynn Away as every-other-weekend Sat–Sun from 2027-01-02", () => {
    expect(weekdayIndex("2027-01-02")).toBe(6);
    const weekends = schedule.aways.filter(
      (away) => away.person === "Lynn" && away.start >= "2027-01-01" && away.start < "2027-03-01",
    );
    expect(weekends.map((away) => [away.start, away.end])).toEqual([
      ["2027-01-02", "2027-01-03"],
      ["2027-01-16", "2027-01-17"],
      ["2027-01-30", "2027-01-31"],
      ["2027-02-13", "2027-02-14"],
      ["2027-02-27", "2027-02-28"],
    ]);
    expect(weekends.some((away) => away.start === "2027-01-09")).toBe(false);
  });

  it("reads a Note line, hides the iCal UID line, and flags the same-day reset", () => {
    const booking = schedule.bookings.find((item) => item.uid === "sameday-creekside-20261215@fixture");
    expect(booking).toMatchObject({
      cabin: "Creekside",
      checkIn: "2026-12-15",
      checkOut: "2026-12-18",
      note: "Birthday stay. Guest requested birthday decorations; Lynn is bringing a banner and balloons.",
    });
    expect(booking?.note).not.toMatch(/iCal UID/i);

    const clean = schedule.cleans.find((item) => item.date === "2026-12-15" && item.cabin === "Creekside");
    expect(clean).toMatchObject({
      cleaner: "Lynn",
      sameDayReset: true,
      note: "Extra towels are in the mudroom closet.",
    });
    expect(clean?.note).not.toMatch(/iCal UID/i);
    expect(notesForClean(clean!, schedule.bookings)).toEqual([
      "Extra towels are in the mudroom closet.",
      "Birthday stay. Guest requested birthday decorations; Lynn is bringing a banner and balloons.",
    ]);
    expect(
      unassignedCheckouts(schedule, "2026-12-11").some((item) => item.uid === "sameday-creekside-20261215@fixture"),
    ).toBe(false);

    const day = buildMonth(2026, 12, schedule)
      .weeks.flat()
      .find((item) => item?.date === "2026-12-15");
    expect(day?.cleans).toContainEqual(
      expect.objectContaining({
        cabin: "Creekside",
        cleaner: "Lynn",
        sameDayReset: true,
        note: "Extra towels are in the mudroom closet.",
      }),
    );
    expect(day?.bookings).toContainEqual(
      expect.objectContaining({
        cabin: "Creekside",
        checkIn: "2026-12-15",
        note: "Birthday stay. Guest requested birthday decorations; Lynn is bringing a banner and balloons.",
      }),
    );
  });

  it("does not treat a checkout clean as a same-day reset", () => {
    const clean = schedule.cleans.find((item) => item.date === "2026-11-15" && item.cabin === "Creekside");
    expect(clean?.sameDayReset).toBe(false);
    expect(clean?.note).toBeNull();
  });

  it("keeps a one-day Lynn Away and a multi-day Penny Away", () => {
    expect(schedule.aways).toContainEqual(
      expect.objectContaining({ person: "Lynn", start: "2026-12-23", end: "2026-12-23" }),
    );
    expect(schedule.aways).toContainEqual(
      expect.objectContaining({ person: "Penny", start: "2026-11-21", end: "2026-11-27" }),
    );
    expect(schedule.aways).toContainEqual(
      expect.objectContaining({ person: "Lynn", start: "2026-11-29", end: "2026-11-30" }),
    );
  });
});

describe("title parsing", () => {
  it("accepts em dash, en dash, hyphen, and minus", () => {
    expect(classifySummary("Log Cabin — Lynn")).toEqual({
      kind: "clean",
      cabin: "Log Cabin",
      cleaner: "Lynn",
    });
    expect(classifySummary("Trout Run – Penny")).toEqual({
      kind: "clean",
      cabin: "Trout Run",
      cleaner: "Penny",
    });
    expect(classifySummary("Log Cabin - Lynn")).toEqual({
      kind: "clean",
      cabin: "Log Cabin",
      cleaner: "Lynn",
    });
    expect(classifySummary("Creekside − Lynn")).toEqual({
      kind: "clean",
      cabin: "Creekside",
      cleaner: "Lynn",
    });
    expect(classifySummary("trout run cleaning - penny")).toEqual({
      kind: "clean",
      cabin: "Trout Run",
      cleaner: "Penny",
    });
  });

  it("ignores unrelated events", () => {
    expect(classifySummary("Team meeting")).toBeNull();
    expect(classifySummary("Call the plumber")).toBeNull();
    expect(classifySummary("")).toBeNull();
    expect(classifySummary("Alex Away")).toEqual({ kind: "away", person: "Alex" });
  });
});

describe("recurrence overrides", () => {
  const ics = `BEGIN:VCALENDAR
BEGIN:VTIMEZONE
TZID:America/New_York
BEGIN:DAYLIGHT
DTSTART:19701101T020000
RRULE:FREQ=YEARLY;BYMONTH=3
END:DAYLIGHT
END:VTIMEZONE
BEGIN:VEVENT
UID:series@test
DTSTART;VALUE=DATE:20270102
DTEND;VALUE=DATE:20270104
RRULE:FREQ=WEEKLY;INTERVAL=2;BYDAY=SA;UNTIL=20270213
EXDATE;VALUE=DATE:20270116
SUMMARY:Lynn Away
END:VEVENT
BEGIN:VEVENT
UID:series@test
RECURRENCE-ID;VALUE=DATE:20270130
DTSTART;VALUE=DATE:20270130
DTEND;VALUE=DATE:20270131
SUMMARY:Lynn Away
END:VEVENT
BEGIN:VEVENT
UID:moved@test
DTSTART;VALUE=DATE:20270306
DTEND;VALUE=DATE:20270308
RRULE:FREQ=WEEKLY;INTERVAL=1;BYDAY=SA;COUNT=3
SUMMARY:Penny Away
END:VEVENT
BEGIN:VEVENT
UID:moved@test
RECURRENCE-ID;VALUE=DATE:20270313
DTSTART;VALUE=DATE:20270318
DTEND;VALUE=DATE:20270319
STATUS:CONFIRMED
SUMMARY:Penny Away
END:VEVENT
BEGIN:VEVENT
UID:cancel@test
DTSTART;VALUE=DATE:20270403
DTEND;VALUE=DATE:20270405
RRULE:FREQ=WEEKLY;INTERVAL=1;BYDAY=SA;COUNT=2
SUMMARY:Lynn Away
END:VEVENT
BEGIN:VEVENT
UID:cancel@test
RECURRENCE-ID;VALUE=DATE:20270410
DTSTART;VALUE=DATE:20270410
DTEND;VALUE=DATE:20270412
STATUS:CANCELLED
SUMMARY:Lynn Away
END:VEVENT
END:VCALENDAR`;

  it("applies EXDATE, inclusive UNTIL, and a shorter RECURRENCE-ID", () => {
    const schedule = buildSchedule(ics, "2027-01-01", "2027-03-01");
    const lynn = schedule.aways.filter((away) => away.person === "Lynn");
    expect(lynn.map((away) => [away.start, away.end])).toEqual([
      ["2027-01-02", "2027-01-03"],
      ["2027-01-30", "2027-01-30"],
      ["2027-02-13", "2027-02-14"],
    ]);
  });

  it("does not import DTSTART values buried in VTIMEZONE", () => {
    const raw = parseIcs(ics);
    expect(raw.some((event) => event.start.startsWith("1970"))).toBe(false);
  });

  it("moves an instance when RECURRENCE-ID changes the date", () => {
    const schedule = buildSchedule(ics, "2027-03-01", "2027-04-01");
    const penny = schedule.aways.filter((away) => away.person === "Penny");
    expect(penny.map((away) => [away.start, away.end])).toEqual([
      ["2027-03-06", "2027-03-07"],
      ["2027-03-18", "2027-03-18"],
      ["2027-03-20", "2027-03-21"],
    ]);
    expect(penny.some((away) => away.start === "2027-03-13")).toBe(false);
  });

  it("drops an instance cancelled by RECURRENCE-ID", () => {
    const schedule = buildSchedule(ics, "2027-04-01", "2027-05-01");
    const lynn = schedule.aways.filter((away) => away.person === "Lynn");
    expect(lynn.map((away) => [away.start, away.end])).toEqual([["2027-04-03", "2027-04-04"]]);
  });
});

describe("all-day dates do not shift", () => {
  it("keeps VALUE=DATE on that civil day", () => {
    const events = parseIcs(`BEGIN:VCALENDAR
BEGIN:VEVENT
UID:day@test
DTSTART;VALUE=DATE:20270213
DTEND;VALUE=DATE:20270214
SUMMARY:Creekside — Penny
END:VEVENT
END:VCALENDAR`);
    expect(events[0]?.start).toBe("2027-02-13");
    expect(events[0]?.endExclusive).toBe("2027-02-14");
  });

  it("places UTC date-times on the America/New_York date", () => {
    const events = parseIcs(`BEGIN:VCALENDAR
BEGIN:VEVENT
UID:timed@test
DTSTART:20270213T150000Z
DTEND:20270213T180000Z
SUMMARY:Creekside — Lynn
END:VEVENT
BEGIN:VEVENT
UID:late@test
DTSTART:20270213T030000Z
DTEND:20270213T040000Z
SUMMARY:Trout Run — Penny
END:VEVENT
END:VCALENDAR`);
    expect(events.find((event) => event.uid === "timed@test")?.start).toBe("2027-02-13");
    expect(events.find((event) => event.uid === "late@test")?.start).toBe("2027-02-12");
  });

  it("unfolds folded summary lines", () => {
    const events = parseIcs("BEGIN:VCALENDAR\r\nBEGIN:VEVENT\r\nUID:fold@test\r\nDTSTART;VALUE=DATE:20270213\r\nDTEND;VALUE=DATE:20270214\r\nSUMMARY:Creekside\r\n  — Penny\r\nEND:VEVENT\r\nEND:VCALENDAR");
    expect(events[0]?.summary).toBe("Creekside — Penny");
  });
});

describe("checkout coverage", () => {
  it("flags a checkout with no clean and ignores the past", () => {
    const ics = `BEGIN:VCALENDAR
BEGIN:VEVENT
UID:b@test
DTSTART;VALUE=DATE:20270301
DTEND;VALUE=DATE:20270305
SUMMARY:Creekside Booked
END:VEVENT
BEGIN:VEVENT
UID:c@test
DTSTART;VALUE=DATE:20270310
DTEND;VALUE=DATE:20270312
SUMMARY:Trout Run Booked
END:VEVENT
BEGIN:VEVENT
UID:clean@test
DTSTART;VALUE=DATE:20270311
DTEND;VALUE=DATE:20270312
SUMMARY:Trout Run — Lynn
END:VEVENT
BEGIN:VEVENT
UID:old@test
DTSTART;VALUE=DATE:20270101
DTEND;VALUE=DATE:20270103
SUMMARY:Log Cabin Booked
END:VEVENT
END:VCALENDAR`;
    const schedule = buildSchedule(ics, "2027-01-01", "2027-04-01");
    const gaps = unassignedCheckouts(schedule, "2027-02-01");
    expect(gaps.map((gap) => [gap.cabin, gap.checkOut])).toEqual([["Creekside", "2027-03-04"]]);
  });
});

describe("dates", () => {
  it("counts civil days across a month boundary", () => {
    expect(diffDays("2027-01-31", "2027-02-02")).toBe(2);
  });

  it("uses America/New_York for today around midnight", () => {
    expect(todayInNewYork(new Date("2026-12-01T04:30:00Z"))).toBe("2026-11-30");
    expect(todayInNewYork(new Date("2026-12-01T05:00:00Z"))).toBe("2026-12-01");
  });
});

describe("same-day reset label", () => {
  it("names the cabin and never says today", () => {
    expect(sameDayResetLabel("Creekside")).toBe("Creekside same-day reset");
    expect(sameDayResetLabel("Trout Run")).toBe("Trout Run same-day reset");
    expect(sameDayResetLabel("Log Cabin")).toBe("Log Cabin same-day reset");
    expect(SAME_DAY_RESET_LEGEND).toBe("Same-day reset");
    expect(`${sameDayResetLabel("Creekside")} ${SAME_DAY_RESET_LEGEND}`.toLowerCase()).not.toContain("today");
  });
});

describe("notes and same-day resets", () => {
  it("keeps only Note lines and unescapes newlines, commas, semicolons, and backslashes", () => {
    expect(noteFromDescription("iCal UID secret@test\nBring the dog.\nThanks")).toBeNull();
    expect(noteFromDescription("  NOTE: Gate code is 1234  \nnote:\nNote: Second line.")).toBe(
      "Gate code is 1234\nSecond line.",
    );
    expect(noteFromDescription("Something Note: not a note line")).toBeNull();

    const ics = `BEGIN:VCALENDAR
BEGIN:VEVENT
UID:secret-uid@test
DTSTART;VALUE=DATE:20261218
DTEND;VALUE=DATE:20261219
SUMMARY:Trout Run — Penny
DESCRIPTION:iCal UID secret-uid@test\\nNote: Birthday stay. Guest requested birthday decorations\\; Lynn is bringing a banner\\, balloons\\, and a \\\\ backdrop.
END:VEVENT
BEGIN:VEVENT
UID:arrive-later@test
DTSTART;VALUE=DATE:20261219
DTEND;VALUE=DATE:20261222
SUMMARY:Trout Run Booked
DESCRIPTION:iCal UID arrive-later@test\\nGuest arrives tomorrow.\\nNote: Late checkout gift on the table.
END:VEVENT
BEGIN:VEVENT
UID:same-cabin@test
DTSTART;VALUE=DATE:20261220
DTEND;VALUE=DATE:20261221
SUMMARY:CREEKSIDE — penny
END:VEVENT
BEGIN:VEVENT
UID:same-booking@test
DTSTART;VALUE=DATE:20261220
DTEND;VALUE=DATE:20261223
SUMMARY:creekside Booked
DESCRIPTION:Note: Case still matches.
END:VEVENT
END:VCALENDAR`;

    const schedule = buildSchedule(ics, "2026-12-01", "2027-01-01");
    const clean = schedule.cleans.find((item) => item.date === "2026-12-18" && item.cabin === "Trout Run");
    expect(clean?.note).toBe(
      "Birthday stay. Guest requested birthday decorations; Lynn is bringing a banner, balloons, and a \\ backdrop.",
    );
    expect(clean?.note).not.toMatch(/iCal UID|secret-uid|Bring the dog|Guest arrives/i);
    expect(clean?.sameDayReset).toBe(false);
    expect(notesForClean(clean!, schedule.bookings)).toEqual([
      "Birthday stay. Guest requested birthday decorations; Lynn is bringing a banner, balloons, and a \\ backdrop.",
    ]);

    const arriving = schedule.bookings.find((item) => item.uid === "arrive-later@test");
    expect(arriving?.note).toBe("Late checkout gift on the table.");
    expect(arriving?.checkIn).toBe("2026-12-19");

    const cased = schedule.cleans.find((item) => item.date === "2026-12-20");
    expect(cased).toMatchObject({ cabin: "CREEKSIDE", cleaner: "Penny", sameDayReset: true });
    expect(notesForClean(cased!, schedule.bookings)).toEqual(["Case still matches."]);
  });

  it("unfolds a folded description before reading the Note line", () => {
    const ics = [
      "BEGIN:VCALENDAR",
      "BEGIN:VEVENT",
      "UID:fold-note@test",
      "DTSTART;VALUE=DATE:20261215",
      "DTEND;VALUE=DATE:20261216",
      "SUMMARY:Creekside — Lynn",
      "DESCRIPTION:iCal UID fold-note@test\\nNote: Birthday stay. Guest requested ",
      " birthday decorations\\; Lynn is bringing a banner and balloons.",
      "END:VEVENT",
      "END:VCALENDAR",
    ].join("\r\n");

    const schedule = buildSchedule(ics, "2026-12-01", "2027-01-01");
    expect(schedule.cleans[0]?.note).toBe(
      "Birthday stay. Guest requested birthday decorations; Lynn is bringing a banner and balloons.",
    );
    expect(schedule.cleans[0]?.note).not.toContain("iCal UID");
  });

  it("flags a clean when check-in is that day and keeps an override note", () => {
    const ics = `BEGIN:VCALENDAR
BEGIN:VEVENT
UID:recur-clean@test
DTSTART;VALUE=DATE:20270102
DTEND;VALUE=DATE:20270103
RRULE:FREQ=WEEKLY;COUNT=2
SUMMARY:Log Cabin — Lynn
DESCRIPTION:Note: Every week.
END:VEVENT
BEGIN:VEVENT
UID:recur-clean@test
RECURRENCE-ID;VALUE=DATE:20270109
DTSTART;VALUE=DATE:20270109
DTEND;VALUE=DATE:20270110
SUMMARY:Log Cabin — Lynn
DESCRIPTION:iCal UID recur-clean@test\\nNote: Moved week.
END:VEVENT
BEGIN:VEVENT
UID:reset-booking@test
DTSTART;VALUE=DATE:20270102
DTEND;VALUE=DATE:20270105
SUMMARY:Log Cabin Booked
DESCRIPTION:Note: Guests arrive during the clean.
END:VEVENT
END:VCALENDAR`;

    const schedule = buildSchedule(ics, "2027-01-01", "2027-02-01");
    const first = schedule.cleans.find((item) => item.date === "2027-01-02");
    const moved = schedule.cleans.find((item) => item.date === "2027-01-09");
    expect(first).toMatchObject({ sameDayReset: true, note: "Every week." });
    expect(moved).toMatchObject({ sameDayReset: false, note: "Moved week." });
    expect(notesForClean(first!, schedule.bookings)).toEqual([
      "Every week.",
      "Guests arrive during the clean.",
    ]);
    expect(moved?.note).not.toMatch(/iCal UID/);
  });
});

describe("occurrence window", () => {
  it("includes a multi-day event that starts before the window", () => {
    const events = parseIcs(`BEGIN:VCALENDAR
BEGIN:VEVENT
UID:span@test
DTSTART;VALUE=DATE:20261127
DTEND;VALUE=DATE:20261202
SUMMARY:Creekside Booked
END:VEVENT
END:VCALENDAR`);
    const hits = occurrencesInRange(events, "2026-12-01", "2026-12-05");
    expect(hits).toHaveLength(1);
    expect(hits[0]?.start).toBe("2026-11-27");
    expect(hits[0]?.endExclusive).toBe("2026-12-02");
  });
});
