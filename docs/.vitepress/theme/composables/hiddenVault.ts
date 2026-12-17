import { withBase } from 'vitepress'
import { computed, ref } from 'vue'

export type VaultCategory =
  'Streaming' | 'Galleries' | 'Forums' | 'Games' | 'Tools' | 'Other'

export interface VaultLinkItem {
  id: string
  title: string
  url: string
  category: VaultCategory
  description: string
  tags: string[]
  isStarred?: boolean
  dateAdded: string
}

export interface VaultManifest {
  version: number
  updatedAt: string
  links: VaultLinkItem[]
}

const KEY_LINKS = 'fmhy_hidden_vault_links'
const KEY_HIDDEN_IDS = 'fmhy_hidden_vault_removed_ids'
const KEY_PASSCODE = 'fmhy_hidden_vault_passcode'
const KEY_SESSION = 'fmhy_hidden_vault_unlocked'
const KEY_REPO = 'fmhy_hidden_vault_repo'
const KEY_TOKEN = 'fmhy_hidden_vault_token'

export const DEFAULT_VAULT_PASSCODE = 'Vault18+!'
export const DEFAULT_FMHY_REPO = 'dreamtelnew-crypto/fmhy-live'

export const isHiddenVaultOpen = ref(false)
const localLinks = ref<VaultLinkItem[]>([])
const publishedLinks = ref<VaultLinkItem[]>([])
const hiddenIds = ref<string[]>([])
const vaultUnlocked = ref(false)

function safeReadJson<T>(key: string, fallback: T): T {
  if (typeof window === 'undefined') return fallback
  try {
    const raw = localStorage.getItem(key)
    return raw ? (JSON.parse(raw) as T) : fallback
  } catch {
    return fallback
  }
}

function safeWriteJson<T>(key: string, value: T): void {
  if (typeof window === 'undefined') return
  try {
    localStorage.setItem(key, JSON.stringify(value))
  } catch {
    // ignore
  }
}

