import { describe, expect, test } from 'bun:test'
import { assertPublicUrl } from './url-guard.ts'

describe('capture URL guard', () => {
  test('allows a normal public https URL', async () => {
    const url = await assertPublicUrl('https://example.com/path')
    expect(url.hostname).toBe('example.com')
  })

  test('rejects non-http protocols', async () => {
    await expect(assertPublicUrl('file:///etc/passwd')).rejects.toThrow(/http/i)
    await expect(assertPublicUrl('javascript:alert(1)')).rejects.toThrow(/valid|http/i)
  })

  test('rejects loopback and private IP literals without DNS', async () => {
    await expect(assertPublicUrl('http://127.0.0.1/')).rejects.toThrow(/private/i)
    await expect(assertPublicUrl('http://10.0.0.1/')).rejects.toThrow(/private/i)
    await expect(assertPublicUrl('http://192.168.1.2/')).rejects.toThrow(/private/i)
    await expect(assertPublicUrl('http://localhost/')).rejects.toThrow(/local/i)
  })

  test('rejects URLs with embedded credentials', async () => {
    await expect(assertPublicUrl('https://user:pass@example.com/')).rejects.toThrow(/credentials/i)
  })
})
