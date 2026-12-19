<script setup lang="ts">
import type {
  VaultCategory,
  VaultLinkItem,
  VaultManifest
} from '../composables/hiddenVault'
import { computed, onMounted, ref } from 'vue'
import {
  addBulkVaultLinks,
  addVaultLinkItem,
  DEFAULT_VAULT_PASSCODE,
  fetchPublishedVaultLinks,
  getVaultPasscode,
  getVaultPublishConfig,
  initHiddenVaultState,
  isVaultSessionUnlocked,
  lockVaultSession,
  mergedVaultLinks,
  normalizeVaultUrl,
  publishFmhyVaultToGitHub,
  removeVaultLinkItem,
  replaceVaultLinks,
  saveVaultPublishConfig,
  setVaultPasscode,
  toggleStarVaultLink,
  unlockVaultSession
} from '../composables/hiddenVault'

const emit = defineEmits<{ close: [] }>()

const categories: VaultCategory[] = [
  'Streaming',
  'Galleries',
  'Forums',
  'Games',
  'Tools',
  'Other'
]
const filterCategories: Array<'All' | VaultCategory> = ['All', ...categories]

function fillDefaultPasscode() {
  ageConfirmed.value = true
  passcodeInput.value = DEFAULT_VAULT_PASSCODE
}

const unlocked = isVaultSessionUnlocked()
const ageConfirmed = ref(unlocked.value)
const passcodeInput = ref('')
const authError = ref('')
const flash = ref('')

const searchQuery = ref('')
const selectedCategory = ref<'All' | VaultCategory>('All')
const showBulkForm = ref(false)
const showSettings = ref(false)
const copiedId = ref<string | null>(null)

// Single link form
const titleInput = ref('')
const urlInput = ref('')
const categoryInput = ref<VaultCategory>('Streaming')
const descInput = ref('')
const bulkText = ref('')

// Publish & passcode settings
const initCfg = getVaultPublishConfig()
const publishRepo = ref(initCfg.repo)
const publishToken = ref(initCfg.token)
const isPublishing = ref(false)
const newPasscode = ref('')

onMounted(() => {
  initHiddenVaultState()
  if (unlocked.value) {
    void fetchPublishedVaultLinks()
  }
})

const filteredLinks = computed(() => {
  const q = searchQuery.value.trim().toLowerCase()
  return mergedVaultLinks.value.filter((item) => {
    if (
      selectedCategory.value !== 'All' &&
      item.category !== selectedCategory.value
    ) {
      return false
    }
    if (!q) return true
    return (
      item.title.toLowerCase().includes(q) ||
      item.url.toLowerCase().includes(q) ||
      item.description.toLowerCase().includes(q) ||
      item.tags.some((t) => t.toLowerCase().includes(q))
    )
  })
})

function showFlash(msg: string) {
  flash.value = msg
  setTimeout(() => {
    if (flash.value === msg) flash.value = ''
  }, 2800)
}

function handleUnlock() {
  if (!ageConfirmed.value) {
    authError.value = 'Please confirm you are 18+ years old.'
    return
  }
  if (unlockVaultSession(passcodeInput.value)) {
    authError.value = ''
    passcodeInput.value = ''
    showFlash('Hidden 18+ Vault unlocked')
  } else {
    authError.value = 'Invalid vault passcode.'
  }
}

function handlePanicLock() {
  lockVaultSession()
  passcodeInput.value = ''
  emit('close')
}

function deriveTitle(rawUrl: string): string {
  try {
    return new URL(rawUrl).hostname.replace(/^www\./, '')
  } catch {
    return rawUrl
  }
}

function handleAddSingle() {
  const normUrl = normalizeVaultUrl(urlInput.value)
  if (!normUrl) return
  const item: VaultLinkItem = {
    id: `vault-${Date.now()}`,
    title: titleInput.value.trim() || deriveTitle(normUrl),
    url: normUrl,
    category: categoryInput.value,
    description: descInput.value.trim() || 'Private adult directory link.',
    tags: ['18+', categoryInput.value],
    dateAdded: new Date().toISOString().slice(0, 10)
  }
  addVaultLinkItem(item)
  titleInput.value = ''
  urlInput.value = ''
  descInput.value = ''
  showFlash(`Added "${item.title}" to Hidden Vault`)
}

