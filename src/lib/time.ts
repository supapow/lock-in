export interface ZonedParts {
  year: number
  month: number
  day: number
  hour: number
  minute: number
  second: number
}

export function normalizeTimeZone(value: string | null | undefined, fallback = 'UTC'): string {
  if (!value) return fallback
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: value }).format(new Date())
    return value
  } catch {
    return fallback
  }
}

export function zonedParts(date: Date, timeZone: string): ZonedParts {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    hourCycle: 'h23',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  }).formatToParts(date)
  const read = (type: Intl.DateTimeFormatPartTypes) =>
    Number(parts.find((part) => part.type === type)?.value ?? 0)
  return {
    year: read('year'),
    month: read('month'),
    day: read('day'),
    hour: read('hour'),
    minute: read('minute'),
    second: read('second'),
  }
}

function offsetMs(date: Date, timeZone: string): number {
  const parts = zonedParts(date, timeZone)
  const asUtc = Date.UTC(
    parts.year,
    parts.month - 1,
    parts.day,
    parts.hour,
    parts.minute,
    parts.second,
  )
  return asUtc - Math.floor(date.getTime() / 1000) * 1000
}

/** Converts a wall-clock time in a zone to the correct UTC instant, DST included. */
export function zonedTimeToUtc(
  parts: Omit<ZonedParts, 'second'> & { second?: number },
  timeZone: string,
): Date {
  const guess = Date.UTC(
    parts.year,
    parts.month - 1,
    parts.day,
    parts.hour,
    parts.minute,
    parts.second ?? 0,
  )
  let stamp = guess - offsetMs(new Date(guess), timeZone)
  stamp = guess - offsetMs(new Date(stamp), timeZone)
  return new Date(stamp)
}

const CIVIL_DAY = 86_400_000

export interface ParseWhenOptions {
  now?: Date
  timeZone?: string
}

const RELATIVE =
  /^(?:in|\+|om)\s*(\d+(?:[.,]\d+)?)\s*(s|sec|secs|second|seconds|sek|m|min|mins|minute|minutes|minuter|h|hr|hrs|hour|hours|timme|timmar)?$/
const SHORT_RELATIVE = /^(\d+)\s*(m|min|mins|h|hr|hrs)$/
const CLOCK = /^(\d{1,2})(?:[:.](\d{2}))?\s*(am|pm)?$/
const ISO_LOCAL = /^(\d{4})-(\d{2})-(\d{2})[t ](\d{2}):(\d{2})(?::(\d{2}))?$/

/**
 * Turns what a human (or Siri) says into a Date.
 *
 * Accepts `14`, `14:30`, `2pm`, `at 14`, `kl 14`, `in 25 min`, `om 20 min`,
 * `tomorrow 9`, `imorgon 9`, `now`, an ISO timestamp, or a local
 * `YYYY-MM-DDTHH:mm` value interpreted in the viewer's time zone.
 */
