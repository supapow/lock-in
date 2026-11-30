export type LockInKind = 'meeting' | 'timer' | 'text' | 'reminder'
export type LockInStatus = 'scheduled' | 'fired' | 'snoozed' | 'done' | 'cancelled'

export interface LockInKindInfo {
  id: LockInKind
  label: string
  short: string
  blurb: string
}

export const LOCK_IN_KINDS: LockInKindInfo[] = [
  {
    id: 'meeting',
    label: 'Meeting',
    short: 'MEET',
    blurb: 'Title, start time and a join link. It takes the screen before the call.',
  },
  {
    id: 'timer',
    label: 'Timer',
    short: 'TIMER',
    blurb: 'Count down, then get told your time is up.',
  },
  {
    id: 'text',
    label: 'Message',
    short: 'TEXT',
    blurb: 'Future-you gets the exact words you wrote. No negotiation.',
  },
  {
    id: 'reminder',
    label: 'Reminder',
    short: 'PING',
    blurb: 'A thing you cannot miss, on a screen you cannot ignore.',
  },
]

export function kindInfo(kind: string): LockInKindInfo {
  return LOCK_IN_KINDS.find((entry) => entry.id === kind) ?? LOCK_IN_KINDS[3]
}

export function isLockInKind(value: unknown): value is LockInKind {
  return typeof value === 'string' && LOCK_IN_KINDS.some((entry) => entry.id === value)
}

const JOIN_HOSTS = [
  'zoom.us',
  'zoomgov.com',
  'meet.google.com',
  'teams.microsoft.com',
  'teams.live.com',
  'webex.com',
  'whereby.com',
  'meet.jit.si',
  'gather.town',
  'around.co',
  'riverside.fm',
  'discord.gg',
  'discord.com',
  'bluejeans.com',
  'chime.aws',
  'meet.ffmuc.net',
]

/**
 * Finds the first plausible video-call URL in free text (calendar description,
 * location or notes). Used server-side when importing an ICS feed.
 */
export function findJoinUrl(text: string | null | undefined): string | null {
  if (!text) return null
  const urls = text.match(/https?:\/\/[^\s<>"')\]]+/gi) ?? []
  const cleaned = urls.map((url) => url.replace(/[.,;:]+$/, ''))
  const known = cleaned.find((url) => {
    try {
      const host = new URL(url).hostname.toLowerCase()
      return JOIN_HOSTS.some((entry) => host === entry || host.endsWith(`.${entry}`))
    } catch {
      return false
    }
  })
  return known ?? null
}

export function safeJoinUrl(raw: string | null | undefined): string | null {
  if (!raw) return null
  try {
    const url = new URL(raw.trim())
    return url.protocol === 'http:' || url.protocol === 'https:' ? url.toString() : null
  } catch {
    return null
  }
}

export function splitTitle(title: string, limit = 90): string {
  return title.length <= limit ? title : `${title.slice(0, limit - 1).trimEnd()}…`
}
