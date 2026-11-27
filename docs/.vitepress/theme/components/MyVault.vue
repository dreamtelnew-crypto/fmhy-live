<script setup lang="ts">
import type { VaultExportPayload } from '../composables/mirrorVault'
import { withBase } from 'vitepress'
import { computed, onMounted, ref } from 'vue'
import {
  copyTextToClipboard,
  getAlternateMirrorInfo,
  offlineProgress,
  warmOfflineCorePages,
  waybackSnapshotUrl
} from '../composables/mirrorLinkHealth'
import {
  addCustomLink,
  applyVaultPayload,
  clearVisitedUrls,
  createEncryptedNote,
  customLinks,
  decodeSyncToken,
  decryptEncryptedNote,
  deleteEncryptedNote,
  encodeSyncToken,
  encryptedNotes,
  exportCompactSharePayload,
  exportVaultPayload,
  loadGistConfig,
  loadVault,
  pinnedLinks,
  pullVaultFromGist,
  pushVaultToGist,
  removeCustomLink,
  removePinnedUrl,
  saveGistConfig,
  startpageBookmarks,
  visitedUrls
} from '../composables/mirrorVault'
import { generateQrSvg } from '../utils/mirrorQr'

type TabId = 'pinned' | 'custom' | 'notes' | 'sync'

const activeTab = ref<TabId>('pinned')
const searchQuery = ref('')
const statusMessage = ref('')
const errorMessage = ref('')

// Custom link form
const newLinkTitle = ref('')
const newLinkUrl = ref('')
const newLinkCategory = ref('Personal')
const newLinkNote = ref('')

// Encrypted notes state
const newNoteTitle = ref('')
const newNoteBody = ref('')
const newNotePass = ref('')
const notePassInputs = ref<Record<string, string>>({})
const unlockedNotes = ref<Record<string, string>>({})

// Cross-device sync state
const pendingSyncPayload = ref<VaultExportPayload | null>(null)
const syncTokenInput = ref('')
const gistIdInput = ref('')
const gistTokenInput = ref('')
const gistLastSync = ref('')
const gistBusy = ref(false)
const canNativeShare = ref(false)

const setFlash = (ok: string, err = '') => {
  statusMessage.value = ok
  errorMessage.value = err
  if (ok) {
    setTimeout(() => {
      if (statusMessage.value === ok) statusMessage.value = ''
    }, 3500)
  }
}

const filteredPinned = computed(() => {
  const q = searchQuery.value.trim().toLowerCase()
  if (!q) return pinnedLinks.value
  return pinnedLinks.value.filter(
    (item) =>
      item.title.toLowerCase().includes(q) ||
      item.url.toLowerCase().includes(q) ||
      item.section.toLowerCase().includes(q) ||
      item.page.toLowerCase().includes(q)
  )
})

const filteredCustom = computed(() => {
  const q = searchQuery.value.trim().toLowerCase()
  if (!q) return customLinks.value
  return customLinks.value.filter(
    (item) =>
      item.title.toLowerCase().includes(q) ||
      item.url.toLowerCase().includes(q) ||
      item.category.toLowerCase().includes(q)
  )
})

function inspectIncomingSyncFromUrl() {
  if (typeof window === 'undefined') return
  const hashMatch = window.location.hash.match(/sync=([^&]+)/)
  const queryToken = new URLSearchParams(window.location.search).get('sync')
  const raw = hashMatch?.[1]
    ? decodeURIComponent(hashMatch[1])
    : queryToken || ''
  if (!raw) return
  try {
    pendingSyncPayload.value = decodeSyncToken(raw)
    activeTab.value = 'sync'
    window.history.replaceState(null, '', window.location.pathname)
  } catch {
    setFlash('', 'Incoming sync link payload could not be decoded.')
  }
}

onMounted(() => {
  loadVault(true)
  const gist = loadGistConfig()
  gistIdInput.value = gist.gistId
  gistTokenInput.value = gist.token
  gistLastSync.value = gist.lastSyncedAt || ''
  canNativeShare.value =
    typeof navigator !== 'undefined' && typeof navigator.share === 'function'
  inspectIncomingSyncFromUrl()
})

