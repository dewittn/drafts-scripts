import { type EventLog, type Failures, strict } from "./event-log";

export type CalendarEventSeed = { title: string; notes?: string; location?: string; startDate: string; endDate: string; isAllDay?: boolean };
export type Calendars = Record<string, CalendarEventSeed[]>;

type CalendarDeps = { log: EventLog; failures: Failures; calendars: Calendars; makeDate: (value: unknown) => Date };

const ymd = (date: Date) =>
  [date.getFullYear(), date.getMonth() + 1, date.getDate()].map((part) => `${part}`.padStart(2, "0")).join("-");

export function makeCalendar({ log, failures, calendars, makeDate }: CalendarDeps) {
  const toEvent = (seed: CalendarEventSeed) =>
    strict(
      "event",
      {
        title: seed.title,
        notes: seed.notes ?? "",
        location: seed.location ?? "",
        isAllDay: seed.isAllDay ?? false,
        startDate: makeDate(seed.startDate),
        endDate: makeDate(seed.endDate),
      },
      failures,
    );

  const calendarNamed = (title: string) =>
    strict(
      "calendar",
      {
        title,
        events(start: Date, end: Date) {
          log.add("calendar", `${title}: events from ${ymd(start)} to ${ymd(end)}`);
          return calendars[title].map(toEvent).filter((event) => event.startDate < end && event.endDate > start);
        },
      },
      failures,
    );

  return strict("Calendar", { find: (title: string) => (title in calendars ? calendarNamed(title) : undefined) }, failures);
}
