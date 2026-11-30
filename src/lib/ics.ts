import { findJoinUrl } from './lockin.ts'
import { normalizeTimeZone, zonedParts, zonedTimeToUtc } from './time.ts'

export interface ParsedCalendarEvent {
  uid: string
  start: Date
  end: Date
  allDay: boolean
  summary: string
  description: string | null
  location: string | null
  url: string | null
  joinUrl: string | null
}

export interface ParseIcsOptions {
  now?: Date
  horizonDays?: number
  timeZone?: string
}

interface Property {
  name: string
  params: Record<string, string>
  value: string
}

interface DateValue {
  date: Date
  allDay: boolean
}

interface Rule {
  freq: 'DAILY' | 'WEEKLY' | 'MONTHLY'
  interval: number
  count: number | null
  until: Date | null
  byDay: number[]
}

const DAY = 86_400_000
const MAX_OCCURRENCES = 1200

/** RFC 5545 line unfolding. */
function unfold(text: string): string[] {
  return text
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .replace(/\n[ \t]/g, '')
    .split('\n')
}

function parseProperty(line: string): Property | null {
  let quoted = false
  let colon = -1
  for (let index = 0; index < line.length; index += 1) {
    const char = line[index]
    if (char === '"') quoted = !quoted
    if (char === ':' && !quoted) {
      colon = index
      break
    }
  }
  if (colon < 1) return null
  const head = line.slice(0, colon)
  const value = line.slice(colon + 1)
  const segments = head.split(';')
  const name = segments.shift()?.toUpperCase() ?? ''
  const params: Record<string, string> = {}
  for (const segment of segments) {
    const equals = segment.indexOf('=')
    if (equals < 0) continue
    const key = segment.slice(0, equals).toUpperCase()
    const raw = segment.slice(equals + 1)
    params[key] = raw.startsWith('"') && raw.endsWith('"') ? raw.slice(1, -1) : raw
  }
  return { name, params, value }
}

function decodeText(value: string): string {
  return value
    .replace(/\\n/gi, '\n')
    .replace(/\\,/g, ',')
    .replace(/\\;/g, ';')
    .replace(/\\\\/g, '\\')
    .trim()
}

function parseDateValue(prop: Property, fallbackZone: string): DateValue | null {
  const raw = prop.value.trim()
  const dateOnly = prop.params.VALUE === 'DATE' || /^\d{8}$/.test(raw)
  if (dateOnly) {
    const match = raw.match(/^(\d{4})(\d{2})(\d{2})$/)
    if (!match) return null
    return {
      date: zonedTimeToUtc(
        { year: Number(match[1]), month: Number(match[2]), day: Number(match[3]), hour: 0, minute: 0 },
        fallbackZone,
      ),
      allDay: true,
    }
  }

  const match = raw.match(/^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})(Z)?$/)
  if (!match) return null

  const parts = {
    year: Number(match[1]),
    month: Number(match[2]),
    day: Number(match[3]),
    hour: Number(match[4]),
    minute: Number(match[5]),
    second: Number(match[6]),
  }

  if (match[7] === 'Z') {
    return {
      date: new Date(
        Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute, parts.second),
      ),
      allDay: false,
    }
  }

  const zone = normalizeTimeZone(prop.params.TZID, fallbackZone)
  return { date: zonedTimeToUtc(parts, zone), allDay: false }
}

function parseDuration(value: string): number | null {
  const match = value
    .trim()
    .toUpperCase()
    .match(/^P(?:(\d+)W)?(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?)?$/)
  if (!match) return null
  const [, weeks, days, hours, minutes, seconds] = match
  return (
    Number(weeks ?? 0) * 7 * DAY +
    Number(days ?? 0) * DAY +
    Number(hours ?? 0) * 3_600_000 +
    Number(minutes ?? 0) * 60_000 +
    Number(seconds ?? 0) * 1000
  )
}