export function parseWhen(input: string, options: ParseWhenOptions = {}): Date {
  const timeZone = normalizeTimeZone(options.timeZone)
  const now = options.now ?? new Date()
  const raw = input.trim().toLowerCase().replace(/\s+/g, ' ')
  if (!raw) throw new Error('Tell me when to lock you in.')

  if (raw === 'now' || raw === 'nu') return now

  if (/^\d{4}-\d{2}-\d{2}t/i.test(raw) && /(?:z|[+-]\d{2}:?\d{2})$/i.test(raw)) {
    const parsed = new Date(raw)
    if (!Number.isNaN(parsed.getTime())) return parsed
  }

  const isoLocal = raw.match(ISO_LOCAL)
  if (isoLocal) {
    return zonedTimeToUtc(
      {
        year: Number(isoLocal[1]),
        month: Number(isoLocal[2]),
        day: Number(isoLocal[3]),
        hour: Number(isoLocal[4]),
        minute: Number(isoLocal[5]),
        second: Number(isoLocal[6] ?? 0),
      },
      timeZone,
    )
  }

  const relative = raw.match(RELATIVE)
  if (relative) {
    const amount = Number(relative[1].replace(',', '.'))
    const unit = relative[2] ?? 'min'
    const seconds = unit.startsWith('s')
      ? amount
      : unit.startsWith('h') || unit.startsWith('tim')
        ? amount * 3600
        : amount * 60
    return new Date(now.getTime() + seconds * 1000)
  }

  const shortRelative = raw.match(SHORT_RELATIVE)
  if (shortRelative) {
    const amount = Number(shortRelative[1])
    const seconds = shortRelative[2].startsWith('h') ? amount * 3600 : amount * 60
    return new Date(now.getTime() + seconds * 1000)
  }

  let rest = raw
    .replace(/^(?:please\s+)?(?:could you\s+)?/, '')
    .replace(/^(?:i\s+need\s+to|i\s+want\s+to|jag\s+(?:behöver|vill)|kan\s+du)\s+/, '')
    .replace(
      /^(?:lock\s*-?\s*in|set\s+(?:a\s+)?lock\s*-?\s*in|remind\s+me|wake\s+me)\s*(?:at|for|om|kl\.?)?\s*/,
      '',
    )
    .replace(/^(?:at|kl\.?|om|på)\s+/, '')
    .trim()

  let dayOffset = 0
  if (/^(?:tomorrow|imorgon)\b/.test(rest)) {
    dayOffset = 1
    rest = rest.replace(/^(?:tomorrow|imorgon)\s*/, '')
  } else if (/^(?:today|idag|i dag)\b/.test(rest)) {
    rest = rest.replace(/^(?:today|idag|i dag)\s*/, '')
  }

  const clock = rest.match(CLOCK)
  if (!clock) {
    throw new Error('I could not read that time. Try "14:30", "in 25 min" or "tomorrow 9".')
  }

  let hour = Number(clock[1])
  const minute = Number(clock[2] ?? 0)
  const meridiem = clock[3]
  if (minute > 59 || hour > 23) throw new Error('That time does not exist.')
  if (meridiem === 'pm' && hour < 12) hour += 12
  if (meridiem === 'am' && hour === 12) hour = 0

  const local = zonedParts(now, timeZone)
  let day = new Date(Date.UTC(local.year, local.month - 1, local.day) + dayOffset * CIVIL_DAY)
  let candidate = zonedTimeToUtc(
    {
      year: day.getUTCFullYear(),
      month: day.getUTCMonth() + 1,
      day: day.getUTCDate(),
      hour,
      minute,
    },
    timeZone,
  )

  if (dayOffset === 0 && candidate.getTime() <= now.getTime() + 15_000) {
    day = new Date(day.getTime() + CIVIL_DAY)
    candidate = zonedTimeToUtc(
      {
        year: day.getUTCFullYear(),
        month: day.getUTCMonth() + 1,
        day: day.getUTCDate(),
        hour,
        minute,
      },
      timeZone,
    )
  }

  return candidate
}

export function formatClock(date: Date, timeZone: string): string {
  return new Intl.DateTimeFormat('en-GB', {
    timeZone,
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).format(date)
}

export function formatDay(date: Date, timeZone: string, now = new Date()): string {
  const target = zonedParts(date, timeZone)
  const today = zonedParts(now, timeZone)
  const dayStamp = Date.UTC(target.year, target.month - 1, target.day)
  const todayStamp = Date.UTC(today.year, today.month - 1, today.day)
  const diff = Math.round((dayStamp - todayStamp) / CIVIL_DAY)
  if (diff === 0) return 'Today'
  if (diff === 1) return 'Tomorrow'
  if (diff === -1) return 'Yesterday'
  return new Intl.DateTimeFormat('en-GB', {
    timeZone,
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  }).format(date)
}

export function formatDateTime(date: Date, timeZone: string, now = new Date()): string {
  return `${formatDay(date, timeZone, now)} · ${formatClock(date, timeZone)}`
}

/** `02:09` under an hour, `1:02:09` above it. */
export function countdown(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000))
  const hours = Math.floor(total / 3600)
  const minutes = Math.floor((total % 3600) / 60)
  const seconds = total % 60
  const pad = (value: number) => String(value).padStart(2, '0')
  return hours > 0 ? `${hours}:${pad(minutes)}:${pad(seconds)}` : `${pad(minutes)}:${pad(seconds)}`
}

export function minutesLabel(minutes: number): string {
  if (minutes < 1) return 'under a minute'
  if (minutes === 1) return '1 minute'
  if (minutes < 60) return `${minutes} minutes`
  const hours = Math.floor(minutes / 60)
  const rest = minutes % 60
  return rest ? `${hours}h ${rest}m` : `${hours} hour${hours === 1 ? '' : 's'}`
}

export function timeZoneLabel(timeZone: string): string {
  try {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone,
      timeZoneName: 'shortOffset',
    }).formatToParts(new Date())
    return parts.find((part) => part.type === 'timeZoneName')?.value ?? timeZone
  } catch {
    return timeZone
  }
}
