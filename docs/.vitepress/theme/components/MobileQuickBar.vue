<script setup lang="ts">
import { useWindowScroll } from '@vueuse/core'
import { useData, useRoute, useRouter, withBase } from 'vitepress'
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { isStudioOpen } from '../composables/mirrorAppearance'
import { getAlternateMirrorInfo } from '../composables/mirrorLinkHealth'
import { loadVault, pinnedLinks } from '../composables/mirrorVault'

const { frontmatter } = useData()
const route = useRoute()
const router = useRouter()
const { y } = useWindowScroll()

const isStarredOnly = ref(false)
const isOnline = ref(true)
let observer: MutationObserver | undefined

const isVisible = computed(() => frontmatter.value.layout !== false)
const showScrollTop = computed(() => y.value > 380)
const isVaultActive = computed(() =>
  route.path.replace(/\/$/, '').endsWith('/my-vault')
)
const isUpdatesActive = computed(() =>
  route.path.replace(/\/$/, '').endsWith('/mirror-updates')
)

const syncDocumentState = () => {
  if (typeof document === 'undefined') return
  isStarredOnly.value =
    document.documentElement.classList.contains('starred-only')
}

const syncOnlineState = () => {
  if (typeof navigator === 'undefined') return
  isOnline.value = navigator.onLine
}

onMounted(() => {
  loadVault()
  syncDocumentState()
  syncOnlineState()
  observer = new MutationObserver(syncDocumentState)
  observer.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ['class']
  })
  window.addEventListener('online', syncOnlineState)
  window.addEventListener('offline', syncOnlineState)
})

onBeforeUnmount(() => {
  observer?.disconnect()
  window.removeEventListener('online', syncOnlineState)
  window.removeEventListener('offline', syncOnlineState)
})

const openMenu = () => {
  const trigger = document.querySelector<HTMLElement>(
    '.VPLocalNav .menu, .VPNavBarHamburger'
  )
  trigger?.click()
}

const openSearch = () => {
  const searchBtn = document.querySelector<HTMLElement>('.DocSearch-Button')
  searchBtn?.click()
}

const toggleStarred = () => {
  const next = !document.documentElement.classList.contains('starred-only')
  document.documentElement.classList.toggle('starred-only', next)
  isStarredOnly.value = next
}

const goTo = (path: string) => {
  router.go(withBase(path))
}

const alternateMirror = computed(() => getAlternateMirrorInfo())

const scrollToTop = () => {
  window.scrollTo({ top: 0, behavior: 'smooth' })
}

const switchMirror = () => {
  const target = alternateMirror.value.targetUrl
  if (target) window.location.href = target
}
</script>

<template>
  <button
    v-if="isVisible && showScrollTop"
    type="button"
    class="fmhy-scroll-top-fab"
    aria-label="Scroll to top"
    @click="scrollToTop"
  >
    <span class="i-lucide:arrow-up text-base" aria-hidden="true" />
  </button>

  <nav
    v-if="isVisible"
    class="fmhy-mobile-quickbar"
    aria-label="Mobile quick actions"
  >
    <button type="button" class="fmhy-qbar-btn" @click="openMenu">
      <span class="i-lucide:menu text-lg" aria-hidden="true" />
      <span>Menu</span>
    </button>

    <button type="button" class="fmhy-qbar-btn" @click="openSearch">
      <span class="i-lucide:search text-lg" aria-hidden="true" />
      <span>Search</span>
    </button>

    <button
      type="button"
      class="fmhy-qbar-btn"
      :class="{ 'is-active': isStarredOnly }"
      :aria-pressed="isStarredOnly"
      @click="toggleStarred"
    >
      <span class="i-lucide:star text-lg" aria-hidden="true" />
      <span>Starred</span>
    </button>

    <button
      type="button"
      class="fmhy-qbar-btn"
      :class="{ 'is-active': isStudioOpen }"
      @click="isStudioOpen = !isStudioOpen"
    >
      <span class="i-lucide:palette text-lg" aria-hidden="true" />
      <span>Studio</span>
    </button>

    <button
      type="button"
      class="fmhy-qbar-btn"
      :class="{ 'is-active': isVaultActive }"
      @click="goTo('/my-vault')"
    >
      <span class="relative inline-flex items-center">
        <span class="i-lucide:bookmark text-lg" aria-hidden="true" />
        <span v-if="pinnedLinks.length > 0" class="fmhy-qbar-badge">
          {{ pinnedLinks.length > 99 ? '99+' : pinnedLinks.length }}
        </span>
      </span>
      <span>Vault</span>
    </button>

    <button
      type="button"
      class="fmhy-qbar-btn"
      :class="{ 'is-active': isUpdatesActive }"
      @click="goTo('/mirror-updates')"
    >
      <span class="relative inline-flex items-center">
        <span class="i-lucide:sparkles text-lg" aria-hidden="true" />
        <span
          v-if="!isOnline"
          class="fmhy-offline-dot"
          title="Offline mode"
          aria-label="Offline"
        />
      </span>
      <span>{{ isOnline ? 'Updates' : 'Offline' }}</span>
    </button>

    <button
      type="button"
      class="fmhy-qbar-btn"
      :title="alternateMirror.label"
      @click="switchMirror"
    >
      <span class="i-lucide:arrow-right-left text-lg" aria-hidden="true" />
      <span>{{ alternateMirror.shortLabel }}</span>
    </button>
  </nav>