export function normalizeVaultUrl(raw: string): string {
  const trimmed = raw.trim()
  if (!trimmed) return ''
  return /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`
}

export function getVaultPasscode(): string {
  if (typeof window === 'undefined') return DEFAULT_VAULT_PASSCODE
  try {
    return localStorage.getItem(KEY_PASSCODE) || DEFAULT_VAULT_PASSCODE
  } catch {
    return DEFAULT_VAULT_PASSCODE
  }
}

export function setVaultPasscode(next: string): void {
  if (typeof window === 'undefined') return
  try {
    localStorage.setItem(KEY_PASSCODE, next)
  } catch {
    // ignore
  }
}

export function getVaultPublishConfig(): { repo: string; token: string } {
  if (typeof window === 'undefined') {
    return { repo: DEFAULT_FMHY_REPO, token: '' }
  }
  try {
    return {
      repo: localStorage.getItem(KEY_REPO) || DEFAULT_FMHY_REPO,
      token: localStorage.getItem(KEY_TOKEN) || ''
    }
  } catch {
    return { repo: DEFAULT_FMHY_REPO, token: '' }
  }
}

export function saveVaultPublishConfig(repo: string, token: string): void {
  if (typeof window === 'undefined') return
  try {
    localStorage.setItem(KEY_REPO, repo.trim() || DEFAULT_FMHY_REPO)
    localStorage.setItem(KEY_TOKEN, token.trim())
  } catch {
    // ignore
  }
}

export function initHiddenVaultState(): void {
  if (typeof window === 'undefined') return
  localLinks.value = safeReadJson<VaultLinkItem[]>(KEY_LINKS, [])
  hiddenIds.value = safeReadJson<string[]>(KEY_HIDDEN_IDS, [])
  try {
    vaultUnlocked.value = sessionStorage.getItem(KEY_SESSION) === 'true'
  } catch {
    vaultUnlocked.value = false
  }
}

export async function fetchPublishedVaultLinks(): Promise<void> {
  if (typeof window === 'undefined') return
  try {
    const endpoint = `${withBase('/data/vaultLinks.json')}?t=${Date.now()}`
    const res = await fetch(endpoint, { cache: 'no-cache' })
    if (!res.ok) return
    const data = (await res.json()) as VaultManifest
    if (data && Array.isArray(data.links)) {
      publishedLinks.value = data.links
    }
  } catch {
    // ignore offline/404
  }
}

export function isVaultSessionUnlocked() {
  return vaultUnlocked
}

export function unlockVaultSession(passcode: string): boolean {
  if (passcode !== getVaultPasscode()) return false
  vaultUnlocked.value = true
  try {
    sessionStorage.setItem(KEY_SESSION, 'true')
  } catch {
    // ignore
  }
  void fetchPublishedVaultLinks()
  return true
}

export function lockVaultSession(): void {
  vaultUnlocked.value = false
  try {
    sessionStorage.removeItem(KEY_SESSION)
  } catch {
    // ignore
  }
}

export const mergedVaultLinks = computed(() => {
  const hiddenSet = new Set(hiddenIds.value)
  const seenIds = new Set<string>()
  const seenUrls = new Set<string>()
  const result: VaultLinkItem[] = []

  for (const item of [...localLinks.value, ...publishedLinks.value]) {
    const normUrl = item.url.trim().replace(/\/+$/, '').toLowerCase()
    if (
      hiddenSet.has(item.id) ||
      seenIds.has(item.id) ||
      seenUrls.has(normUrl)
    ) {
      continue
    }
    seenIds.add(item.id)
    seenUrls.add(normUrl)
    result.push(item)
  }

  return result.sort(
    (a, b) => Number(Boolean(b.isStarred)) - Number(Boolean(a.isStarred))
  )
})

export function addVaultLinkItem(item: VaultLinkItem): void {
  localLinks.value = [item, ...localLinks.value]
  safeWriteJson(KEY_LINKS, localLinks.value)
}

export function addBulkVaultLinks(items: VaultLinkItem[]): void {
  localLinks.value = [...items, ...localLinks.value]
  safeWriteJson(KEY_LINKS, localLinks.value)
}

export function toggleStarVaultLink(item: VaultLinkItem): void {
  const exists = localLinks.value.some((l) => l.id === item.id)
  localLinks.value = exists
    ? localLinks.value.map((l) =>
        l.id === item.id ? { ...l, isStarred: !l.isStarred } : l
      )
    : [{ ...item, isStarred: !item.isStarred }, ...localLinks.value]
  safeWriteJson(KEY_LINKS, localLinks.value)
}

export function removeVaultLinkItem(item: VaultLinkItem): void {
  localLinks.value = localLinks.value.filter((l) => l.id !== item.id)
  safeWriteJson(KEY_LINKS, localLinks.value)
  if (
    publishedLinks.value.some((l) => l.id === item.id) &&
    !hiddenIds.value.includes(item.id)
  ) {
    hiddenIds.value = [...hiddenIds.value, item.id]
    safeWriteJson(KEY_HIDDEN_IDS, hiddenIds.value)
  }
}

export function replaceVaultLinks(links: VaultLinkItem[]): void {
  localLinks.value = links
  safeWriteJson(KEY_LINKS, links)
}

function utf8ToBase64(text: string): string {
  const bytes = new TextEncoder().encode(text)
  let binary = ''
  for (const b of bytes) {
    binary += String.fromCharCode(b)
  }
  return btoa(binary)
}

export async function publishFmhyVaultToGitHub(
  repoSlug: string,
  token: string,
  links: VaultLinkItem[]
): Promise<{ commitUrl: string }> {
  const cleanRepo = repoSlug
    .trim()
    .replace(/^https?:\/\/github\.com\//i, '')
    .replace(/\.git$/, '')
  if (!cleanRepo.includes('/')) {
    throw new Error('Repository must be in owner/repo format.')
  }
  if (!token.trim()) {
    throw new Error('GitHub PAT is required to commit vaultLinks.json.')
  }

  const apiUrl = `https://api.github.com/repos/${cleanRepo}/contents/docs/public/data/vaultLinks.json`
  const headers: Record<string, string> = {
    Accept: 'application/vnd.github.v3+json',
    Authorization: `Bearer ${token.trim()}`,
    'Content-Type': 'application/json'
  }

  let existingSha: string | undefined
  const getRes = await fetch(apiUrl, { headers, cache: 'no-cache' })
  if (getRes.ok) {
    const existing = await getRes.json()
    existingSha = existing.sha
  } else if (getRes.status !== 404) {
    throw new Error(`GitHub lookup failed (${getRes.status})`)
  }

  const payload: VaultManifest = {
    version: 1,
    updatedAt: new Date().toISOString(),
    links
  }

  const putRes = await fetch(apiUrl, {
    method: 'PUT',
    headers,
    body: JSON.stringify({
      message: `chore(vault): update hidden 18+ vault links (${links.length})`,
      content: utf8ToBase64(`${JSON.stringify(payload, null, 2)}\n`),
      ...(existingSha ? { sha: existingSha } : {})
    })
  })

  if (!putRes.ok) {
    const err = await putRes.json().catch(() => ({}))
    throw new Error(err.message || `GitHub commit failed (${putRes.status})`)
  }

  const result = await putRes.json()
  return {
    commitUrl: result?.commit?.html_url || `https://github.com/${cleanRepo}`
  }
}
