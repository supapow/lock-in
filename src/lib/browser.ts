import { useEffect, useRef, useState } from 'react'

export function useNow(intervalMs = 1000): Date {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), intervalMs)
    return () => window.clearInterval(id)
  }, [intervalMs])
  return now
}

let audioContext: AudioContext | null = null

function ensureAudio(): AudioContext | null {
  if (typeof window === 'undefined') return null
  if (!audioContext) {
    const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!Ctor) return null
    audioContext = new Ctor()
  }
  return audioContext
}

/** Call inside a user gesture so iOS/Chrome allow the alarm to play later. */
export async function unlockAudio(): Promise<boolean> {
  const ctx = ensureAudio()
  if (!ctx) return false
  try {
    await ctx.resume()
    return ctx.state === 'running'
  } catch {
    return false
  }
}

export function audioReady(): boolean {
  return audioContext?.state === 'running'
}

/**
 * Two-tone alarm that repeats until the returned stop function runs. No audio
 * asset, so it works offline and can't 404 on a deploy.
 */
export function startAlarm(): () => void {
  const ctx = ensureAudio()
  if (!ctx || ctx.state !== 'running') return () => {}
  let stopped = false
  const nodes: OscillatorNode[] = []

  const beep = (frequency: number, at: number, length: number, volume = 0.12) => {
    const oscillator = ctx.createOscillator()
    const gain = ctx.createGain()
    oscillator.type = 'square'
    oscillator.frequency.value = frequency
    gain.gain.setValueAtTime(0, at)
    gain.gain.linearRampToValueAtTime(volume, at + 0.015)
    gain.gain.setValueAtTime(volume, at + length - 0.04)
    gain.gain.linearRampToValueAtTime(0, at + length)
    oscillator.connect(gain).connect(ctx.destination)
    oscillator.start(at)
    oscillator.stop(at + length + 0.02)
    nodes.push(oscillator)
  }

  const burst = () => {
    if (stopped) return
    const at = ctx.currentTime + 0.02
    beep(880, at, 0.12)
    beep(660, at + 0.17, 0.12)
    beep(880, at + 0.34, 0.12)
    beep(1046, at + 0.55, 0.22, 0.14)
  }

  burst()
  const interval = window.setInterval(burst, 2100)
  return () => {
    stopped = true
    window.clearInterval(interval)
    for (const node of nodes) {
      try {
        node.stop()
      } catch {
        // Already stopped.
      }
    }
  }
}

export function useFullscreen() {
  const [active, setActive] = useState(false)
  useEffect(() => {
    const update = () => setActive(Boolean(document.fullscreenElement))
    document.addEventListener('fullscreenchange', update)
    update()
    return () => document.removeEventListener('fullscreenchange', update)
  }, [])

  async function enter() {
    try {
      await document.documentElement.requestFullscreen({ navigationUI: 'hide' })
      return true
    } catch {
      return false
    }
  }

  async function exit() {
    try {
      if (document.fullscreenElement) await document.exitFullscreen()
    } catch {
      // No-op.
    }
  }

  return { active, enter, exit }
}

export function useWakeLock(active: boolean) {
  useEffect(() => {
    if (!active || typeof navigator === 'undefined' || !('wakeLock' in navigator)) return
    let released = false
    let sentinel: WakeLockSentinel | null = null

    async function request() {
      try {
        sentinel = await navigator.wakeLock.request('screen')
        sentinel.addEventListener('release', () => {
          if (!released) void request()
        })
      } catch {
        // Battery saver or an unsupported browser.
      }
    }
    void request()
    return () => {
      released = true
      void sentinel?.release().catch(() => {})
    }
  }, [active])
}

export async function askNotifications(): Promise<NotificationPermission> {
  if (typeof window === 'undefined' || !('Notification' in window)) return 'denied'
  if (Notification.permission === 'granted') return 'granted'
  if (Notification.permission === 'denied') return 'denied'
  return Notification.requestPermission()
}

export function notify(title: string, body: string, tag: string) {
  if (typeof window === 'undefined' || !('Notification' in window)) return
  if (Notification.permission !== 'granted') return
  try {
    const note = new Notification(title, {
      body,
      tag,
      icon: '/icons/icon-192.png',
      badge: '/icons/icon-192.png',
    })
    note.onclick = () => window.focus()
  } catch {
    // Notifications can be blocked by the OS even after permission.
  }
}

export function useInterval(callback: () => void, ms: number, enabled = true) {
  const saved = useRef(callback)
  saved.current = callback
  useEffect(() => {
    if (!enabled) return
    const id = window.setInterval(() => saved.current(), ms)
    return () => window.clearInterval(id)
  }, [ms, enabled])
}