function handleBulkImport() {
  const lines = bulkText.value
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean)
  if (lines.length === 0) return
  const today = new Date().toISOString().slice(0, 10)
  const items: VaultLinkItem[] = []
  lines.forEach((line, idx) => {
    const parts = line.split('|').map((p) => p.trim())
    const rawUrl = parts.length > 1 ? parts[1] : parts[0]
    const normUrl = normalizeVaultUrl(rawUrl)
    if (!normUrl) return
    items.push({
      id: `vault-${Date.now()}-${idx}`,
      title: parts.length > 1 && parts[0] ? parts[0] : deriveTitle(normUrl),
      url: normUrl,
      category: categoryInput.value,
      description: parts[2] || 'Private adult directory link.',
      tags: ['18+', categoryInput.value],
      dateAdded: today
    })
  })
  if (items.length === 0) return
  addBulkVaultLinks(items)
  bulkText.value = ''
  showBulkForm.value = false
  showFlash(`Imported ${items.length} link(s) to Hidden Vault`)
}

function handleCopy(item: VaultLinkItem) {
  navigator.clipboard.writeText(item.url)
  copiedId.value = item.id
  setTimeout(() => {
    if (copiedId.value === item.id) copiedId.value = null
  }, 1600)
}

function handleExportJson() {
  const payload: VaultManifest = {
    version: 1,
    updatedAt: new Date().toISOString(),
    links: mergedVaultLinks.value
  }
  const blob = new Blob([JSON.stringify(payload, null, 2)], {
    type: 'application/json'
  })
  const objectUrl = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = objectUrl
  a.download = 'vaultLinks.json'
  a.click()
  URL.revokeObjectURL(objectUrl)
}

async function handleImportJson(e: Event) {
  const input = e.target as HTMLInputElement
  const file = input.files?.[0]
  if (!file) return
  try {
    const parsed = JSON.parse(await file.text()) as VaultManifest
    if (!parsed || !Array.isArray(parsed.links)) {
      throw new Error('Invalid vaultLinks.json')
    }
    replaceVaultLinks(parsed.links)
    showFlash(`Imported ${parsed.links.length} link(s)`)
  } catch (err) {
    authError.value = err instanceof Error ? err.message : 'Import failed'
  } finally {
    input.value = ''
  }
}

async function handlePublishGitHub() {
  saveVaultPublishConfig(publishRepo.value, publishToken.value)
  isPublishing.value = true
  try {
    await publishFmhyVaultToGitHub(
      publishRepo.value,
      publishToken.value,
      mergedVaultLinks.value
    )
    showFlash('Published vaultLinks.json to GitHub Pages repo!')
  } catch (err) {
    authError.value = err instanceof Error ? err.message : 'Publish failed'
  } finally {
    isPublishing.value = false
  }
}

function handleSavePasscode() {
  if (newPasscode.value.trim().length < 4) {
    authError.value = 'Passcode must be at least 4 characters.'
    return
  }
  setVaultPasscode(newPasscode.value.trim())
  newPasscode.value = ''
  authError.value = ''
  showFlash('Vault passcode updated')
}
</script>

