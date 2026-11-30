/**
 * Pure helpers for the secret importer. Kept separate so they can be tested
 * without reading a real secrets file or shelling out to a CLI.
 */

export function allowedKeysFromExample(example: string): Set<string> {
  // Include commented examples such as `# BETA_INVITE_REQUIRED=true`.
  return new Set(
    [...example.matchAll(/^\s*#?\s*([A-Z][A-Z0-9_]*)\s*=/gm)].map((match) => match[1]),
  )
}

function stripQuotes(value: string): string {
  if (value.length >= 2 && value[0] === value[value.length - 1] && ['"', "'"].includes(value[0])) {
    return value.slice(1, -1)
  }
  return value
}

export interface ParsedSecretContent {
  values: Map<string, string>
  skipped: string[]
  empty: string[]
}

export function parseSecretContent(
  content: string,
  allowed?: Set<string>,
): ParsedSecretContent {
  const values = new Map()
  const skipped = []
  const empty = []

  for (const rawLine of content.split(/\r?\n/)) {
    let line = rawLine.trim()
    if (!line || line.startsWith('#')) continue
    if (line.startsWith('export ')) line = line.slice(7).trim()
    const equals = line.indexOf('=')
    if (equals < 1) continue
    const key = line.slice(0, equals).trim()
    if (!/^[A-Z][A-Z0-9_]*$/.test(key)) continue
    const value = stripQuotes(line.slice(equals + 1).trim())
    if (allowed && !allowed.has(key)) {
      skipped.push(key)
      continue
    }
    if (!value) {
      empty.push(key)
      continue
    }
    values.set(key, value)
  }
  return { values, skipped, empty }
}

export function redactSecrets(text: string, secrets: Iterable<string>): string {
  let output = text ?? ''
  for (const secret of secrets) {
    if (secret) output = output.split(secret).join('[redacted]')
  }
  return output
}
