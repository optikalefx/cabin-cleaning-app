# Cabin schedule

A mobile-first schedule for the cabin cleaners (Lynn, Penny) and owners (Stephen, Sean). It reads a private Google Calendar iCal feed on the server, then shows each person’s upcoming cleans and a month calendar.

## Local development

```bash
npm install
npm run dev
```

Open http://localhost:3000. If `CLEANING_CAL_ICS_URL` is unset and `NODE_ENV` is not `production`, the app reads `fixtures/sample-calendar.ics`. That file is a sanitized snapshot. It includes a `Note:` line and a same-day reset so those states can be tested without the live feed.

```bash
npm test
npm run lint
```

Passwords are the first names, case-insensitive: `penny`, `lynn`, `stephen`, `sean`.

## Production

Deploy on Vercel with no extra framework config. The app uses the Next.js App Router and the Node.js runtime.

Set these environment variables in the Vercel project (Production and Preview):

| Variable | Required | Purpose |
| --- | --- | --- |
| `CLEANING_CAL_ICS_URL` | Yes, in production | Private Google Calendar iCal URL. Fetched and parsed only on the server, cached for about 5 minutes. Never sent to the browser and never committed. |
| `SESSION_SECRET` | Yes, in production | Long random string that signs the httpOnly session cookie (about 90 days). Sign-in fails closed when it is missing in production. |
| `CLEANING_PASSWORDS` | No | Replaces the default name passwords. Format: `password:Person,password:Person`. |
| `UPSTASH_REDIS_REST_URL` | No | Upstash Redis REST URL from the Vercel Marketplace integration. |
| `UPSTASH_REDIS_REST_TOKEN` | No | Upstash Redis REST token. Both Redis variables are required for the store to be used. |

Generate a session secret:

```bash
node -e "console.log(require('node:crypto').randomBytes(32).toString('base64url'))"
```

## How logins are recorded

Each successful sign-in writes one structured line to the server log (visible in Vercel Logs):

```text
LOGIN who=Penny at=2026-11-30T17:25:00.000Z ua="..."
```

`who` is the person, `at` is an ISO timestamp, and `ua` is the user agent. That line is always written.

When `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN` are both set, the same record is also pushed onto the Redis list `cleaning:logins` (the latest 200 are kept). Owners then see recent sign-ins on the home screen. If Redis is missing or the write fails, sign-in still succeeds and the log line is the record.

## What the screens show

- Cleaners see their next clean (weekday and date, cabin, how many days away), the next few after that, and their upcoming days away.
- Owners see the next cleans for everyone and a flag when an upcoming booking checkout has no clean assigned.
- The calendar is a month view in `America/New_York`. Booking bars are colored per cabin, the cleaner’s name sits on the checkout day, and away days are labeled. Previous and next step by month. Tapping a day shows that day’s bookings, cleans, and away days. A cleaner’s own cleans are highlighted.

All-day events use an exclusive `DTEND`, so a stay whose feed ends on the day after checkout still includes checkout day. Recurring events honor `RRULE`, `EXDATE`, and `RECURRENCE-ID` overrides. Titles that are not a booking (`Creekside Booked`), a clean (`Creekside — Lynn` or `Creekside Cleaning — Lynn`), or an away day (`Lynn Away`) are ignored. Dashes can be an em dash, en dash, hyphen, or minus.

Description lines that start with `Note:` are shown with that booking or clean, with a note icon, in the upcoming list and on the calendar. Other description lines, including the iCal UID, stay hidden. A clean is a same-day reset when that cabin has a booking that checks in on the clean date. Those cleans use a violet marker and a label like “Creekside same-day reset”. The calendar legend says “Same-day reset”.

Nothing on the home or calendar screens is rendered without a valid signed session cookie.
