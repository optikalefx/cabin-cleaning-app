import { RRule, RRuleSet } from "rrule";
import { addDays, diffDays, isDateStr, zonedWallTimeToNyDate } from "./dates";

export type RawEvent = {
  uid: string;
  summary: string;
  description: string;
  start: string;
  endExclusive: string;
  rrule: string | null;
  exdates: string[];
  recurrenceId: string | null;
  status: string;
  sequence: number;
};

export type Occurrence = {
  uid: string;
  summary: string;
  description: string;
  start: string;
  endExclusive: string;
};

type ParsedDate = {
  date: string;
  allDay: boolean;
  midnight: boolean;
};

/**
 * Noon UTC so rrule's UTC getters stay on the civil date in every server timezone.
 * Read results with toISOString().slice(0, 10), never local getDate().
 */
function utcNoon(ymd: string): Date {
  const [y, m, d] = ymd.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d, 12, 0, 0));
}

function ymdFromUtc(date: Date): string {
  return date.toISOString().slice(0, 10);
}

/**
 * RFC 5545 TEXT unescape. Summaries collapse newlines into spaces.
 * Descriptions keep `\n` / `\N` as line breaks so `Note:` lines can be found.
 * `\\`, `\,`, and `\;` become `\`, `,`, and `;`.
 */
function unescapeIcs(value: string, newlines: "space" | "break" = "space"): string {
  return value.replace(/\\(.)/g, (_, ch: string) => {
    if (ch === "n" || ch === "N") return newlines === "break" ? "\n" : " ";
    return ch;
  });
}

function unfold(ics: string): string[] {
  const normalized = ics.replace(/\r\n/g, "\n").replace(/\r/g, "\n").replace(/\n[ \t]/g, "");
  return normalized.split("\n");
}

function parseProp(line: string): { name: string; params: Record<string, string>; value: string } | null {
  const idx = line.indexOf(":");
  if (idx <= 0) return null;
  const left = line.slice(0, idx);
  const value = line.slice(idx + 1);
  const [nameRaw, ...paramParts] = left.split(";");
  const params: Record<string, string> = {};
  for (const part of paramParts) {
    const eq = part.indexOf("=");
    if (eq === -1) continue;
    params[part.slice(0, eq).toUpperCase()] = part.slice(eq + 1);
  }
  return { name: nameRaw.toUpperCase(), params, value };
}

function parseDateValue(value: string, params: Record<string, string>): ParsedDate | null {
  const trimmed = value.trim();
  const dateOnly = /^(\d{4})(\d{2})(\d{2})$/.exec(trimmed);
  if (dateOnly || params.VALUE?.toUpperCase() === "DATE") {
    const match = /^(\d{4})(\d{2})(\d{2})/.exec(trimmed);
    if (!match) return null;
    const date = `${match[1]}-${match[2]}-${match[3]}`;
    if (!isDateStr(date)) return null;
    return { date, allDay: true, midnight: true };
  }

  const timed = /^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})(Z)?$/.exec(trimmed);
  if (!timed) return null;
  const year = Number(timed[1]);
  const month = Number(timed[2]);
  const day = Number(timed[3]);
  const hour = Number(timed[4]);
  const minute = Number(timed[5]);
  const second = Number(timed[6]);
  const utc = Boolean(timed[7]);
  const midnight = hour === 0 && minute === 0 && second === 0;

  if (utc) {
    const instant = new Date(Date.UTC(year, month - 1, day, hour, minute, second));
    return { date: ymdFromUtc(shiftToNy(instant)), allDay: false, midnight: isMidnightInNy(instant) };
  }

  const zone = params.TZID;
  if (zone) {
    const date = zonedWallTimeToNyDate(zone, year, month, day, hour, minute, second);
    return { date, allDay: false, midnight };
  }

  const date = `${timed[1]}-${timed[2]}-${timed[3]}`;
  if (!isDateStr(date)) return null;
  return { date, allDay: false, midnight };
}

