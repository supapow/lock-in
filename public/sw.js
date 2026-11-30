/* Lock in! service worker: installable app shell, network-first.
   Scheduling lives in the app and on the server; this worker only keeps the
   PWA installable and serves the shell when the network is flaky. */

const SHELL = '/'

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open('lockin-v1')
      .then((cache) => cache.add(SHELL))
      .catch(() => {})
      .then(() => self.skipWaiting()),
  )
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((key) => key !== 'lockin-v1').map((key) => caches.delete(key))))
      .then(() => self.clients.claim()),
  )
})

self.addEventListener('fetch', (event) => {
  const request = event.request
  if (request.method !== 'GET') return
  const url = new URL(request.url)
  if (url.origin !== self.location.origin) return
  if (url.pathname.startsWith('/api/')) return

  event.respondWith(
    fetch(request)
      .then((response) => {
        if (response.ok && request.mode === 'navigate') {
          const copy = response.clone()
          caches.open('lockin-v1').then((cache) => cache.put(SHELL, copy)).catch(() => {})
        }
        return response
      })
      .catch(() => caches.match(SHELL).then((cached) => cached ?? Response.error())),
  )
})

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clients) => {
      const existing = clients.find((client) => 'focus' in client)
      if (existing) return existing.focus()
      return self.clients.openWindow('/app')
    }),
  )
})
