<script setup lang="ts">
import { useRoute } from 'vitepress'
import { nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import {
  archiveTodayUrl,
  copyTextToClipboard,
  ensureLinkHealthLoaded,
  getLinkHealth,
  linkHealthMap,
  waybackSnapshotUrl
} from '../composables/mirrorLinkHealth'
import {
  isPinnedUrl,
  loadVault,
  normalizeUrlKey,
  pinnedLinks,
  togglePinLink
} from '../composables/mirrorVault'

interface ActivePopover {
  url: string
  title: string
  page: string
  section: string
  top: number
  left: number
  healthReason?: string
  healthStatus?: 'warn' | 'down'
}

const route = useRoute()
const active = ref<ActivePopover | null>(null)
const copiedUrl = ref(false)
let enhanceToken = 0

function resolveSectionTitle(li: HTMLElement): string {
  const docRoot = li.closest('.vp-doc')
  if (!docRoot) return 'General'
  const headings = Array.from(
    docRoot.querySelectorAll<HTMLElement>('h2, h3, h4')
  )
  let current = 'General'
  for (const h of headings) {
    const pos = h.compareDocumentPosition(li)
    if (pos & Node.DOCUMENT_POSITION_FOLLOWING) {
      current = (h.textContent || '').replace(/#$/, '').trim() || current
    } else {
      break
    }
  }
  return current
}

function findPrimaryExternalAnchor(li: HTMLElement): HTMLAnchorElement | null {
  const anchors = Array.from(li.querySelectorAll<HTMLAnchorElement>('a[href]'))
  for (const anchor of anchors) {
    if (anchor.closest('.fmhy-item-tools')) continue
    const href = anchor.getAttribute('href') || ''
    if (!/^https?:\/\//i.test(href)) continue
    if (anchor.querySelector('span[class^="i-"]')) continue
    if (!anchor.textContent?.trim()) continue
    return anchor
  }
  return null
}

function updatePinButtonsInDom() {
  if (typeof document === 'undefined') return
  const buttons = document.querySelectorAll<HTMLButtonElement>(
    '.fmhy-pin-btn[data-fmhy-url]'
  )
  for (const btn of buttons) {
    const url = btn.dataset.fmhyUrl || ''
    const pinned = isPinnedUrl(url)
    btn.classList.toggle('is-pinned', pinned)
    btn.setAttribute('aria-pressed', String(pinned))
    btn.title = pinned ? 'Pinned in My Vault' : 'Pin to My Vault'
    btn.textContent = pinned ? '★' : '☆'
  }
}

function decorateChunk(items: HTMLElement[], startIdx: number, token: number) {
  if (token !== enhanceToken) return
  const page = route.path
  const end = Math.min(startIdx + 90, items.length)

  for (let i = startIdx; i < end; i++) {
    const li = items[i]
    if (li.dataset.fmhyEnhanced === '1') continue
    const primary = findPrimaryExternalAnchor(li)
    if (!primary) continue

    li.dataset.fmhyEnhanced = '1'
    const url = primary.href
    const title = primary.textContent?.trim() || url
    const health = getLinkHealth(url)

    const wrap = document.createElement('span')
    wrap.className = 'fmhy-item-tools'

    if (health) {
      const warn = document.createElement('span')
      warn.className = `fmhy-health-flag is-${health.status}`
      warn.title = health.reason || 'Domain check warning'
      warn.textContent = health.status === 'down' ? '⚠' : '!'
      wrap.appendChild(warn)
    }

    const pinBtn = document.createElement('button')
    pinBtn.type = 'button'
    pinBtn.className = 'fmhy-tool-btn fmhy-pin-btn'
    pinBtn.dataset.fmhyUrl = url
    pinBtn.dataset.fmhyTitle = title
    pinBtn.dataset.fmhyPage = page
    const pinned = isPinnedUrl(url)
    pinBtn.classList.toggle('is-pinned', pinned)
    pinBtn.setAttribute('aria-pressed', String(pinned))
    pinBtn.title = pinned ? 'Pinned in My Vault' : 'Pin to My Vault'
    pinBtn.textContent = pinned ? '★' : '☆'
    wrap.appendChild(pinBtn)

    const moreBtn = document.createElement('button')
    moreBtn.type = 'button'
    moreBtn.className = 'fmhy-tool-btn fmhy-more-btn'
    moreBtn.dataset.fmhyMoreUrl = url
    moreBtn.dataset.fmhyTitle = title
    moreBtn.dataset.fmhyPage = page
    moreBtn.title = 'Link options (Copy / Wayback / Archive)'
    moreBtn.textContent = '⋯'
    wrap.appendChild(moreBtn)

    // Place cleanly before nested sub-lists if present, otherwise at end of item.
    const nestedList = li.querySelector(':scope > ul, :scope > ol')
    if (nestedList) {
      li.insertBefore(wrap, nestedList)
    } else {
      li.appendChild(wrap)
    }
  }

  if (end < items.length) {
    requestAnimationFrame(() => decorateChunk(items, end, token))
  }
}

async function enhanceCurrentPage() {
  if (typeof document === 'undefined') return
  active.value = null
  const currentToken = ++enhanceToken
  await nextTick()
  if (currentToken !== enhanceToken) return

  const doc = document.querySelector('.VPDoc .vp-doc')
  if (!doc) return
  if (route.path.includes('recently-removed')) return

  const listItems = Array.from(doc.querySelectorAll<HTMLElement>('li'))
  if (listItems.length > 0) {
    decorateChunk(listItems, 0, currentToken)
  }
}

const handleDocumentClick = (e: MouseEvent) => {
  const target = e.target as HTMLElement | null
  if (!target) return

  const pinBtn = target.closest<HTMLButtonElement>('.fmhy-pin-btn')
  if (pinBtn) {
    e.preventDefault()
    e.stopPropagation()
    const li = pinBtn.closest<HTMLElement>('li')
    const url = pinBtn.dataset.fmhyUrl || ''
    const title = pinBtn.dataset.fmhyTitle || url
    const page = pinBtn.dataset.fmhyPage || route.path
    const section = li ? resolveSectionTitle(li) : 'General'
    togglePinLink({ url, title, page, section })
    updatePinButtonsInDom()
    return
  }

  const moreBtn = target.closest<HTMLButtonElement>('.fmhy-more-btn')
  if (moreBtn) {
    e.preventDefault()
    e.stopPropagation()
    const url = moreBtn.dataset.fmhyMoreUrl || ''
    if (
      active.value &&
      normalizeUrlKey(active.value.url) === normalizeUrlKey(url)
    ) {
      active.value = null
      return
    }
    const rect = moreBtn.getBoundingClientRect()
    const li = moreBtn.closest<HTMLElement>('li')
    const health = getLinkHealth(url)
    copiedUrl.value = false
    const popWidth = 236
    const left = Math.max(
      12,
      Math.min(rect.right - popWidth, window.innerWidth - popWidth - 12)
    )
    const top = Math.min(rect.bottom + 6, window.innerHeight - 230)
    active.value = {
      url,
      title: moreBtn.dataset.fmhyTitle || url,
      page: moreBtn.dataset.fmhyPage || route.path,
      section: li ? resolveSectionTitle(li) : 'General',
      top,
      left,
      healthReason: health?.reason,
      healthStatus: health?.status
    }
    return
  }

  if (active.value && !target.closest('.fmhy-link-popover')) {
    active.value = null
  }
}

const handleKeyDown = (e: KeyboardEvent) => {
  if (e.key === 'Escape') active.value = null
}

const copyActiveUrl = async () => {
  if (!active.value) return
  const ok = await copyTextToClipboard(active.value.url)
  copiedUrl.value = ok
  if (ok) {
    setTimeout(() => {
      copiedUrl.value = false
    }, 1500)
  }
}

const toggleActivePin = () => {
  if (!active.value) return
  togglePinLink(active.value)
  updatePinButtonsInDom()
}

watch(
  () => route.path,
  () => {
    void enhanceCurrentPage()
  }
)

watch(
  () => pinnedLinks.value.length,
  () => {
    updatePinButtonsInDom()
  }
)

watch(
  () => linkHealthMap.value.size,
  () => {
    // Re-apply health flags if health report finished fetching after DOM render
    if (typeof document !== 'undefined') {
      document
        .querySelectorAll<HTMLElement>('li[data-fmhy-enhanced="1"]')
        .forEach((li) => {
          delete li.dataset.fmhyEnhanced
          li.querySelector('.fmhy-item-tools')?.remove()
        })
      void enhanceCurrentPage()
    }
  }
)

onMounted(() => {
  loadVault()
  void ensureLinkHealthLoaded()
  void enhanceCurrentPage()
  document.addEventListener('click', handleDocumentClick)
  document.addEventListener('keydown', handleKeyDown)
})

onBeforeUnmount(() => {
  document.removeEventListener('click', handleDocumentClick)
  document.removeEventListener('keydown', handleKeyDown)
})
</script>

<template>
  <Teleport to="body">
    <div
      v-if="active"
      class="fmhy-link-popover"
      :style="{ top: `${active.top}px`, left: `${active.left}px` }"
      role="dialog"
      aria-label="Link helper actions"
    >
      <div class="fmhy-pop-title" :title="active.title">
        {{ active.title }}
      </div>
      <div v-if="active.healthStatus" class="fmhy-pop-health">
        Status warning: {{ active.healthReason || 'Check failed' }}
      </div>

      <button type="button" class="fmhy-pop-item" @click="toggleActivePin">
        <span class="i-lucide:star text-sm" aria-hidden="true" />
        <span>
          {{
            isPinnedUrl(active.url) ? 'Remove from Vault' : 'Pin to My Vault'
          }}
        </span>
      </button>

      <button type="button" class="fmhy-pop-item" @click="copyActiveUrl">
        <span class="i-lucide:copy text-sm" aria-hidden="true" />
        <span>{{ copiedUrl ? 'Copied URL!' : 'Copy Direct URL' }}</span>
      </button>

      <a
        :href="waybackSnapshotUrl(active.url)"
        target="_blank"
        rel="noopener noreferrer"
        class="fmhy-pop-item"
        @click="active = null"
      >
        <span class="i-lucide:history text-sm" aria-hidden="true" />
        <span>Wayback Machine Snapshot</span>
      </a>

      <a
        :href="archiveTodayUrl(active.url)"
        target="_blank"
        rel="noopener noreferrer"
        class="fmhy-pop-item"
        @click="active = null"
      >
        <span class="i-lucide:archive text-sm" aria-hidden="true" />
        <span>Archive.today Mirror</span>
      </a>
    </div>
  </Teleport>
</template>

<style>
.fmhy-item-tools {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  margin-left: 6px;
  vertical-align: middle;
}

.fmhy-tool-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 22px;
  height: 22px;
  padding: 0 4px;
  border-radius: 6px;
  border: none;
  background: transparent;
  color: var(--vp-c-text-3);
  font-size: 13px;
  line-height: 1;
  cursor: pointer;
  opacity: 0.72;
  transition:
    opacity 0.15s ease,
    color 0.15s ease,
    background-color 0.15s ease;
}

.fmhy-tool-btn:hover,
.fmhy-tool-btn:focus-visible {
  opacity: 1;
  color: var(--vp-c-text-1);
  background: var(--vp-c-default-soft);
}

.fmhy-pin-btn.is-pinned {
  opacity: 1;
  color: #f59e0b;
}

.fmhy-health-flag {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 0 4px;
  border-radius: 5px;
  font-size: 11px;
  font-weight: 700;
  color: #f59e0b;
  background: rgba(245, 158, 11, 0.14);
}

.fmhy-health-flag.is-down {
  color: #ef4444;
  background: rgba(239, 68, 68, 0.14);
}

.fmhy-link-popover {
  position: fixed;
  z-index: 80;
  width: 236px;
  padding: 8px;
  border-radius: 12px;
  border: 1px solid var(--vp-c-divider);
  background: var(--vp-c-bg-elv);
  box-shadow: 0 12px 32px rgba(0, 0, 0, 0.22);
}

.fmhy-pop-title {
  padding: 4px 8px 6px;
  font-size: 12px;
  font-weight: 600;
  color: var(--vp-c-text-1);
  border-bottom: 1px solid var(--vp-c-divider);
  margin-bottom: 4px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.fmhy-pop-health {
  margin: 4px 4px 6px;
  padding: 4px 8px;
  border-radius: 6px;
  font-size: 11px;
  color: #f59e0b;
  background: rgba(245, 158, 11, 0.12);
}

.fmhy-pop-item {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
  padding: 8px;
  border-radius: 8px;
  font-size: 13px;
  color: var(--vp-c-text-1);
  background: transparent;
  border: none;
  text-decoration: none;
  text-align: left;
  cursor: pointer;
}

.fmhy-pop-item:hover {
  background: var(--vp-c-default-soft);
}
</style>