function shiftToNy(instant: Date): Date {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/New_York",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(instant);
  const [y, m, d] = parts.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d, 12, 0, 0));
}

function isMidnightInNy(instant: Date): boolean {
  const time = new Intl.DateTimeFormat("en-GB", {
    timeZone: "America/New_York",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  }).format(instant);
  return time === "00:00:00";
}

function endExclusive(start: string, end: ParsedDate | null): string {
  if (!end) return addDays(start, 1);
  if (end.allDay || end.midnight) return end.date;
  return addDays(end.date, 1);
}

type Draft = {
  uid: string;
  summary: string;
  description: string;
  start: ParsedDate | null;
  end: ParsedDate | null;
  rrule: string | null;
  exdates: string[];
  recurrenceId: string | null;
  status: string;
  sequence: number;
};

function emptyDraft(): Draft {
  return {
    uid: "",
    summary: "",
    description: "",
    start: null,
    end: null,
    rrule: null,
    exdates: [],
    recurrenceId: null,
    status: "CONFIRMED",
    sequence: 0,
  };
}

export function parseIcs(ics: string): RawEvent[] {
  const events: RawEvent[] = [];
  let eventDepth = 0;
  let draft: Draft | null = null;
  let index = 0;

  for (const line of unfold(ics)) {
    if (!line) continue;
    if (line === "BEGIN:VEVENT") {
      if (eventDepth === 0) draft = emptyDraft();
      eventDepth += 1;
      continue;
    }
    if (line === "END:VEVENT") {
      eventDepth = Math.max(0, eventDepth - 1);
      if (eventDepth === 0 && draft) {
        const raw = finalize(draft, index);
        if (raw) events.push(raw);
        draft = null;
        index += 1;
      }
      continue;
    }
    if (eventDepth > 0 && line.startsWith("BEGIN:")) {
      eventDepth += 1;
      continue;
    }
    if (eventDepth > 0 && line.startsWith("END:")) {
      eventDepth -= 1;
      continue;
    }
    if (!draft || eventDepth !== 1) continue;
    const prop = parseProp(line);
    if (!prop) continue;
    applyProp(draft, prop);
  }

  return events;
}

function applyProp(draft: Draft, prop: { name: string; params: Record<string, string>; value: string }) {
  switch (prop.name) {
    case "UID":
      draft.uid = prop.value.trim();
      break;
    case "SUMMARY":
      draft.summary = unescapeIcs(prop.value).replace(/\s+/g, " ").trim();
      break;
    case "DESCRIPTION":
      draft.description = unescapeIcs(prop.value, "break");
      break;
    case "DTSTART":
      draft.start = parseDateValue(prop.value, prop.params);
      break;
    case "DTEND":
      draft.end = parseDateValue(prop.value, prop.params);
      break;
    case "RRULE":
      draft.rrule = prop.value.trim();
      break;
    case "EXDATE":
      for (const piece of prop.value.split(",")) {
        const parsed = parseDateValue(piece.trim(), prop.params);
        if (parsed) draft.exdates.push(parsed.date);
      }
      break;
    case "RECURRENCE-ID": {
      const parsed = parseDateValue(prop.value, prop.params);
      draft.recurrenceId = parsed?.date ?? null;
      break;
    }
    case "STATUS":
      draft.status = prop.value.trim().toUpperCase();
      break;
    case "SEQUENCE": {
      const n = Number(prop.value);
      if (Number.isFinite(n)) draft.sequence = n;
      break;
    }
    default:
      break;
  }
}

function finalize(draft: Draft, index: number): RawEvent | null {
  if (!draft.start || !draft.summary) return null;
  const end = endExclusive(draft.start.date, draft.end);
  return {
    uid: draft.uid || `event-${index}`,
    summary: draft.summary,
    description: draft.description,
    start: draft.start.date,
    endExclusive: end > draft.start.date ? end : addDays(draft.start.date, 1),
    rrule: draft.rrule,
    exdates: draft.exdates,
    recurrenceId: draft.recurrenceId,
    status: draft.status,
    sequence: draft.sequence,
  };
}