const handleAddCustomLink = () => {
  const ok = addCustomLink({
    title: newLinkTitle.value,
    url: newLinkUrl.value,
    category: newLinkCategory.value,
    note: newLinkNote.value
  })
  if (!ok) {
    setFlash('', 'Please enter a valid http(s) or relative / URL.')
    return
  }
  newLinkTitle.value = ''
  newLinkUrl.value = ''
  newLinkNote.value = ''
  setFlash('Saved link to My Vault.')
}

const handleSaveEncryptedNote = async () => {
  try {
    if (!newNoteBody.value.trim() || !newNotePass.value) {
      setFlash('', 'Note body and passphrase are both required.')
      return
    }
    await createEncryptedNote(
      newNoteTitle.value,
      newNoteBody.value,
      newNotePass.value
    )
    newNoteTitle.value = ''
    newNoteBody.value = ''
    newNotePass.value = ''
    setFlash('Note encrypted with AES-256-GCM and stored locally.')
  } catch (err) {
    setFlash('', err instanceof Error ? err.message : 'Encryption failed.')
  }
}

const handleUnlockNote = async (id: string) => {
  const note = encryptedNotes.value.find((item) => item.id === id)
  if (!note) return
  try {
    const plain = await decryptEncryptedNote(
      note,
      notePassInputs.value[id] || ''
    )
    unlockedNotes.value[id] = plain
    setFlash('')
  } catch {
    setFlash('', 'Incorrect passphrase for this note.')
  }
}

const lockNote = (id: string) => {
  delete unlockedNotes.value[id]
  delete notePassInputs.value[id]
}

const confirmPendingSync = (mode: 'merge' | 'replace') => {
  if (!pendingSyncPayload.value) return
  applyVaultPayload(pendingSyncPayload.value, mode)
  pendingSyncPayload.value = null
  setFlash(
    mode === 'merge'
      ? 'Merged incoming vault items into this device.'
      : 'Replaced local vault with incoming backup.'
  )
}

const buildShareUrl = () => {
  const token = encodeSyncToken(exportCompactSharePayload())
  const base = `${window.location.origin}${withBase('/my-vault')}`
  return `${base}#sync=${encodeURIComponent(token)}`
}

const vaultQrInfo = computed(() => {
  if (typeof window === 'undefined' || activeTab.value !== 'sync') {
    return { uri: '', tooLarge: false, length: 0 }
  }
  const url = buildShareUrl()
  const svg = generateQrSvg(url)
  return {
    uri: svg
      ? `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`
      : '',
    tooLarge: !svg,
    length: url.length
  }
})

const alternateMirror = computed(() => getAlternateMirrorInfo())
const visitedCount = computed(() => Object.keys(visitedUrls.value).length)

const copyShareUrl = async () => {
  const url = buildShareUrl()
  const ok = await copyTextToClipboard(url)
  setFlash(
    ok ? 'Copied 1-tap sync link! Open it on your mobile device.' : '',
    ok ? '' : 'Clipboard permission denied.'
  )
}

const nativeShareSync = async () => {
  try {
    const url = buildShareUrl()
    await navigator.share({
      title: 'FMHY Mirror Vault Sync',
      text: 'Open on your other device to sync pinned links & bookmarks:',
      url
    })
  } catch {
    // User dismissed native share sheet
  }
}

const copyJsonExport = async () => {
  const json = JSON.stringify(exportVaultPayload(), null, 2)
  const ok = await copyTextToClipboard(json)
  setFlash(
    ok ? 'Copied vault JSON to clipboard.' : '',
    ok ? '' : 'Copy failed.'
  )
}

