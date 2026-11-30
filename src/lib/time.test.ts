import { describe, expect, test } from 'bun:test'
import { parseWhen, zonedParts, zonedTimeToUtc } from './time.ts'

const now = new Date('2026-11-30T10:00:00.000Z')

describe('parseWhen', () => {
  test('reads a 24h clock in the viewer time zone', () => {
    expect(parseWhen('14:30', { now, timeZone: 'UTC' }).toISOString()).toBe(
      '2026-11-30T14:30:00.000Z',
    )
    expect(parseWhen('at 14', { now, timeZone: 'UTC' }).toISOString()).toBe(
      '2026-11-30T14:00:00.000Z',
    )
  })

  test('rolls a passed time to tomorrow', () => {
    expect(parseWhen('09', { now, timeZone: 'UTC' }).toISOString()).toBe(
      '2026-12-01T09:00:00.000Z',
    )
  })

  test('reads 12h clocks', () => {
    expect(parseWhen('2pm', { now, timeZone: 'UTC' }).toISOString()).toBe(
      '2026-11-30T14:00:00.000Z',
    )
    expect(parseWhen('12am', { now, timeZone: 'UTC' }).toISOString()).toBe(
      '2026-12-01T00:00:00.000Z',
    )
  })

  test('reads relative times', () => {
    expect(parseWhen('in 25 min', { now }).toISOString()).toBe('2026-11-30T10:25:00.000Z')
    expect(parseWhen('om 2 timmar', { now }).toISOString()).toBe('2026-11-30T12:00:00.000Z')
    expect(parseWhen('25m', { now }).toISOString()).toBe('2026-11-30T10:25:00.000Z')
  })

  test('reads tomorrow and Siri-style prefixes', () => {
    expect(parseWhen('tomorrow 9', { now, timeZone: 'UTC' }).toISOString()).toBe(
      '2026-12-01T09:00:00.000Z',
    )
    expect(parseWhen('imorgon 9:15', { now, timeZone: 'UTC' }).toISOString()).toBe(
      '2026-12-01T09:15:00.000Z',
    )
    expect(parseWhen('I need to lock in at 14', { now, timeZone: 'UTC' }).toISOString()).toBe(
      '2026-11-30T14:00:00.000Z',
    )
    expect(parseWhen('set a lock in at 14', { now, timeZone: 'UTC' }).toISOString()).toBe(
      '2026-11-30T14:00:00.000Z',
    )
  })

  test('applies the viewer time zone, including DST offsets', () => {
    expect(parseWhen('14:30', { now, timeZone: 'Europe/Stockholm' }).toISOString()).toBe(
      '2026-11-30T13:30:00.000Z',
    )
    // Stockholm is CEST (+2) in July.
    const summer = new Date('2026-07-01T08:00:00.000Z')
    expect(parseWhen('14:30', { now: summer, timeZone: 'Europe/Stockholm' }).toISOString()).toBe(
      '2026-07-01T12:30:00.000Z',
    )
  })

  test('accepts ISO timestamps and local ISO values', () => {
    expect(parseWhen('2026-12-01T14:00:00.000Z', { now }).toISOString()).toBe(
      '2026-12-01T14:00:00.000Z',
    )
    expect(parseWhen('2026-12-01T14:00', { now, timeZone: 'Europe/Stockholm' }).toISOString()).toBe(
      '2026-12-01T13:00:00.000Z',
    )
  })

  test('rejects nonsense', () => {
    expect(() => parseWhen('sometime later', { now })).toThrow(/could not read/i)
  })
})

describe('zonedTimeToUtc', () => {
  test('round-trips wall clock parts', () => {
    const date = zonedTimeToUtc(
      { year: 2026, month: 11, day: 30, hour: 23, minute: 45 },
      'Europe/Stockholm',
    )
    expect(date.toISOString()).toBe('2026-11-30T22:45:00.000Z')
    expect(zonedParts(date, 'Europe/Stockholm')).toMatchObject({ hour: 23, minute: 45 })
  })
})
