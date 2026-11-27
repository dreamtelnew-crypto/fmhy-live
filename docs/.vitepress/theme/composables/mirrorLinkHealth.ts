import { withBase } from 'vitepress'
import { ref } from 'vue'
import { normalizeUrlKey } from './mirrorVault'

export interface LinkHealthEntry {
  status: 'warn' | 'down'
  code?: number
  reason?: string
}

export interface LinkHealthReport {
  checkedAt: string | null
  checkedCount: number
  flagged: Record<string, LinkHealthEntry>
}

export const linkHealthMap = ref<Map<string, LinkHealthEntry>>(new Map())
export const linkHealthMeta = ref<{
  checkedAt: string | null
  checkedCount: number
}>({
  checkedAt: null,
  checkedCount: 0
})

export const offlineProgress = ref<{
  running: boolean
  done: number
  total: number
  lastError: string
}>({
  running: false,
  done: 0,
  total: 0,
  lastError: ''
})

let healthLoadPromise: Promise<void> | null = null

export function ensureLinkHealthLoaded(): Promise<void> {
  if (typeof window === 'undefined') return Promise.resolve()
  if (healthLoadPromise) return healthLoadPromise
  healthLoadPromise = (async () => {
    try {
      const response = await fetch(withBase('/mirror-health.json'))
      if (!response.ok) return
      const data = (await response.json()) as Partial<LinkHealthReport>
      const map = new Map<string, LinkHealthEntry>()
      if (data.flagged && typeof data.flagged === 'object') {
        for (const [url, entry] of Object.entries(data.flagged)) {
          if (entry && (entry.status === 'warn' || entry.status === 'down')) {
            map.set(normalizeUrlKey(url), entry)
          }
        }
      }
      linkHealthMap.value = map
      linkHealthMeta.value = {
        checkedAt: typeof data.checkedAt === 'string' ? data.checkedAt : null,
        checkedCount:
          typeof data.checkedCount === 'number' ? data.checkedCount : 0
      }
    } catch {
      // Optional file: ignore network/offline errors
    }
  })()
  return healthLoadPromise
}

export function getLinkHealth(url: string): LinkHealthEntry | undefined {
  return linkHealthMap.value.get(normalizeUrlKey(url))
}

export function waybackSnapshotUrl(url: string): string {
  return `https://web.archive.org/web/*/${encodeURI(url)}`
}

export function archiveTodayUrl(url: string): string {
  return `https://archive.ph/?run=1&url=${encodeURIComponent(url)}`
}

export async function copyTextToClipboard(text: string): Promise<boolean> {
  if (typeof window === 'undefined') return false
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text)
      return true
    }
  } catch {
    // Fall back to execCommand below
  }
  try {
    const textarea = document.createElement('textarea')
    textarea.value = text
    textarea.style.position = 'fixed'
    textarea.style.opacity = '0'
    document.body.appendChild(textarea)
    textarea.select()
    const ok = document.execCommand('copy')
    document.body.removeChild(textarea)
    return ok
  } catch {
    return false
  }
}

const CORE_OFFLINE_ROUTES = [
  '/',
  '/beginners-guide',
  '/privacy',
  '/ai',
  '/video',
  '/audio',
  '/gaming',
  '/reading',
  '/downloading',
  '/torrenting',
  '/educational',
  '/mobile',
  '/linux-macos',
  '/misc',
  '/system-tools',
  '/internet-tools',
  '/mirror-updates',
  '/my-vault',
  '/studio',
  '/mirror-updates.json',
  '/mirror-health.json'
]

export async function warmOfflineCorePages() {
  if (typeof window === 'undefined' || offlineProgress.value.running) return
  const routes = CORE_OFFLINE_ROUTES.map((route) => withBase(route))
  offlineProgress.value = {
    running: true,
    done: 0,
    total: routes.length,
    lastError: ''
  }

  let cursor = 0
  const workers = Array.from({ length: 3 }, async () => {
    while (cursor < routes.length) {
      const target = routes[cursor++]
      try {
        const res = await fetch(target, { credentials: 'same-origin' })
        if (!res.ok) {
          offlineProgress.value.lastError = `HTTP ${res.status} on ${target}`
        }
      } catch (err) {
        offlineProgress.value.lastError =
          err instanceof Error ? err.message : 'Offline pre-cache failed'
      } finally {
        offlineProgress.value.done++
      }
    }
  })

  try {
    await Promise.all(workers)
  } finally {
    offlineProgress.value.running = false
  }
}
