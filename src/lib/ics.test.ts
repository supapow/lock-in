import { describe, expect, test } from 'bun:test'
import { parseIcs } from './ics.ts'

const now = new Date('2026-11-30T10:00:00.000Z')

function calendar(body: string): string {
  return `BEGIN:VCALENDAR\r\nVERSION:2.0\r\nPRODID:-//Test//EN\r\n${body}\r\nEND:VCALENDAR`
}

describe('parseIcs', () => {
  test('parses a UTC event and finds a join link in the description', () => {
    const events = parseIcs(
      calendar(`BEGIN:VEVENT
UID:standup-1
DTSTART:20261130T140000Z
DTEND:20261130T141500Z
SUMMARY:Daily standup
DESCRIPTION:Join here https://meet.google.com/abc-defg-hij
LOCATION:Remote
END:VEVENT`),
      { now, timeZone: 'UTC' },
    )
    expect(events).toHaveLength(1)
    expect(events[0].summary).toBe('Daily standup')
    expect(events[0].start.toISOString()).toBe('2026-11-30T14:00:00.000Z')
    expect(events[0].end.toISOString()).toBe('2026-11-30T14:15:00.000Z')
    expect(events[0].joinUrl).toBe('https://meet.google.com/abc-defg-hij')
  })

  test('honours TZID and folded lines', () => {
    const events = parseIcs(
      calendar(`BEGIN:VEVENT
UID:tz-1
DTSTART;TZID=Europe/Stockholm:20261201T093000
DTEND;TZID=Europe/Stockholm:20261201T100000
SUMMARY:Planning
DESCRIPTION:A long description that is folded
  across two physical lines with a https://zoom.us/j/123456789 link
END:VEVENT`),
      { now, timeZone: 'UTC' },
    )
    expect(events[0].start.toISOString()).toBe('2026-12-01T08:30:00.000Z')
    expect(events[0].description).toContain('folded across')
    expect(events[0].joinUrl).toBe('https://zoom.us/j/123456789')
  })

  test('parses all-day events and expands weekly recurrences', () => {
    const events = parseIcs(
      calendar(`BEGIN:VEVENT
UID:weekly-1
DTSTART;VALUE=DATE:20261201
DTEND;VALUE=DATE:20261202
SUMMARY:All day offsite
END:VEVENT
BEGIN:VEVENT
UID:weekly-2
DTSTART:20261102T090000Z
DTEND:20261102T093000Z
RRULE:FREQ=WEEKLY;BYDAY=MO,WE;COUNT=10
SUMMARY:Standup
EXDATE:20261104T090000Z
END:VEVENT`),
      { now: new Date('2026-11-30T07:00:00.000Z'), timeZone: 'UTC' },
    )
    const allDay = events.find((event) => event.uid.startsWith('weekly-1'))
    expect(allDay?.allDay).toBe(true)
    expect(allDay?.start.toISOString()).toBe('2026-12-01T00:00:00.000Z')

    const standups = events.filter((event) => event.uid.startsWith('weekly-2'))
    expect(standups.map((event) => event.start.toISOString())).toEqual([
      '2026-11-30T09:00:00.000Z',
      '2026-12-02T09:00:00.000Z',
    ])
  })

  test('keeps UTC recurrences at the same UTC time across DST', () => {
    const events = parseIcs(
      calendar(`BEGIN:VEVENT
UID:dst-1
DTSTART:20270325T090000Z
DTEND:20270325T093000Z
RRULE:FREQ=WEEKLY;COUNT=3
SUMMARY:UTC standup
END:VEVENT`),
      { now: new Date('2027-03-24T08:00:00.000Z'), timeZone: 'Europe/Stockholm' },
    )
    expect(events.map((event) => event.start.toISOString())).toEqual([
      '2027-03-25T09:00:00.000Z',
      '2027-04-01T09:00:00.000Z',
      '2027-04-08T09:00:00.000Z',
    ])
  })

  test('skips cancelled events and respects UNTIL', () => {
    const events = parseIcs(
      calendar(`BEGIN:VEVENT
UID:cancelled-1
DTSTART:20261201T100000Z
SUMMARY:Cancelled meeting
STATUS:CANCELLED
END:VEVENT
BEGIN:VEVENT
UID:daily-1
DTSTART:20261127T080000Z
DTEND:20261127T081500Z
RRULE:FREQ=DAILY;UNTIL=20261201T080000Z
SUMMARY:Morning check
END:VEVENT`),
      { now: new Date('2026-11-30T07:00:00.000Z'), timeZone: 'UTC' },
    )
    expect(events.some((event) => event.uid.startsWith('cancelled-1'))).toBe(false)
    expect(events.map((event) => event.start.toISOString())).toEqual([
      '2026-11-30T08:00:00.000Z',
      '2026-12-01T08:00:00.000Z',
    ])
  })
})