const downloadJsonExport = () => {
  const json = JSON.stringify(exportVaultPayload(), null, 2)
  const blob = new Blob([json], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `fmhy-vault-${new Date().toISOString().slice(0, 10)}.json`
  a.click()
  URL.revokeObjectURL(url)
}

const importFromText = (mode: 'merge' | 'replace') => {
  try {
    if (!syncTokenInput.value.trim()) {
      setFlash('', 'Paste a JSON backup or v1 sync token first.')
      return
    }
    const payload = decodeSyncToken(syncTokenInput.value)
    applyVaultPayload(payload, mode)
    syncTokenInput.value = ''
    setFlash(
      `Imported ${payload.pinnedLinks.length} pinned + ${payload.customLinks.length} custom links.`
    )
  } catch (err) {
    setFlash('', err instanceof Error ? err.message : 'Invalid backup format.')
  }
}

const handleFileUpload = async (e: Event) => {
  const input = e.target as HTMLInputElement
  const file = input.files?.[0]
  if (!file) return
  try {
    syncTokenInput.value = await file.text()
    importFromText('merge')
  } catch {
    setFlash('', 'Failed to read uploaded JSON file.')
  } finally {
    input.value = ''
  }
}

const handleGistPush = async () => {
  gistBusy.value = true
  try {
    const updated = await pushVaultToGist({
      gistId: gistIdInput.value,
      token: gistTokenInput.value
    })
    gistIdInput.value = updated.gistId
    gistLastSync.value = updated.lastSyncedAt || ''
    setFlash(`Pushed vault to GitHub Gist (${updated.gistId.slice(0, 8)}…).`)
  } catch (err) {
    setFlash('', err instanceof Error ? err.message : 'Gist push failed.')
  } finally {
    gistBusy.value = false
  }
}

const handleGistPull = async () => {
  gistBusy.value = true
  try {
    saveGistConfig({
      gistId: gistIdInput.value,
      token: gistTokenInput.value
    })
    const { config, payload } = await pullVaultFromGist(
      { gistId: gistIdInput.value, token: gistTokenInput.value },
      'merge'
    )
    gistLastSync.value = config.lastSyncedAt || ''
    setFlash(
      `Synced Gist: +${payload.pinnedLinks.length} pinned, +${payload.customLinks.length} custom.`
    )
  } catch (err) {
    setFlash('', err instanceof Error ? err.message : 'Gist pull failed.')
  } finally {
    gistBusy.value = false
  }
}
</script>

<template>
  <div class="vault-root">
    <div class="vault-hero-stats">
      <div class="vault-stat-card">
        <span class="vault-stat-num">{{ pinnedLinks.length }}</span>
        <span class="vault-stat-label">Pinned Links</span>
      </div>
      <div class="vault-stat-card">
        <span class="vault-stat-num">{{ customLinks.length }}</span>
        <span class="vault-stat-label">My Links</span>
      </div>
      <div class="vault-stat-card">
        <span class="vault-stat-num">{{ startpageBookmarks.length }}</span>
        <span class="vault-stat-label">Startpage Shortcuts</span>
      </div>
      <div class="vault-stat-card">
        <span class="vault-stat-num">{{ encryptedNotes.length }}</span>
        <span class="vault-stat-label">Encrypted Notes</span>
      </div>
    </div>

    <div v-if="pendingSyncPayload" class="vault-banner">
      <div>
        <strong>Incoming Cross-Device Sync Detected:</strong>
        {{ pendingSyncPayload.pinnedLinks.length }} pinned links,
        {{ pendingSyncPayload.customLinks.length }} custom links,
        {{ pendingSyncPayload.startpageBookmarks.length }} bookmarks,
        {{ pendingSyncPayload.encryptedNotes.length }} encrypted notes.
      </div>
      <div class="vault-btn-row">
        <button
          type="button"
          class="vault-btn primary"
          @click="confirmPendingSync('merge')"
        >
          Merge Into Device
        </button>
        <button
          type="button"
          class="vault-btn"
          @click="confirmPendingSync('replace')"
        >
          Replace Local Vault
        </button>
        <button
          type="button"
          class="vault-btn ghost"
          @click="pendingSyncPayload = null"
        >
          Dismiss
        </button>
      </div>
    </div>

    <div v-if="statusMessage" class="vault-flash ok">{{ statusMessage }}</div>
    <div v-if="errorMessage" class="vault-flash err">{{ errorMessage }}</div>

    <div class="vault-tabs" role="tablist">
      <button
        type="button"
        class="vault-tab"
        :class="{ active: activeTab === 'pinned' }"
        @click="activeTab = 'pinned'"
      >
        ★ Pinned ({{ pinnedLinks.length }})
      </button>
      <button
        type="button"
        class="vault-tab"
        :class="{ active: activeTab === 'custom' }"
        @click="activeTab = 'custom'"
      >
        🔗 My Links ({{ customLinks.length }})
      </button>
      <button
        type="button"
        class="vault-tab"
        :class="{ active: activeTab === 'notes' }"
        @click="activeTab = 'notes'"
      >
        🔒 Encrypted Notes ({{ encryptedNotes.length }})
      </button>
      <button
        type="button"
        class="vault-tab"
        :class="{ active: activeTab === 'sync' }"
        @click="activeTab = 'sync'"
      >
        📲 Sync &amp; Offline
      </button>
    </div>

    <!-- Tab 1: Pinned FMHY Links -->
    <section v-if="activeTab === 'pinned'" class="vault-section">
      <div class="vault-toolbar">
        <input
          v-model="searchQuery"
          type="search"
          class="vault-input"
          placeholder="Filter pinned links by title, category, or URL…"
        />
      </div>

      <p v-if="filteredPinned.length === 0" class="vault-empty">
        No pinned FMHY links yet. Tap
        <strong>☆</strong>
        next to any link on the wiki to save it here.
      </p>

      <div v-else class="vault-list">
        <div
          v-for="item in filteredPinned"
          :key="item.url"
          class="vault-card-row"
        >
          <div class="vault-card-main">
            <a
              :href="item.url"
              target="_blank"
              rel="noopener noreferrer"
              class="vault-link-title"
            >
              {{ item.title }}
            </a>
            <div class="vault-meta">
              <span>{{ item.page }}</span>
              <span>•</span>
              <span>{{ item.section }}</span>
            </div>
            <div class="vault-url-sub">{{ item.url }}</div>
          </div>
          <div class="vault-btn-row">
            <a
              :href="waybackSnapshotUrl(item.url)"
              target="_blank"
              rel="noopener noreferrer"
              class="vault-btn small"
            >
              Wayback
            </a>
            <button
              type="button"
              class="vault-btn small danger"
              @click="removePinnedUrl(item.url)"
            >
              Remove
            </button>
          </div>
        </div>
      </div>
    </section>

    <!-- Tab 2: Personal Custom Links -->
    <section v-if="activeTab === 'custom'" class="vault-section">
      <form class="vault-form-card" @submit.prevent="handleAddCustomLink">
        <h3>Add Personal Link</h3>
        <div class="vault-form-grid">
          <input
            v-model="newLinkTitle"
            type="text"
            class="vault-input"
            placeholder="Title (e.g., My Media Server)"
          />
          <input
            v-model="newLinkUrl"
            type="text"
            class="vault-input"
            placeholder="https://example.com"
            required
          />
          <input
            v-model="newLinkCategory"
            type="text"
            class="vault-input"
            placeholder="Category"
          />
          <input
            v-model="newLinkNote"
            type="text"
            class="vault-input"
            placeholder="Optional short note"
          />
        </div>
        <button type="submit" class="vault-btn primary">
          Save Custom Link
        </button>
      </form>

      <div class="vault-toolbar">
        <input
          v-model="searchQuery"
          type="search"
          class="vault-input"
          placeholder="Search personal links…"
        />
      </div>

      <p v-if="filteredCustom.length === 0" class="vault-empty">
        No custom links added yet. Personal links stay preserved across daily
        upstream syncs.
      </p>

      <div v-else class="vault-list">
        <div
          v-for="item in filteredCustom"
          :key="item.id"
          class="vault-card-row"
        >
          <div class="vault-card-main">
            <a
              :href="item.url"
              target="_blank"
              rel="noopener noreferrer"
              class="vault-link-title"
            >
              {{ item.title }}
            </a>
            <div class="vault-meta">
              <span class="vault-pill">{{ item.category }}</span>
              <span v-if="item.note">{{ item.note }}</span>
            </div>
            <div class="vault-url-sub">{{ item.url }}</div>
          </div>
          <div class="vault-btn-row">
            <button
              type="button"
              class="vault-btn small danger"
              @click="removeCustomLink(item.id)"
            >
              Delete
            </button>
          </div>
        </div>
      </div>

      <div v-if="startpageBookmarks.length > 0" class="vault-subblock">
        <h4>Startpage Custom Shortcuts ({{ startpageBookmarks.length }})</h4>
        <div class="vault-chip-grid">
          <a
            v-for="bm in startpageBookmarks"
            :key="bm.chord"
            :href="bm.url"
            target="_blank"
            rel="noopener noreferrer"
            class="vault-chip"
          >
            <strong>[{{ bm.chord }}]</strong>
            {{ bm.name }}
          </a>
        </div>
      </div>
    </section>

    <!-- Tab 3: AES-GCM Encrypted Notes -->
    <section v-if="activeTab === 'notes'" class="vault-section">
      <form class="vault-form-card" @submit.prevent="handleSaveEncryptedNote">
        <h3>Create Encrypted Note (Browser AES-256-GCM)</h3>
        <p class="vault-hint">
          Encrypted locally using PBKDF2 + AES-GCM before saving. Passphrases
          are never stored or transmitted.
        </p>
        <div class="vault-form-stack">
          <input
            v-model="newNoteTitle"
            type="text"
            class="vault-input"
            placeholder="Note title"
          />
          <textarea
            v-model="newNoteBody"
            rows="3"
            class="vault-input"
            placeholder="Private mirror URLs, tracker notes, or reminders…"
            required
          />
          <input
            v-model="newNotePass"
            type="password"
            class="vault-input"
            placeholder="Passphrase to lock this note"
            required
          />
        </div>
        <button type="submit" class="vault-btn primary">
          Encrypt &amp; Save Note
        </button>
      </form>

      <p v-if="encryptedNotes.length === 0" class="vault-empty">
        No encrypted notes yet.
      </p>

      <div v-else class="vault-list">
        <div
          v-for="note in encryptedNotes"
          :key="note.id"
          class="vault-form-card"
        >
          <div class="vault-note-header">
            <strong>{{ note.title }}</strong>
            <span class="vault-meta">
              {{ note.createdAt.slice(0, 10) }}
            </span>
          </div>

          <div v-if="unlockedNotes[note.id] !== undefined" class="vault-plain">
            <pre>{{ unlockedNotes[note.id] }}</pre>
            <div class="vault-btn-row">
              <button
                type="button"
                class="vault-btn small"
                @click="lockNote(note.id)"
              >
                Lock Note
              </button>
              <button
                type="button"
                class="vault-btn small danger"
                @click="deleteEncryptedNote(note.id)"
              >
                Delete
              </button>
            </div>
          </div>

          <div v-else class="vault-btn-row">
            <input
              v-model="notePassInputs[note.id]"
              type="password"
              class="vault-input"
              placeholder="Enter passphrase to unlock…"
              @keyup.enter="handleUnlockNote(note.id)"
            />
            <button
              type="button"
              class="vault-btn primary small"
              @click="handleUnlockNote(note.id)"
            >
              Unlock
            </button>
            <button
              type="button"
              class="vault-btn small danger"
              @click="deleteEncryptedNote(note.id)"
            >
              Delete
            </button>
          </div>
        </div>
      </div>
    </section>

    <!-- Tab 4: Cross-Device Sync & Offline Cache -->
    <section v-if="activeTab === 'sync'" class="vault-section">
      <div class="vault-form-card">
        <h3>Offline Mobile Pack (PWA Cache)</h3>
        <p class="vault-hint">
          Pre-cache core wiki pages into this browser's offline cache while on
          Wi-Fi so pages stay readable with no internet connection.
        </p>
        <div class="vault-btn-row">
          <button
            type="button"
            class="vault-btn primary"
            :disabled="offlineProgress.running"
            @click="warmOfflineCorePages()"
          >
            {{
              offlineProgress.running
                ? `Caching ${offlineProgress.done}/${offlineProgress.total}…`
                : 'Download Offline Core Pack'
            }}
          </button>
          <span v-if="offlineProgress.total > 0" class="vault-meta">
            {{ offlineProgress.done }}/{{ offlineProgress.total }} pages cached
          </span>
        </div>
      </div>

      <div class="vault-form-card">
        <h3>Transfer PC ↔ Phone (1-Tap Link or JSON)</h3>
        <div class="vault-btn-row">
          <button type="button" class="vault-btn primary" @click="copyShareUrl">
            Copy Sync Link
          </button>
          <button
            v-if="canNativeShare"
            type="button"
            class="vault-btn"
            @click="nativeShareSync"
          >
            Share to Phone / App
          </button>
          <button type="button" class="vault-btn" @click="downloadJsonExport">
            Download .json
          </button>
          <button type="button" class="vault-btn" @click="copyJsonExport">
            Copy JSON
          </button>
          <label class="vault-btn file-label">
            Import .json File
            <input
              type="file"
              accept=".json,application/json"
              @change="handleFileUpload"
            />
          </label>
        </div>

        <div v-if="vaultQrInfo.uri" class="vault-qr-box">
          <img
            :src="vaultQrInfo.uri"
            alt="Scan QR code from your phone to sync Vault"
          />
          <div class="vault-meta">
            Point your mobile camera here to import pinned links, notes &amp;
            theme settings cleanly ({{ vaultQrInfo.length }} chars).
          </div>
        </div>
        <p v-else-if="vaultQrInfo.tooLarge" class="vault-hint">
          Vault backup ({{ vaultQrInfo.length }} chars) exceeds single-QR limit
          — use <strong>Copy Sync Link</strong>, <strong>Download .json</strong>,
          or <strong>Private GitHub Gist Sync</strong> below.
        </p>

        <div class="vault-form-stack" style="margin-top: 12px">
          <textarea
            v-model="syncTokenInput"
            rows="3"
            class="vault-input"
            placeholder="Paste exported JSON or v1.… sync payload from another device…"
          />
          <div class="vault-btn-row">
            <button
              type="button"
              class="vault-btn primary small"
              @click="importFromText('merge')"
            >
              Merge Payload
            </button>
            <button
              type="button"
              class="vault-btn small"
              @click="importFromText('replace')"
            >
              Replace All
            </button>
          </div>
        </div>
      </div>

      <div class="vault-form-card">
        <h3>Visited Links &amp; Mirror Switcher</h3>
        <div class="vault-btn-row">
          <a :href="alternateMirror.targetUrl" class="vault-btn primary">
            ⇄ {{ alternateMirror.label }}
          </a>
          <button
            type="button"
            class="vault-btn"
            :disabled="visitedCount === 0"
            @click="clearVisitedUrls()"
          >
            Clear Visited History ({{ visitedCount }})
          </button>
        </div>
      </div>

      <div class="vault-form-card">
        <h3>Optional Private GitHub Gist Sync</h3>
        <p class="vault-hint">
          Store your personal Gist ID and a GitHub token with
          <code>gist</code>
          scope in this browser to push/pull your vault across devices
          automatically on tap.
        </p>
        <div class="vault-form-grid">
          <input
            v-model="gistIdInput"
            type="text"
            class="vault-input"
            placeholder="Gist ID (leave blank on first Push to create one)"
          />
          <input
            v-model="gistTokenInput"
            type="password"
            class="vault-input"
            placeholder="GitHub PAT (gist scope)"
          />
        </div>
        <div class="vault-btn-row">
          <button
            type="button"
            class="vault-btn primary"
            :disabled="gistBusy"
            @click="handleGistPush"
          >
            Push to Gist
          </button>
          <button
            type="button"
            class="vault-btn"
            :disabled="gistBusy"
            @click="handleGistPull"
          >
            Pull &amp; Merge Gist
          </button>
          <span v-if="gistLastSync" class="vault-meta">
            Last synced: {{ new Date(gistLastSync).toLocaleString() }}
          </span>
        </div>
      </div>
    </section>
  </div>
</template>

<style scoped>
.vault-root {
  display: flex;
  flex-direction: column;
  gap: 16px;
  margin-top: 16px;
}

.vault-hero-stats {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(140px, 1fr));
  gap: 10px;
}

