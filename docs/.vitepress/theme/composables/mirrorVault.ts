import type {
  MirrorAppearanceSettings,
  MirrorProfile
} from './mirrorAppearance'
import { ref } from 'vue'
import {
  APPEARANCE_STORAGE_KEY,
  applyMirrorCustomizations,
  customProfiles,
  loadAppearanceSettings,
  PROFILES_STORAGE_KEY
} from './mirrorAppearance'

export interface PinnedLink {
  url: string
  title: string
  page: string
  section: string
  addedAt: string
}

export interface CustomLink {
  id: string
  title: string
  url: string
  category: string
  note?: string
  addedAt: string
}

export interface EncryptedNote {
  id: string
  title: string
  salt: string
  iv: string
  ciphertext: string
  createdAt: string
  updatedAt: string
}

export interface StartpageBookmark {
  name: string
  chord: string
  url: string
  icon?: string
  color?: string
  isCustom?: boolean
  customSvg?: string
}

export interface VaultExportPayload {
  version: 1
  exportedAt: string
  pinnedLinks: PinnedLink[]
  customLinks: CustomLink[]
  encryptedNotes: EncryptedNote[]
  startpageBookmarks: StartpageBookmark[]
  visitedUrls?: Record<string, string>
  linkNotes?: Record<string, string>
  customProfiles?: MirrorProfile[]
  appearance?: MirrorAppearanceSettings
}

export interface GistSyncConfig {
  gistId: string
  token: string
  lastSyncedAt?: string
}

const PINNED_LINKS_KEY = 'fmhy-mirror-pinned-links'
const CUSTOM_LINKS_KEY = 'fmhy-mirror-custom-links'
const ENCRYPTED_NOTES_KEY = 'fmhy-mirror-encrypted-notes'
const STARTPAGE_BOOKMARKS_KEY = 'customBookmarks'
const VISITED_URLS_KEY = 'fmhy-mirror-visited-v1'
const LINK_NOTES_KEY = 'fmhy-mirror-link-notes-v1'
const GIST_CONFIG_KEY = 'fmhy-mirror-gist-config'
const GIST_FILENAME = 'fmhy-mirror-vault.json'
const PBKDF2_ITERATIONS = 120_000

const TRACKING_QUERY_PARAMS = new Set([
  'fbclid',
  'gclid',
  'gbraid',
  'wbraid',
  'mc_cid',
  'mc_eid',
  'igshid',
  'si',
  'ref',
  'ref_src'
])

export const pinnedLinks = ref<PinnedLink[]>([])
export const customLinks = ref<CustomLink[]>([])
export const encryptedNotes = ref<EncryptedNote[]>([])
export const startpageBookmarks = ref<StartpageBookmark[]>([])
export const visitedUrls = ref<Record<string, string>>({})
export const linkNotes = ref<Record<string, string>>({})
export const hideVisitedLinks = ref(false)
export const isVaultReady = ref(false)

const inBrowser = typeof window !== 'undefined'

export function isSafeUrl(raw: string): boolean {
  const trimmed = raw.trim()
  if (!trimmed) return false
  if (trimmed.startsWith('/')) return !trimmed.startsWith('//')
  try {
    const parsed = new URL(trimmed)
    return parsed.protocol === 'https:' || parsed.protocol === 'http:'
  } catch {
    return false
  }
}

export function normalizeUrlKey(raw: string): string {
  const trimmed = raw.trim()
  try {
    const parsed = new URL(trimmed)
    parsed.hash = ''
    if (parsed.pathname !== '/') {
      parsed.pathname = parsed.pathname.replace(/\/+$/, '') || '/'
    }
    return parsed.toString()
  } catch {
    return trimmed
  }
}

export function stripTrackingParams(raw: string): string {
  const trimmed = raw.trim()
  try {
    const parsed = new URL(trimmed)
    for (const key of [...parsed.searchParams.keys()]) {
      if (
        key.toLowerCase().startsWith('utm_') ||
        TRACKING_QUERY_PARAMS.has(key.toLowerCase())
      ) {
        parsed.searchParams.delete(key)
      }
    }
    return parsed.toString()
  } catch {
    return trimmed
  }
}

function readJson<T>(key: string, fallback: T): T {
  if (!inBrowser) return fallback
  try {
    const raw = localStorage.getItem(key)
    if (!raw) return fallback
    return JSON.parse(raw) as T
  } catch {
    return fallback
  }
}

function writeJson(key: string, value: unknown) {
  if (!inBrowser) return
  try {
    localStorage.setItem(key, JSON.stringify(value))
  } catch {
    // Ignore quota failures cleanly
  }
}