<template>
  <div class="hv-backdrop" @click.self="emit('close')">
    <div
      class="hv-modal"
      role="dialog"
      aria-modal="true"
      aria-label="Hidden 18+ Vault"
    >
      <header class="hv-header">
        <div>
          <div class="hv-title-row">
            <strong>Private Hidden Vault</strong>
            <span class="hv-badge">18+ Only</span>
          </div>
          <p class="hv-subtitle">
            Unlisted from public pages &amp; search · Shortcut: Ctrl+Shift+V or
            #vault
          </p>
        </div>
        <div class="hv-header-actions">
          <button
            v-if="unlocked"
            type="button"
            class="hv-btn hv-btn-danger"
            @click="handlePanicLock"
          >
            Lock &amp; Hide
          </button>
          <button
            type="button"
            class="hv-btn"
            aria-label="Close Hidden Vault"
            @click="emit('close')"
          >
            ✕
          </button>
        </div>
      </header>

      <div v-if="flash" class="hv-flash">{{ flash }}</div>
      <div v-if="authError" class="hv-error">{{ authError }}</div>

      <form v-if="!unlocked" class="hv-gate" @submit.prevent="handleUnlock">
        <h3>18+ Restricted Vault</h3>
        <p class="hv-muted">
          Hidden panel for private adult links, excluded from public navigation
          and search.
        </p>

        <label class="hv-check">
          <input v-model="ageConfirmed" type="checkbox" />
          <span>
            I confirm I am 18+ years old and want to view adult links.
          </span>
        </label>

        <input
          v-model="passcodeInput"
          type="password"
          required
          placeholder="Enter vault passcode"
          class="hv-input"
        />

        <button type="submit" class="hv-btn hv-btn-danger hv-btn-full">
          Unlock Hidden Vault
        </button>

        <div
          v-if="getVaultPasscode() === DEFAULT_VAULT_PASSCODE"
          class="hv-hint-box"
        >
          <span>
            Default passcode:
            <code>{{ DEFAULT_VAULT_PASSCODE }}</code>
          </span>
          <button
            type="button"
            class="hv-btn"
            @click="fillDefaultPasscode"
          >
            Fill
          </button>
        </div>
      </form>

      <div v-else class="hv-body">
        <div class="hv-toolbar">
          <div class="hv-pills">
            <button
              v-for="cat in filterCategories"
              :key="cat"
              type="button"
              class="hv-pill"
              :class="{ active: selectedCategory === cat }"
              @click="selectedCategory = cat"
            >
              {{ cat }}
            </button>
          </div>

          <div class="hv-toolbar-actions">
            <button
              type="button"
              class="hv-btn"
              @click="showBulkForm = !showBulkForm"
            >
              {{ showBulkForm ? 'Single Add' : 'Bulk Paste' }}
            </button>
            <button
              type="button"
              class="hv-btn"
              @click="showSettings = !showSettings"
            >
              Publish &amp; Lock
            </button>
          </div>
        </div>

        <form
          v-if="!showBulkForm"
          class="hv-form-row"
          @submit.prevent="handleAddSingle"
        >
          <input
            v-model="titleInput"
            type="text"
            placeholder="Title (optional)"
            class="hv-input"
          />
          <input
            v-model="urlInput"
            type="text"
            required
            placeholder="https://adult-link.example"
            class="hv-input"
          />
          <select v-model="categoryInput" class="hv-input">
            <option v-for="c in categories" :key="c" :value="c">{{ c }}</option>
          </select>
          <input
            v-model="descInput"
            type="text"
            placeholder="Note..."
            class="hv-input"
          />
          <button type="submit" class="hv-btn hv-btn-danger">+ Add</button>
        </form>

        <form v-else class="hv-bulk-box" @submit.prevent="handleBulkImport">
          <textarea
            v-model="bulkText"
            rows="4"
            placeholder="Paste 1 link per line: Title | https://... | Note (or just URL)"
            class="hv-input"
          />
          <div class="hv-bulk-actions">
            <select v-model="categoryInput" class="hv-input">
              <option v-for="c in categories" :key="c" :value="c">
                {{ c }}
              </option>
            </select>
            <button type="submit" class="hv-btn hv-btn-danger">
              Import All
            </button>
          </div>
        </form>

        <div v-if="showSettings" class="hv-settings">
          <div class="hv-settings-col">
            <label class="hv-muted">
              Publish `docs/public/data/vaultLinks.json` to GitHub
            </label>
            <input
              v-model="publishRepo"
              type="text"
              placeholder="dreamtelnew-crypto/fmhy-live"
              class="hv-input"
            />
            <input
              v-model="publishToken"
              type="password"
              placeholder="GitHub PAT (repo / contents:write)"
              class="hv-input"
            />
            <div class="hv-toolbar-actions">
              <button
                type="button"
                class="hv-btn hv-btn-danger"
                :disabled="isPublishing || !publishToken.trim()"
                @click="handlePublishGitHub"
              >
                {{ isPublishing ? 'Publishing...' : 'Publish Vault' }}
              </button>
              <button type="button" class="hv-btn" @click="handleExportJson">
                Export
              </button>
              <label class="hv-btn hv-file-btn">
                Import
                <input
                  type="file"
                  accept="application/json,.json"
                  class="hv-sr-only"
                  @change="handleImportJson"
                />
              </label>
            </div>
          </div>

          <form class="hv-settings-col" @submit.prevent="handleSavePasscode">
            <label class="hv-muted">Change Vault Passcode</label>
            <input
              v-model="newPasscode"
              type="password"
              placeholder="New passcode (min 4 chars)"
              class="hv-input"
            />
            <button type="submit" class="hv-btn">Save Passcode</button>
          </form>
        </div>

        <input
          v-model="searchQuery"
          type="text"
          :placeholder="`Search ${mergedVaultLinks.length} hidden links...`"
          class="hv-input"
        />

        <div v-if="filteredLinks.length === 0" class="hv-empty">
          No hidden 18+ links yet. Add links above or share them to publish
          here.
        </div>

        <div v-else class="hv-grid">
          <article v-for="item in filteredLinks" :key="item.id" class="hv-card">
            <div class="hv-card-head">
              <a
                :href="item.url"
                target="_blank"
                rel="noopener noreferrer"
                class="hv-card-title"
              >
                {{ item.title }} ↗
              </a>
              <span class="hv-cat-pill">{{ item.category }}</span>
            </div>
            <p class="hv-muted">{{ item.description }}</p>
            <p class="hv-url">{{ item.url }}</p>
            <div class="hv-card-actions">
              <button
                type="button"
                class="hv-btn"
                @click="toggleStarVaultLink(item)"
              >
                {{ item.isStarred ? '★ Starred' : '☆ Star' }}
              </button>
              <button type="button" class="hv-btn" @click="handleCopy(item)">
                {{ copiedId === item.id ? 'Copied' : 'Copy' }}
              </button>
              <button
                type="button"
                class="hv-btn hv-btn-danger"
                @click="removeVaultLinkItem(item)"
              >
                Remove
              </button>
            </div>
          </article>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.hv-backdrop {
  position: fixed;
  inset: 0;
  z-index: 120;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 16px;
  background: rgba(9, 9, 11, 0.86);
  backdrop-filter: blur(8px);
}
.hv-modal {
  width: min(900px, 100%);
  max-height: 88vh;
  overflow-y: auto;
  border-radius: 16px;
  border: 1px solid rgba(225, 29, 72, 0.45);
  background: var(--vp-c-bg, #111827);
  color: var(--vp-c-text-1, #f4f4f5);
  box-shadow: 0 24px 64px rgba(0, 0, 0, 0.55);
}
.hv-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 12px;
  padding: 16px 20px;
  border-bottom: 1px solid var(--vp-c-divider, #27272a);
  background: var(--vp-c-bg-soft, #18181b);
}
.hv-title-row {
  display: flex;
  align-items: center;
  gap: 8px;
}
.hv-badge {
  font-size: 11px;
  font-weight: 700;
  padding: 2px 8px;
  border-radius: 999px;
  background: #e11d48;
  color: #fff;
}
.hv-subtitle,
.hv-muted {
  margin: 4px 0 0;
  font-size: 12px;
  color: var(--vp-c-text-2, #a1a1aa);
}
.hv-header-actions,
.hv-toolbar-actions,
.hv-pills,
.hv-card-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  align-items: center;
}
.hv-gate {
  max-width: 420px;
  margin: 0 auto;
  padding: 28px 20px;
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.hv-body {
  padding: 16px 20px 20px;
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.hv-toolbar {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  gap: 8px;
}
.hv-pill {
  padding: 5px 10px;
  border-radius: 10px;
  font-size: 12px;
  font-weight: 600;
  border: 1px solid var(--vp-c-divider, #3f3f46);
  background: var(--vp-c-bg-soft, #18181b);
  cursor: pointer;
}
.hv-pill.active {
  background: #e11d48;
  border-color: #e11d48;
  color: #fff;
}
.hv-btn {
  padding: 6px 12px;
  border-radius: 10px;
  font-size: 12px;
  font-weight: 600;
  border: 1px solid var(--vp-c-divider, #3f3f46);
  background: var(--vp-c-bg-soft, #27272a);
  cursor: pointer;
}
.hv-btn-danger {
  background: #e11d48;
  border-color: #e11d48;
  color: #fff;
}
.hv-btn-full {
  width: 100%;
  padding: 10px;
}
.hv-input {
  width: 100%;
  padding: 8px 10px;
  border-radius: 10px;
  font-size: 12px;
  border: 1px solid var(--vp-c-divider, #3f3f46);
  background: var(--vp-c-bg-soft, #09090b);
  color: var(--vp-c-text-1, #f4f4f5);
}
.hv-form-row {
  display: grid;
  grid-template-columns: 1fr 1.4fr 0.8fr 1fr auto;
  gap: 8px;
}
.hv-settings {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 12px;
  padding: 12px;
  border-radius: 12px;
  border: 1px solid var(--vp-c-divider, #27272a);
  background: var(--vp-c-bg-soft, #18181b);
}
.hv-settings-col,
.hv-bulk-box {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.hv-bulk-actions {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
}
.hv-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(260px, 1fr));
  gap: 10px;
}
.hv-card {
  padding: 12px;
  border-radius: 12px;
  border: 1px solid var(--vp-c-divider, #27272a);
  background: var(--vp-c-bg-soft, #18181b);
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.hv-card-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 8px;
}
.hv-card-title {
  font-weight: 700;
  font-size: 13px;
  color: var(--vp-c-brand-1, #fb7185);
  text-decoration: none;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.hv-cat-pill {
  font-size: 10px;
  padding: 2px 6px;
  border-radius: 6px;
  background: rgba(225, 29, 72, 0.2);
  color: #fda4af;
}
.hv-url {
  margin: 0;
  font-size: 11px;
  font-family: monospace;
  color: var(--vp-c-text-3, #71717a);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.hv-check {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 12px;
  padding: 10px;
  border-radius: 10px;
  border: 1px solid var(--vp-c-divider, #27272a);
}
.hv-hint-box {
  display: flex;
  justify-content: space-between;
  align-items: center;
  font-size: 12px;
  padding: 8px 10px;
  border-radius: 10px;
  border: 1px solid var(--vp-c-divider, #27272a);
}
.hv-flash {
  margin: 10px 20px 0;
  padding: 8px 12px;
  border-radius: 10px;
  font-size: 12px;
  background: rgba(16, 185, 129, 0.16);
  color: #6ee7b7;
}
.hv-error {
  margin: 10px 20px 0;
  padding: 8px 12px;
  border-radius: 10px;
  font-size: 12px;
  background: rgba(225, 29, 72, 0.18);
  color: #fda4af;
}
.hv-empty {
  padding: 24px;
  text-align: center;
  border-radius: 12px;
  border: 1px dashed var(--vp-c-divider, #3f3f46);
  font-size: 12px;
  color: var(--vp-c-text-2, #a1a1aa);
}
.hv-file-btn {
  position: relative;
}
.hv-sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip: rect(0, 0, 0, 0);
}
@media (max-width: 720px) {
  .hv-form-row,
  .hv-settings {
    grid-template-columns: 1fr;
  }
}
</style>
