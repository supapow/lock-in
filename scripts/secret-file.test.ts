import { describe, expect, test } from 'bun:test'
import {
  allowedKeysFromExample,
  parseSecretContent,
  redactSecrets,
} from './secret-file.ts'

describe('secret file import helpers', () => {
  test('allows active and commented keys from .env.example', () => {
    const allowed = allowedKeysFromExample(`
VITE_CLERK_PUBLISHABLE_KEY=
CLERK_SECRET_KEY=
# APP_URL=https://example.com
`)
    expect(allowed.has('VITE_CLERK_PUBLISHABLE_KEY')).toBe(true)
    expect(allowed.has('CLERK_SECRET_KEY')).toBe(true)
    expect(allowed.has('APP_URL')).toBe(true)
    expect(allowed.has('NOT_A_KEY')).toBe(false)
  })

  test('parses exports, quotes, comments, CRLF and unknown keys', () => {
    const allowed = new Set(['CLERK_SECRET_KEY', 'DATABASE_URL', 'APP_URL'])
    const result = parseSecretContent(
      [
        '# comment',
        'export CLERK_SECRET_KEY="sk_test_example"',
        "DATABASE_URL='postgres://example'",
        'APP_URL=',
        'UNKNOWN_KEY=ignored',
        '',
      ].join('\r\n'),
      allowed,
    )
    expect(result.values.get('CLERK_SECRET_KEY')).toBe('sk_test_example')
    expect(result.values.get('DATABASE_URL')).toBe('postgres://example')
    expect(result.values.has('UNKNOWN_KEY')).toBe(false)
    expect(result.skipped).toEqual(['UNKNOWN_KEY'])
    expect(result.empty).toEqual(['APP_URL'])
  })

  test('redacts every secret from failure output', () => {
    const text = 'failed with secret-one and secret-two'
    expect(redactSecrets(text, ['secret-one', 'secret-two'])).toBe(
      'failed with [redacted] and [redacted]',
    )
  })
})
