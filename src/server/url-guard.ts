import { lookup } from 'node:dns/promises'
import { isIP } from 'node:net'

function privateIp(ip: string): boolean {
  if (isIP(ip) === 4) {
    const [a, b] = ip.split('.').map(Number)
    return (
      a === 10 ||
      a === 127 ||
      a === 0 ||
      (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168) ||
      (a === 100 && b >= 64 && b <= 127) ||
      a >= 224
    )
  }
  if (isIP(ip) === 6) {
    const value = ip.toLowerCase()
    return (
      value === '::1' ||
      value === '::' ||
      value.startsWith('fc') ||
      value.startsWith('fd') ||
      value.startsWith('fe80') ||
      value.startsWith('::ffff:127.') ||
      value.startsWith('::ffff:10.') ||
      value.startsWith('::ffff:192.168.')
    )
  }
  return true
}

/**
 * Reject private, loopback, link-local and metadata addresses before a browser
 * or server-side fetch navigates anywhere user-controlled.
 */
export async function assertPublicUrl(raw: string): Promise<URL> {
  let url: URL
  try {
    url = new URL(raw)
  } catch {
    throw new Error('Enter a valid URL.')
  }
  if (!['http:', 'https:'].includes(url.protocol)) {
    throw new Error('Only http and https URLs are allowed.')
  }
  if (url.username || url.password) throw new Error('URLs with credentials are not allowed.')
  const host = url.hostname.toLowerCase()
  if (host === 'localhost' || host.endsWith('.local') || host.endsWith('.internal')) {
    throw new Error('Local addresses are not allowed.')
  }
  if (isIP(host)) {
    if (privateIp(host)) throw new Error('Private addresses are not allowed.')
    return url
  }
  const addresses = await lookup(host, { all: true }).catch(() => [])
  if (!addresses.length || addresses.some((entry) => privateIp(entry.address))) {
    throw new Error('This host resolves to a private address and is not allowed.')
  }
  return url
}