function inclusiveUntil(rrule: string): string | null {
  const match = /UNTIL=(\d{8})/i.exec(rrule);
  if (!match) return null;
  const date = `${match[1].slice(0, 4)}-${match[1].slice(4, 6)}-${match[1].slice(6, 8)}`;
  return isDateStr(date) ? date : null;
}

function expandRule(
  rrule: string,
  dtstart: string,
  windowStart: string,
  windowEnd: string,
  exdates: string[],
): string[] {
  if (windowStart >= windowEnd) return [];
  const until = inclusiveUntil(rrule);
  const body = rrule
    .replace(/^RRULE:/i, "")
    .replace(/;?UNTIL=[^;]*/i, "")
    .replace(/;;+/g, ";")
    .replace(/^;|;$/g, "");
  if (!body) return [dtstart].filter((date) => date >= windowStart && date < windowEnd);

  const options = RRule.parseString(body);
  options.dtstart = utcNoon(dtstart);
  const rule = new RRule(options);
  const set = new RRuleSet();
  set.rrule(rule);
  for (const ex of exdates) set.exdate(utcNoon(ex));

  const dates = set.between(utcNoon(addDays(windowStart, -1)), utcNoon(windowEnd), false);
  return dates
    .map(ymdFromUtc)
    .filter((date) => date >= windowStart && date < windowEnd && (!until || date <= until));
}

/**
 * Expand masters, drop EXDATE instances, and replace RECURRENCE-ID overrides.
 * `rangeEnd` is exclusive. All-day DTEND is already exclusive on each raw event.
 */
export function occurrencesInRange(events: RawEvent[], rangeStart: string, rangeEnd: string): Occurrence[] {
  const masters = new Map<string, RawEvent>();
  const overrides = new Map<string, RawEvent>();
  const standalone: RawEvent[] = [];

  for (const event of events) {
    if (event.recurrenceId) {
      const key = `${event.uid}|${event.recurrenceId}`;
      const prev = overrides.get(key);
      if (!prev || event.sequence >= prev.sequence) overrides.set(key, event);
      continue;
    }
    if (event.rrule) {
      const prev = masters.get(event.uid);
      if (!prev || event.sequence >= prev.sequence) masters.set(event.uid, event);
      continue;
    }
    standalone.push(event);
  }

  const result: Occurrence[] = [];
  const emitted = new Set<string>();

  const emit = (event: RawEvent, start: string, end: string, key: string) => {
    if (event.status === "CANCELLED") return;
    if (!event.summary) return;
    if (end <= rangeStart || start >= rangeEnd) return;
    emitted.add(key);
    result.push({
      uid: event.uid,
      summary: event.summary,
      description: event.description,
      start,
      endExclusive: end,
    });
  };

  for (const event of standalone) {
    emit(event, event.start, event.endExclusive, `solo|${event.uid}|${event.start}|${event.sequence}`);
  }

  for (const master of masters.values()) {
    if (master.status === "CANCELLED") continue;
    const duration = Math.max(1, diffDays(master.start, master.endExclusive));
    const winStart = addDays(rangeStart, -(duration + 1));
    let starts: string[] = [];
    try {
      starts = expandRule(master.rrule ?? "", master.start, winStart, rangeEnd, master.exdates);
    } catch {
      console.error("RRULE expand failed");
      starts = [master.start];
    }
    for (const start of starts) {
      const override = overrides.get(`${master.uid}|${start}`);
      if (override) {
        emit(override, override.start, override.endExclusive, `ov|${master.uid}|${start}`);
      } else {
        emit(master, start, addDays(start, duration), `occ|${master.uid}|${start}`);
      }
    }
  }

  for (const override of overrides.values()) {
    const key = `ov|${override.uid}|${override.recurrenceId}`;
    if (emitted.has(key)) continue;
    emit(override, override.start, override.endExclusive, key);
  }

  return result;
}