.vault-stat-card {
  display: flex;
  flex-direction: column;
  padding: 12px 14px;
  border-radius: 10px;
  border: 1px solid var(--vp-c-divider);
  background: var(--vp-c-bg-soft);
}

.vault-stat-num {
  font-size: 22px;
  font-weight: 700;
  color: var(--vp-c-brand-1);
}

.vault-stat-label {
  font-size: 12px;
  color: var(--vp-c-text-2);
}

.vault-tabs {
  display: flex;
  gap: 8px;
  overflow-x: auto;
  padding-bottom: 4px;
}

.vault-tab {
  white-space: nowrap;
  padding: 8px 14px;
  border-radius: 999px;
  border: 1px solid var(--vp-c-divider);
  background: var(--vp-c-bg-soft);
  color: var(--vp-c-text-2);
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
}

.vault-tab.active {
  color: #fff;
  background: var(--vp-c-brand-1);
  border-color: var(--vp-c-brand-1);
}

.vault-section {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.vault-qr-box {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 14px;
  padding: 12px;
  border-radius: 10px;
  background: var(--vp-c-bg);
  border: 1px solid var(--vp-c-divider);
}

.vault-qr-box img {
  width: 156px;
  height: 156px;
  border-radius: 8px;
}

.vault-form-card {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 16px;
  border-radius: 12px;
  border: 1px solid var(--vp-c-divider);
  background: var(--vp-c-bg-soft);
}

.vault-form-card h3 {
  margin: 0;
  font-size: 16px;
}

.vault-hint {
  margin: 0;
  font-size: 13px;
  color: var(--vp-c-text-2);
}

.vault-form-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(210px, 1fr));
  gap: 8px;
}

