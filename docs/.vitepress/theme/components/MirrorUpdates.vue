<script setup lang="ts">
import { withBase } from 'vitepress'
import { computed, onMounted, ref } from 'vue'
import {
  ensureLinkHealthLoaded,
  linkHealthMap,
  linkHealthMeta,
  waybackSnapshotUrl
} from '../composables/mirrorLinkHealth'
import {
  isPinnedUrl,
  loadVault,
  togglePinLink
} from '../composables/mirrorVault'

interface DigestEntry {
  title: string
  url: string
  page: string
  date: string
  commit: string
}

interface DigestCommit {
  hash: string
  shortHash: string
  date: string
  subject: string
  pages: string[]
  addedCount: number
  removedCount: number
}

interface MirrorUpdatesReport {
  generatedAt: string
  commitsAnalyzed: number
  summary: {
    addedCount: number
    removedCount: number
    pagesTouched: number
  }
  recentCommits: DigestCommit[]
  added: DigestEntry[]
  removed: DigestEntry[]
}

const report = ref<MirrorUpdatesReport | null>(null)
const loadError = ref('')
const filterText = ref('')
const activeView = ref<'added' | 'removed' | 'commits' | 'health'>('added')

onMounted(async () => {
  loadVault()
  void ensureLinkHealthLoaded()
  try {
    const res = await fetch(withBase('/mirror-updates.json'))
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    report.value = (await res.json()) as MirrorUpdatesReport
  } catch (err) {
    loadError.value =
      err instanceof Error ? err.message : 'Unable to load update digest.'
  }
})

const filterEntry = (item: DigestEntry) => {
  const q = filterText.value.trim().toLowerCase()
  if (!q) return true
  return (
    item.title.toLowerCase().includes(q) ||
    item.url.toLowerCase().includes(q) ||
    item.page.toLowerCase().includes(q)
  )
}

const addedEntries = computed(() =>
  (report.value?.added ?? []).filter(filterEntry)
)

const removedEntries = computed(() =>
  (report.value?.removed ?? []).filter(filterEntry)
)

const flaggedHealthEntries = computed(() => {
  const q = filterText.value.trim().toLowerCase()
  return [...linkHealthMap.value.entries()]
    .filter(([url]) => !q || url.toLowerCase().includes(q))
    .map(([url, info]) => ({ url, ...info }))
})

const pinAdded = (item: DigestEntry) => {
  togglePinLink({
    url: item.url,
    title: item.title,
    page: item.page,
    section: 'Mirror Updates'
  })
}
</script>