</template>

<style scoped>
.fmhy-mobile-quickbar {
  position: fixed;
  left: 0;
  right: 0;
  bottom: 0;
  z-index: 45;
  display: grid;
  grid-template-columns: repeat(7, minmax(0, 1fr));
  align-items: center;
  gap: 2px;
  padding: 6px 6px max(6px, env(safe-area-inset-bottom));
  background: color-mix(in srgb, var(--vp-c-bg-elv) 90%, transparent);
  backdrop-filter: blur(14px);
  -webkit-backdrop-filter: blur(14px);
  border-top: 1px solid var(--vp-c-divider);
  box-shadow: 0 -4px 18px rgba(0, 0, 0, 0.08);
}

.fmhy-qbar-btn {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 2px;
  min-height: 44px;
  padding: 4px 2px;
  border-radius: 10px;
  font-size: 11px;
  font-weight: 500;
  color: var(--vp-c-text-2);
  background: transparent;
  border: none;
  cursor: pointer;
  transition:
    color 0.15s ease,
    background-color 0.15s ease;
}

.fmhy-qbar-btn:active {
  transform: scale(0.96);
}

.fmhy-qbar-btn.is-active {
  color: var(--vp-c-brand-1);
  background: var(--vp-c-brand-soft);
}

.fmhy-qbar-badge {
  position: absolute;
  top: -5px;
  right: -10px;
  min-width: 16px;
  height: 16px;
  padding: 0 4px;
  border-radius: 999px;
  font-size: 10px;
  font-weight: 700;
  line-height: 16px;
  text-align: center;
  color: #fff;
  background: var(--vp-c-brand-1);
}

.fmhy-offline-dot {
  position: absolute;
  top: -2px;
  right: -4px;
  width: 8px;
  height: 8px;
  border-radius: 999px;
  background: #f59e0b;
}

.fmhy-scroll-top-fab {
  position: fixed;
  right: 14px;
  bottom: calc(68px + env(safe-area-inset-bottom));
  z-index: 44;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 40px;
  height: 40px;
  border-radius: 999px;
  border: 1px solid var(--vp-c-divider);
  background: var(--vp-c-bg-elv);
  color: var(--vp-c-text-1);
  box-shadow: 0 6px 18px rgba(0, 0, 0, 0.16);
  cursor: pointer;
}

@media (min-width: 960px) {
  .fmhy-mobile-quickbar {
    display: none;
  }

  .fmhy-scroll-top-fab {
    bottom: 24px;
    right: 24px;
  }
}
</style>

<style>
@media (max-width: 959px) {
  .VPContent {
    padding-bottom: calc(74px + env(safe-area-inset-bottom)) !important;
  }
}
</style>