.vault-form-stack {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.vault-input {
  width: 100%;
  padding: 8px 12px;
  border-radius: 8px;
  border: 1px solid var(--vp-c-divider);
  background: var(--vp-c-bg);
  color: var(--vp-c-text-1);
  font-size: 14px;
}

.vault-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.vault-card-row {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  align-items: center;
  gap: 10px;
  padding: 12px 14px;
  border-radius: 10px;
  border: 1px solid var(--vp-c-divider);
  background: var(--vp-c-bg-soft);
}

.vault-card-main {
  min-width: 0;
  flex: 1 1 240px;
}

.vault-link-title {
  font-weight: 600;
  word-break: break-word;
}

.vault-url-sub {
  font-size: 12px;
  color: var(--vp-c-text-3);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.vault-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  font-size: 12px;
  color: var(--vp-c-text-2);
}

.vault-pill {
  padding: 1px 8px;
  border-radius: 999px;
  background: var(--vp-c-brand-soft);
  color: var(--vp-c-brand-1);
}

.vault-btn-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}

.vault-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 8px 14px;
  border-radius: 8px;
  border: 1px solid var(--vp-c-divider);
  background: var(--vp-c-bg);
  color: var(--vp-c-text-1);
  font-size: 13px;
  font-weight: 600;
  text-decoration: none;
  cursor: pointer;
}