export function loadVault(force = false) {
  if (!inBrowser || (isVaultReady.value && !force)) return
  pinnedLinks.value = readJson<PinnedLink[]>(PINNED_LINKS_KEY, []).filter(
    (item) => item && typeof item.url === 'string' && isSafeUrl(item.url)
  )
  customLinks.value = readJson<CustomLink[]>(CUSTOM_LINKS_KEY, []).filter(
    (item) => item && typeof item.url === 'string' && isSafeUrl(item.url)
  )
  encryptedNotes.value = readJson<EncryptedNote[]>(
    ENCRYPTED_NOTES_KEY,
    []
  ).filter((item) => item && typeof item.ciphertext === 'string')
  startpageBookmarks.value = readJson<StartpageBookmark[]>(
    STARTPAGE_BOOKMARKS_KEY,
    []
  ).filter(
    (item) => item && typeof item.url === 'string' && isSafeUrl(item.url)
  )
  visitedUrls.value = readJson<Record<string, string>>(VISITED_URLS_KEY, {})
  linkNotes.value = readJson<Record<string, string>>(LINK_NOTES_KEY, {})
  isVaultReady.value = true
}

function persistVault() {
  writeJson(PINNED_LINKS_KEY, pinnedLinks.value)
  writeJson(CUSTOM_LINKS_KEY, customLinks.value)
  writeJson(ENCRYPTED_NOTES_KEY, encryptedNotes.value)
  writeJson(STARTPAGE_BOOKMARKS_KEY, startpageBookmarks.value)
  writeJson(VISITED_URLS_KEY, visitedUrls.value)
  writeJson(LINK_NOTES_KEY, linkNotes.value)
}

export function isVisitedUrl(url: string): boolean {
  loadVault()
  return Boolean(visitedUrls.value[normalizeUrlKey(url)])
}

export function markVisitedUrl(url: string) {
  loadVault()
  const key = normalizeUrlKey(url)
  if (visitedUrls.value[key]) return
  visitedUrls.value = {
    ...visitedUrls.value,
    [key]: new Date().toISOString()
  }
  writeJson(VISITED_URLS_KEY, visitedUrls.value)
}

export function toggleVisitedUrl(url: string): boolean {
  loadVault()
  const key = normalizeUrlKey(url)
  if (visitedUrls.value[key]) {
    const next = { ...visitedUrls.value }
    delete next[key]
    visitedUrls.value = next
    writeJson(VISITED_URLS_KEY, visitedUrls.value)
    return false
  }
  visitedUrls.value = {
    ...visitedUrls.value,
    [key]: new Date().toISOString()
  }
  writeJson(VISITED_URLS_KEY, visitedUrls.value)
  return true
}

export function clearVisitedUrls() {
  visitedUrls.value = {}
  writeJson(VISITED_URLS_KEY, visitedUrls.value)
}

export function getLinkNote(url: string): string {
  loadVault()
  return linkNotes.value[normalizeUrlKey(url)] || ''
}

export function setLinkNote(url: string, note: string) {
  loadVault()
  const key = normalizeUrlKey(url)
  const clean = note.trim().slice(0, 180)
  const next = { ...linkNotes.value }
  if (!clean) {
    delete next[key]
  } else {
    next[key] = clean
  }
  linkNotes.value = next
  writeJson(LINK_NOTES_KEY, linkNotes.value)
}

export function isPinnedUrl(url: string): boolean {
  loadVault()
  const target = normalizeUrlKey(url)
  return pinnedLinks.value.some((item) => normalizeUrlKey(item.url) === target)
}

export function togglePinLink(entry: {
  url: string
  title: string
  page: string
  section: string
}): boolean {
  loadVault()
  if (!isSafeUrl(entry.url)) return false
  const target = normalizeUrlKey(entry.url)
  const idx = pinnedLinks.value.findIndex(
    (item) => normalizeUrlKey(item.url) === target
  )
  if (idx >= 0) {
    pinnedLinks.value.splice(idx, 1)
    writeJson(PINNED_LINKS_KEY, pinnedLinks.value)
    return false
  }
  pinnedLinks.value.unshift({
    url: entry.url.trim(),
    title: entry.title.trim() || entry.url.trim(),
    page: entry.page.trim() || '/',
    section: entry.section.trim() || 'General',
    addedAt: new Date().toISOString()
  })
  writeJson(PINNED_LINKS_KEY, pinnedLinks.value)
  return true
}