function parseRule(value: string): Rule | null {
  const parts = new Map<string, string>()
  for (const segment of value.split(';')) {
    const equals = segment.indexOf('=')
    if (equals > 0) parts.set(segment.slice(0, equals).toUpperCase(), segment.slice(equals + 1))
  }
  const freq = parts.get('FREQ')?.toUpperCase()
  if (freq !== 'DAILY' && freq !== 'WEEKLY' && freq !== 'MONTHLY') return null
  const interval = Math.max(1, Number(parts.get('INTERVAL') ?? 1) || 1)
  const countRaw = Number(parts.get('COUNT') ?? 0)
  const count = Number.isFinite(countRaw) && countRaw > 0 ? countRaw : null
  const untilRaw = parts.get('UNTIL')
  let until: Date | null = null
  if (untilRaw) {
    const parsed = parseDateValue(
      { name: 'UNTIL', params: {}, value: untilRaw },
      'UTC',
    )
    until = parsed?.date ?? null
  }
  const byDay = (parts.get('BYDAY') ?? '')
    .split(',')
    .map((day) => day.trim().toUpperCase().slice(-2))
    .map((day) => ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'].indexOf(day))
    .filter((day) => day >= 0)
  return { freq, interval, count, until, byDay }
}

function civilStamp(parts: { year: number; month: number; day: number }): number {
  return Date.UTC(parts.year, parts.month - 1, parts.day)
}

function addCivilDays(
  parts: { year: number; month: number; day: number },
  days: number,
): { year: number; month: number; day: number } {
  const date = new Date(civilStamp(parts) + days * DAY)
  return { year: date.getUTCFullYear(), month: date.getUTCMonth() + 1, day: date.getUTCDate() }
}

function addCivilMonths(
  parts: { year: number; month: number; day: number },
  months: number,
): { year: number; month: number; day: number } {
  const date = new Date(Date.UTC(parts.year, parts.month - 1 + months, 1))
  const year = date.getUTCFullYear()
  const month = date.getUTCMonth() + 1
  const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate()
  return { year, month, day: Math.min(parts.day, lastDay) }
}

function occurrencesFor(
  start: Date,
  rule: Rule | null,
  timeZone: string,
  windowStart: Date,
  windowEnd: Date,
): Date[] {
  if (!rule) return [start]

  const base = zonedParts(start, timeZone)
  const baseCivil = { year: base.year, month: base.month, day: base.day }
  const windowCivil = zonedParts(windowStart, timeZone)
  const result: Date[] = []
  let produced = 0

  const make = (civil: { year: number; month: number; day: number }) =>
    zonedTimeToUtc(
      { ...civil, hour: base.hour, minute: base.minute, second: base.second },
      timeZone,
    )

  const push = (date: Date) => {
    produced += 1
    if (rule.count && produced > rule.count) return false
    if (rule.until && date.getTime() > rule.until.getTime()) return false
    if (date.getTime() > windowEnd.getTime()) return false
    if (date.getTime() >= windowStart.getTime() && date.getTime() >= start.getTime()) {
      result.push(date)
    }
    return true
  }

  if (rule.freq === 'DAILY') {
    const diffDays = Math.floor((civilStamp(windowCivil) - civilStamp(baseCivil)) / DAY)
    const offset = rule.count ? 0 : Math.max(0, Math.floor(diffDays / rule.interval) - 1)
    for (let step = 0; step < MAX_OCCURRENCES; step += 1) {
      const index = offset + step
      if (rule.count && index >= rule.count) break
      const date = make(addCivilDays(baseCivil, index * rule.interval))
      if (!push(date)) break
    }
    return result
  }

  if (rule.freq === 'WEEKLY') {
    const weekdays = rule.byDay.length ? rule.byDay : [weekdayOf(baseCivil)]
    const anchor = addCivilDays(baseCivil, -weekdayOf(baseCivil))
    for (let week = 0; week < MAX_OCCURRENCES; week += 1) {
      const weekStart = addCivilDays(anchor, week * 7 * rule.interval)
      for (const weekday of weekdays) {
        const date = make(addCivilDays(weekStart, weekday))
        if (date.getTime() < start.getTime()) continue
        if (!push(date)) return result
      }
      if (make(weekStart).getTime() > windowEnd.getTime()) break
    }
    return result
  }

  const diffMonths =
    (windowCivil.year - baseCivil.year) * 12 + (windowCivil.month - baseCivil.month)
  const offset = rule.count ? 0 : Math.max(0, Math.floor(diffMonths / rule.interval) - 1)
  for (let step = 0; step < MAX_OCCURRENCES; step += 1) {
    const index = offset + step
    if (rule.count && index >= rule.count) break
    const date = make(addCivilMonths(baseCivil, index * rule.interval))
    if (!push(date)) break
  }
  return result
}

function weekdayOf(parts: { year: number; month: number; day: number }): number {
  return new Date(civilStamp(parts)).getUTCDay()
}

interface RawEvent {
  props: Map<string, Property[]>
}

function first(raw: RawEvent, name: string): Property | null {
  return raw.props.get(name)?.[0] ?? null
}

function eventUid(raw: RawEvent, start: Date, summary: string): string {
  const uid = first(raw, 'UID')?.value.trim()
  if (uid) return uid
  return `${summary}|${start.toISOString()}`
}

/**
 * Parses an iCalendar feed into concrete events inside the horizon.
 *
 * Supports unfolded lines, TZID / UTC / floating times, all-day dates,
 * DURATION, EXDATE, cancelled events and DAILY / WEEKLY / MONTHLY RRULEs with
 * INTERVAL, COUNT, UNTIL and BYDAY. That covers Google, Outlook and iCloud
 * "secret address" feeds for the common meeting cases.
 */
export function parseIcs(text: string, options: ParseIcsOptions = {}): ParsedCalendarEvent[] {
  const now = options.now ?? new Date()
  const horizonDays = options.horizonDays ?? 30
  const timeZone = normalizeTimeZone(options.timeZone)
  const windowStart = new Date(now.getTime() - 5 * 60_000)
  const windowEnd = new Date(now.getTime() + horizonDays * DAY)

  const lines = unfold(text)
  const events: RawEvent[] = []
  let current: RawEvent | null = null

  for (const line of lines) {
    if (!line.trim()) continue
    if (line.toUpperCase() === 'BEGIN:VEVENT') {
      current = { props: new Map() }
      continue
    }
    if (line.toUpperCase() === 'END:VEVENT') {
      if (current) events.push(current)
      current = null
      continue
    }
    if (!current) continue
    const prop = parseProperty(line)
    if (!prop) continue
    const list = current.props.get(prop.name) ?? []
    list.push(prop)
    current.props.set(prop.name, list)
  }

  const overrides = new Set<string>()
  for (const raw of events) {
    const recurrenceId = first(raw, 'RECURRENCE-ID')
    const uid = first(raw, 'UID')?.value.trim()
    if (!recurrenceId || !uid) continue
    const parsed = parseDateValue(recurrenceId, timeZone)
    if (parsed) overrides.add(`${uid}|${parsed.date.toISOString()}`)
  }

  const output: ParsedCalendarEvent[] = []

  for (const raw of events) {
    if (first(raw, 'STATUS')?.value.toUpperCase() === 'CANCELLED') continue
    const startProp = first(raw, 'DTSTART')
    if (!startProp) continue
    const startValue = parseDateValue(startProp, timeZone)
    if (!startValue) continue
    if (first(raw, 'RECURRENCE-ID')) continue

    const summary = decodeText(first(raw, 'SUMMARY')?.value ?? 'Untitled event') || 'Untitled event'
    const description = decodeText(first(raw, 'DESCRIPTION')?.value ?? '') || null
    const location = decodeText(first(raw, 'LOCATION')?.value ?? '') || null
    const explicitUrl = first(raw, 'URL')?.value.trim() || null
    const conference = first(raw, 'X-GOOGLE-CONFERENCE')?.value.trim() || null
    const knownJoin =
      findJoinUrl(conference) ??
      findJoinUrl(explicitUrl) ??
      findJoinUrl(description) ??
      findJoinUrl(location)
    const genericJoin =
      explicitUrl && /(?:meet|join|call|conference)/i.test(explicitUrl) ? explicitUrl : null
    const resolvedJoin = knownJoin ?? genericJoin

    const rule = (() => {
      const rawRule = first(raw, 'RRULE')?.value
      return rawRule ? parseRule(rawRule) : null
    })()

    const endProp = first(raw, 'DTEND')
    const endValue = endProp ? parseDateValue(endProp, timeZone) : null
    const durationProp = first(raw, 'DURATION')?.value
    const duration = durationProp ? parseDuration(durationProp) : null
    const fallbackEnd = new Date(
      startValue.date.getTime() + (duration ?? (startValue.allDay ? DAY : 60 * 60_000)),
    )
    const end = endValue?.date ?? fallbackEnd

    const exdates = new Set(
      (raw.props.get('EXDATE') ?? [])
        .flatMap((prop) =>
          prop.value
            .split(',')
            .map((value) => parseDateValue({ ...prop, value: value.trim() }, timeZone)),
        )
        .filter((value): value is DateValue => Boolean(value))
        .map((value) => value.date.toISOString()),
    )

    const uid = eventUid(raw, startValue.date, summary)
    // A UTC event must keep its UTC wall clock across DST. Only floating times
    // fall back to the viewer's zone.
    const startZone = startProp.params.TZID
      ? normalizeTimeZone(startProp.params.TZID, timeZone)
      : /Z$/i.test(startProp.value.trim())
        ? 'UTC'
        : timeZone
    const occurrences = occurrencesFor(startValue.date, rule, startZone, windowStart, windowEnd)

    for (const occurrence of occurrences) {
      if (overrides.has(`${uid}|${occurrence.toISOString()}`)) continue
      if (exdates.has(occurrence.toISOString())) continue
      const shift = occurrence.getTime() - startValue.date.getTime()
      output.push({
        uid: `${uid}#${occurrence.toISOString()}`,
        start: occurrence,
        end: new Date(end.getTime() + shift),
        allDay: startValue.allDay,
        summary,
        description,
        location,
        url: explicitUrl,
        joinUrl: resolvedJoin,
      })
    }
  }

  return output.sort((a, b) => a.start.getTime() - b.start.getTime())
}