<template>
  <div class="digest-root">
    <div v-if="report" class="digest-stats">
      <div class="digest-stat">
        <span class="digest-num">+{{ report.summary.addedCount }}</span>
        <span class="digest-lbl">New Links</span>
      </div>
      <div class="digest-stat">
        <span class="digest-num">-{{ report.summary.removedCount }}</span>
        <span class="digest-lbl">Removed Links</span>
      </div>
      <div class="digest-stat">
        <span class="digest-num">{{ report.commitsAnalyzed }}</span>
        <span class="digest-lbl">Commits Scanned</span>
      </div>
      <div class="digest-stat">
        <span class="digest-num">{{ flaggedHealthEntries.length }}</span>
        <span class="digest-lbl">Health Flags</span>
      </div>
    </div>

    <div class="digest-controls">
      <div class="digest-tabs">
        <button
          type="button"
          class="digest-tab"
          :class="{ active: activeView === 'added' }"
          @click="activeView = 'added'"
        >
          Added ({{ addedEntries.length }})
        </button>
        <button
          type="button"
          class="digest-tab"
          :class="{ active: activeView === 'removed' }"
          @click="activeView = 'removed'"
        >
          Removed ({{ removedEntries.length }})
        </button>
        <button
          type="button"
          class="digest-tab"
          :class="{ active: activeView === 'commits' }"
          @click="activeView = 'commits'"
        >
          Recent Commits ({{ report?.recentCommits.length ?? 0 }})
        </button>
        <button
          type="button"
          class="digest-tab"
          :class="{ active: activeView === 'health' }"
          @click="activeView = 'health'"
        >
          Health Check ({{ flaggedHealthEntries.length }})
        </button>
      </div>

      <input
        v-model="filterText"
        type="search"
        class="digest-search"
        placeholder="Filter digest by site, URL, or /page…"
      />
    </div>

    <div v-if="loadError" class="digest-empty">
      Could not load mirror update digest ({{ loadError }}).
    </div>

    <div v-else-if="!report" class="digest-empty">Loading update digest…</div>

    <template v-else>
      <div v-if="activeView === 'added'" class="digest-list">
        <p v-if="addedEntries.length === 0" class="digest-empty">
          No matching newly added entries in recent commits.
        </p>
        <div
          v-for="item in addedEntries"
          :key="`${item.page}|${item.url}`"
          class="digest-row"
        >
          <div class="digest-row-main">
            <a
              :href="item.url"
              target="_blank"
              rel="noopener noreferrer"
              class="digest-title"
            >
              {{ item.title }}
            </a>
            <div class="digest-meta">
              <a :href="withBase(item.page)">{{ item.page }}</a>
              <span>•</span>
              <span>{{ item.date }}</span>
              <span>•</span>
              <span>{{ item.commit }}</span>
            </div>
          </div>
          <button
            type="button"
            class="digest-pin-btn"
            :class="{ pinned: isPinnedUrl(item.url) }"
            @click="pinAdded(item)"
          >
            {{ isPinnedUrl(item.url) ? '★ Pinned' : '☆ Pin' }}
          </button>
        </div>
      </div>

      <div v-if="activeView === 'removed'" class="digest-list">
        <p v-if="removedEntries.length === 0" class="digest-empty">
          No matching removed entries in recent commits.
        </p>
        <div
          v-for="item in removedEntries"
          :key="`${item.page}|${item.url}`"
          class="digest-row"
        >
          <div class="digest-row-main">
            <span class="digest-title">{{ item.title }}</span>
            <div class="digest-meta">
              <a :href="withBase(item.page)">{{ item.page }}</a>
              <span>•</span>
              <span>{{ item.date }}</span>
            </div>
          </div>
          <a
            :href="waybackSnapshotUrl(item.url)"
            target="_blank"
            rel="noopener noreferrer"
            class="digest-pin-btn"
          >
            Wayback
          </a>
        </div>
      </div>

      <div v-if="activeView === 'commits'" class="digest-list">
        <div
          v-for="commit in report.recentCommits"
          :key="commit.hash"
          class="digest-row"
        >
          <div class="digest-row-main">
            <div class="digest-title">{{ commit.subject }}</div>
            <div class="digest-meta">
              <span>{{ commit.date }}</span>
              <span>•</span>
              <span>{{ commit.shortHash }}</span>
              <span>•</span>
              <span>+{{ commit.addedCount }} / -{{ commit.removedCount }}</span>
            </div>
          </div>
        </div>
      </div>

      <div v-if="activeView === 'health'" class="digest-list">
        <p class="digest-meta">
          Checked URLs: {{ linkHealthMeta.checkedCount }}
          <span v-if="linkHealthMeta.checkedAt">
            • Last run:
            {{ new Date(linkHealthMeta.checkedAt).toLocaleString() }}
          </span>
        </p>
        <p v-if="flaggedHealthEntries.length === 0" class="digest-empty">
          No flagged domains right now. Run
          <code>pnpm check:links</code>
          or the scheduled health workflow to scan top links.
        </p>
        <div
          v-for="entry in flaggedHealthEntries"
          :key="entry.url"
          class="digest-row"
        >
          <div class="digest-row-main">
            <div class="digest-title">{{ entry.url }}</div>
            <div class="digest-meta">
              <span>{{ entry.status.toUpperCase() }}</span>
              <span v-if="entry.reason">• {{ entry.reason }}</span>
            </div>
          </div>
          <a
            :href="waybackSnapshotUrl(entry.url)"
            target="_blank"
            rel="noopener noreferrer"
            class="digest-pin-btn"
          >
            Wayback
          </a>
        </div>
      </div>
    </template>
  </div>
</template>

<style scoped>
.digest-root {
  display: flex;
  flex-direction: column;
  gap: 14px;
  margin-top: 16px;
}

.digest-stats {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(130px, 1fr));
  gap: 10px;
}

.digest-stat {
  display: flex;
  flex-direction: column;
  padding: 12px 14px;
  border-radius: 10px;
  border: 1px solid var(--vp-c-divider);
  background: var(--vp-c-bg-soft);
}

.digest-num {
  font-size: 20px;
  font-weight: 700;
  color: var(--vp-c-brand-1);
}

.digest-lbl {
  font-size: 12px;
  color: var(--vp-c-text-2);
}

.digest-controls {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.digest-tabs {
  display: flex;
  gap: 8px;
  overflow-x: auto;
}

.digest-tab {
  white-space: nowrap;
  padding: 7px 14px;
  border-radius: 999px;
  border: 1px solid var(--vp-c-divider);
  background: var(--vp-c-bg-soft);
  color: var(--vp-c-text-2);
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
}

.digest-tab.active {
  color: #fff;
  background: var(--vp-c-brand-1);
  border-color: var(--vp-c-brand-1);
}

.digest-search {
  width: 100%;
  padding: 8px 12px;
  border-radius: 8px;
  border: 1px solid var(--vp-c-divider);
  background: var(--vp-c-bg);
  color: var(--vp-c-text-1);
  font-size: 14px;
}

.digest-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.digest-row {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  align-items: center;
  gap: 10px;
  padding: 10px 14px;
  border-radius: 10px;
  border: 1px solid var(--vp-c-divider);
  background: var(--vp-c-bg-soft);
}

.digest-row-main {
  min-width: 0;
  flex: 1 1 220px;
}

.digest-title {
  font-weight: 600;
  word-break: break-word;
}

.digest-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  font-size: 12px;
  color: var(--vp-c-text-2);
}

.digest-pin-btn {
  padding: 6px 12px;
  border-radius: 8px;
  border: 1px solid var(--vp-c-divider);
  background: var(--vp-c-bg);
  color: var(--vp-c-text-1);
  font-size: 12px;
  font-weight: 600;
  text-decoration: none;
  cursor: pointer;
}

.digest-pin-btn.pinned {
  color: #f59e0b;
  border-color: rgba(245, 158, 11, 0.4);
}

.digest-empty {
  color: var(--vp-c-text-2);
  font-size: 14px;
}
</style>