export function removePinnedUrl(url: string) {
  loadVault()
  const target = normalizeUrlKey(url)
  pinnedLinks.value = pinnedLinks.value.filter(
    (item) => normalizeUrlKey(item.url) !== target
  )
  writeJson(PINNED_LINKS_KEY, pinnedLinks.value)
}

export function addCustomLink(entry: {
  title: string
  url: string
  category?: string
  note?: string
}): boolean {
  loadVault()
  if (!isSafeUrl(entry.url)) return false
  const id =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
  customLinks.value.unshift({
    id,
    title: entry.title.trim() || entry.url.trim(),
    url: entry.url.trim(),
    category: (entry.category ?? 'Personal').trim() || 'Personal',
    note: entry.note?.trim() || undefined,
    addedAt: new Date().toISOString()
  })
  writeJson(CUSTOM_LINKS_KEY, customLinks.value)
  return true
}

export function removeCustomLink(id: string) {
  loadVault()
  customLinks.value = customLinks.value.filter((item) => item.id !== id)
  writeJson(CUSTOM_LINKS_KEY, customLinks.value)
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = ''
  const chunkSize = 0x8000
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize))
  }
  return btoa(binary)
}

function base64ToBytes(b64: string): Uint8Array {
  const binary = atob(b64)
  const out = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i++) {
    out[i] = binary.charCodeAt(i)
  }
  return out
}

function toBase64Url(bytes: Uint8Array): string {
  return bytesToBase64(bytes)
    .replaceAll('+', '-')
    .replaceAll('/', '_')
    .replace(/=+$/, '')
}

function fromBase64Url(token: string): Uint8Array {
  const padded = token.replaceAll('-', '+').replaceAll('_', '/')
  const padLen = (4 - (padded.length % 4)) % 4
  return base64ToBytes(padded + '='.repeat(padLen))
}

async function deriveAesKey(
  passphrase: string,
  salt: Uint8Array,
  usage: KeyUsage[]
): Promise<CryptoKey> {
  if (!inBrowser || !window.crypto?.subtle) {
    throw new Error('WebCrypto AES-GCM requires a secure HTTPS browser context')
  }
  const enc = new TextEncoder()
  const keyMaterial = await window.crypto.subtle.importKey(
    'raw',
    enc.encode(passphrase),
    'PBKDF2',
    false,
    ['deriveKey']
  )
  return window.crypto.subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: salt as BufferSource,
      iterations: PBKDF2_ITERATIONS,
      hash: 'SHA-256'
    },
    keyMaterial,
    { name: 'AES-GCM', length: 256 },
    false,
    usage
  )
}