.vault-btn.primary {
  color: #fff;
  background: var(--vp-c-brand-1);
  border-color: var(--vp-c-brand-1);
}

.vault-btn.danger {
  color: #ef4444;
  border-color: rgba(239, 68, 68, 0.35);
}

.vault-btn.small {
  padding: 5px 10px;
  font-size: 12px;
}

.vault-btn:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.file-label input[type='file'] {
  display: none;
}

.vault-banner {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 14px;
  border-radius: 10px;
  border: 1px solid var(--vp-c-brand-1);
  background: var(--vp-c-brand-soft);
}

.vault-flash {
  padding: 10px 14px;
  border-radius: 8px;
  font-size: 13px;
  font-weight: 500;
}

.vault-flash.ok {
  color: #10b981;
  background: rgba(16, 185, 129, 0.12);
}

.vault-flash.err {
  color: #ef4444;
  background: rgba(239, 68, 68, 0.12);
}

.vault-plain pre {
  margin: 0 0 10px;
  padding: 10px;
  border-radius: 8px;
  background: var(--vp-c-bg);
  white-space: pre-wrap;
  word-break: break-word;
  font-size: 13px;
}

.vault-note-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.vault-chip-grid {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.vault-chip {
  padding: 6px 10px;
  border-radius: 8px;
  border: 1px solid var(--vp-c-divider);
  background: var(--vp-c-bg-soft);
  font-size: 13px;
  text-decoration: none;
}

.vault-empty {
  color: var(--vp-c-text-2);
  font-size: 14px;
}
</style>