export async function createEncryptedNote(
  title: string,
  plaintext: string,
  passphrase: string
): Promise<EncryptedNote> {
  loadVault()
  if (!passphrase) throw new Error('Passphrase is required')
  const salt = window.crypto.getRandomValues(new Uint8Array(16))
  const iv = window.crypto.getRandomValues(new Uint8Array(12))
  const key = await deriveAesKey(passphrase, salt, ['encrypt'])
  const encrypted = await window.crypto.subtle.encrypt(
    { name: 'AES-GCM', iv: iv as BufferSource },
    key,
    new TextEncoder().encode(plaintext)
  )
  const now = new Date().toISOString()
  const note: EncryptedNote = {
    id:
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID()
        : `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    title: title.trim() || 'Untitled Note',
    salt: bytesToBase64(salt),
    iv: bytesToBase64(iv),
    ciphertext: bytesToBase64(new Uint8Array(encrypted)),
    createdAt: now,
    updatedAt: now
  }
  encryptedNotes.value.unshift(note)
  writeJson(ENCRYPTED_NOTES_KEY, encryptedNotes.value)
  return note
}

export async function decryptEncryptedNote(
  note: EncryptedNote,
  passphrase: string
): Promise<string> {
  if (!passphrase) throw new Error('Passphrase is required')
  const salt = base64ToBytes(note.salt)
  const iv = base64ToBytes(note.iv)
  const ciphertext = base64ToBytes(note.ciphertext)
  const key = await deriveAesKey(passphrase, salt, ['decrypt'])
  const decrypted = await window.crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: iv as BufferSource },
    key,
    ciphertext as BufferSource
  )
  return new TextDecoder().decode(decrypted)
}

export function deleteEncryptedNote(id: string) {
  loadVault()
  encryptedNotes.value = encryptedNotes.value.filter((item) => item.id !== id)
  writeJson(ENCRYPTED_NOTES_KEY, encryptedNotes.value)
}

export function exportVaultPayload(): VaultExportPayload {
  loadVault(true)
  loadAppearanceSettings(true)
  const storedAppearance = readJson<MirrorAppearanceSettings | undefined>(
    APPEARANCE_STORAGE_KEY,
    undefined
  )
  return {
    version: 1,
    exportedAt: new Date().toISOString(),
    pinnedLinks: pinnedLinks.value,
    customLinks: customLinks.value,
    encryptedNotes: encryptedNotes.value,
    startpageBookmarks: startpageBookmarks.value,
    visitedUrls: visitedUrls.value,
    linkNotes: linkNotes.value,
    customProfiles: customProfiles.value,
    ...(storedAppearance ? { appearance: storedAppearance } : {})
  }
}

export function exportCompactSharePayload(): VaultExportPayload {
  const full = exportVaultPayload()
  if (
    full.appearance?.customWallpaperUrl &&
    full.appearance.customWallpaperUrl.startsWith('data:image/')
  ) {
    return {
      ...full,
      appearance: { ...full.appearance, customWallpaperUrl: '' }
    }
  }
  return full
}

export function encodeSyncToken(payload: VaultExportPayload): string {
  const bytes = new TextEncoder().encode(JSON.stringify(payload))
  return `v1.${toBase64Url(bytes)}`
}

export function decodeSyncToken(rawToken: string): VaultExportPayload {
  const trimmed = rawToken.trim()
  const jsonText = trimmed.startsWith('v1.')
    ? new TextDecoder().decode(fromBase64Url(trimmed.slice(3)))
    : trimmed
  const parsed = JSON.parse(jsonText) as Partial<VaultExportPayload>
  if (!parsed || typeof parsed !== 'object') {
    throw new Error('Invalid vault sync payload')
  }
  const sanitizeArray = <T>(val: unknown): T[] =>
    Array.isArray(val) ? (val as T[]) : []

  return {
    version: 1,
    exportedAt:
      typeof parsed.exportedAt === 'string'
        ? parsed.exportedAt
        : new Date().toISOString(),
    pinnedLinks: sanitizeArray<PinnedLink>(parsed.pinnedLinks).filter(
      (item) => item && typeof item.url === 'string' && isSafeUrl(item.url)
    ),
    customLinks: sanitizeArray<CustomLink>(parsed.customLinks).filter(
      (item) => item && typeof item.url === 'string' && isSafeUrl(item.url)
    ),
    encryptedNotes: sanitizeArray<EncryptedNote>(parsed.encryptedNotes).filter(
      (item) =>
        item &&
        typeof item.ciphertext === 'string' &&
        typeof item.salt === 'string' &&
        typeof item.iv === 'string'
    ),
    startpageBookmarks: sanitizeArray<StartpageBookmark>(
      parsed.startpageBookmarks
    ).filter(
      (item) => item && typeof item.url === 'string' && isSafeUrl(item.url)
    ),
    ...(parsed.visitedUrls && typeof parsed.visitedUrls === 'object'
      ? { visitedUrls: parsed.visitedUrls }
      : {}),
    ...(parsed.linkNotes && typeof parsed.linkNotes === 'object'
      ? { linkNotes: parsed.linkNotes }
      : {}),
    ...(Array.isArray(parsed.customProfiles)
      ? { customProfiles: parsed.customProfiles }
      : {}),
    ...(parsed.appearance && typeof parsed.appearance === 'object'
      ? { appearance: parsed.appearance }
      : {})
  }
}

export function applyVaultPayload(
  payload: VaultExportPayload,
  mode: 'merge' | 'replace' = 'merge'
) {
  loadVault()
  if (payload.appearance && typeof payload.appearance === 'object') {
    writeJson(APPEARANCE_STORAGE_KEY, payload.appearance)
    loadAppearanceSettings(true)
    applyMirrorCustomizations()
  }
  if (Array.isArray(payload.customProfiles)) {
    const merged =
      mode === 'replace'
        ? payload.customProfiles
        : [
            ...customProfiles.value,
            ...payload.customProfiles.filter(
              (np) => !customProfiles.value.some((ep) => ep.id === np.id)
            )
          ]
    customProfiles.value = merged.slice(0, 8)
    writeJson(PROFILES_STORAGE_KEY, customProfiles.value)
  }
  if (mode === 'replace') {
    pinnedLinks.value = [...payload.pinnedLinks]
    customLinks.value = [...payload.customLinks]
    encryptedNotes.value = [...payload.encryptedNotes]
    startpageBookmarks.value = [...payload.startpageBookmarks]
    visitedUrls.value = { ...(payload.visitedUrls ?? {}) }
    linkNotes.value = { ...(payload.linkNotes ?? {}) }
    persistVault()
    return
  }
  if (payload.visitedUrls && typeof payload.visitedUrls === 'object') {
    visitedUrls.value = { ...visitedUrls.value, ...payload.visitedUrls }
  }
  if (payload.linkNotes && typeof payload.linkNotes === 'object') {
    linkNotes.value = { ...linkNotes.value, ...payload.linkNotes }
  }

  const seenPinned = new Set(
    pinnedLinks.value.map((item) => normalizeUrlKey(item.url))
  )
  for (const item of payload.pinnedLinks) {
    const key = normalizeUrlKey(item.url)
    if (!seenPinned.has(key)) {
      seenPinned.add(key)
      pinnedLinks.value.push(item)
    }
  }

  const seenCustom = new Set(
    customLinks.value.map((item) => normalizeUrlKey(item.url))
  )
  for (const item of payload.customLinks) {
    const key = normalizeUrlKey(item.url)
    if (!seenCustom.has(key)) {
      seenCustom.add(key)
      customLinks.value.push(item)
    }
  }

  const seenNotes = new Set(encryptedNotes.value.map((item) => item.id))
  for (const note of payload.encryptedNotes) {
    if (!seenNotes.has(note.id)) {
      seenNotes.add(note.id)
      encryptedNotes.value.push(note)
    }
  }

  const seenChords = new Set(
    startpageBookmarks.value.map((item) => item.chord.toUpperCase())
  )
  for (const bm of payload.startpageBookmarks) {
    const chord = bm.chord.toUpperCase()
    if (!seenChords.has(chord)) {
      seenChords.add(chord)
      startpageBookmarks.value.push(bm)
    }
  }

  persistVault()
}

export function loadGistConfig(): GistSyncConfig {
  return readJson<GistSyncConfig>(GIST_CONFIG_KEY, {
    gistId: '',
    token: ''
  })
}

export function saveGistConfig(config: GistSyncConfig) {
  writeJson(GIST_CONFIG_KEY, config)
}

export async function pushVaultToGist(
  config: GistSyncConfig
): Promise<GistSyncConfig> {
  if (!config.token.trim()) {
    throw new Error('GitHub Personal Access Token (gist scope) is required')
  }
  const payload = exportVaultPayload()
  const content = JSON.stringify(payload, null, 2)
  const hasId = Boolean(config.gistId.trim())
  const endpoint = hasId
    ? `https://api.github.com/gists/${encodeURIComponent(config.gistId.trim())}`
    : 'https://api.github.com/gists'

  const response = await fetch(endpoint, {
    method: hasId ? 'PATCH' : 'POST',
    headers: {
      Accept: 'application/vnd.github+json',
      Authorization: `Bearer ${config.token.trim()}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      description: 'FMHY Mirror Personal Vault Sync',
      ...(hasId ? {} : { public: false }),
      files: {
        [GIST_FILENAME]: { content }
      }
    })
  })

  if (!response.ok) {
    const msg = await response.text()
    throw new Error(`GitHub Gist sync failed (${response.status}): ${msg}`)
  }

  const data = (await response.json()) as { id: string }
  const updated: GistSyncConfig = {
    gistId: data.id || config.gistId.trim(),
    token: config.token.trim(),
    lastSyncedAt: new Date().toISOString()
  }
  saveGistConfig(updated)
  return updated
}

export async function pullVaultFromGist(
  config: GistSyncConfig,
  mode: 'merge' | 'replace' = 'merge'
): Promise<{ config: GistSyncConfig; payload: VaultExportPayload }> {
  if (!config.gistId.trim()) {
    throw new Error('GitHub Gist ID is required')
  }
  const headers: Record<string, string> = {
    Accept: 'application/vnd.github+json'
  }
  if (config.token.trim()) {
    headers.Authorization = `Bearer ${config.token.trim()}`
  }

  const response = await fetch(
    `https://api.github.com/gists/${encodeURIComponent(config.gistId.trim())}`,
    { headers }
  )
  if (!response.ok) {
    const msg = await response.text()
    throw new Error(`Failed to fetch Gist (${response.status}): ${msg}`)
  }

  const data = (await response.json()) as {
    files?: Record<string, { content?: string }>
  }
  const fileContent = data.files?.[GIST_FILENAME]?.content
  if (!fileContent) {
    throw new Error(`File "${GIST_FILENAME}" not found inside Gist`)
  }

  const payload = decodeSyncToken(fileContent)
  applyVaultPayload(payload, mode)
  const updated: GistSyncConfig = {
    ...config,
    lastSyncedAt: new Date().toISOString()
  }
  saveGistConfig(updated)
  return { config: updated, payload }
}
