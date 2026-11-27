<script setup lang="ts">
import type { FontCategoryCode } from '../data/fontsCatalog'
import type { ThemeMood, WallpaperMotif } from '../themes/mirrorThemes'
import type { DisplayMode } from '../themes/types'
import { useData } from 'vitepress'
import { computed, onMounted, ref } from 'vue'
import {
  type AnimatedBgMode,
  appearanceSettings,
  applyMirrorProfile,
  BUILTIN_PROFILES,
  customProfiles,
  deleteCustomProfile,
  getAllProfiles,
  loadAppearanceSettings,
  randomizeMirrorThemeAndFont,
  resetMirrorAppearance,
  saveCurrentAsProfile,
  updateMirrorAppearance
} from '../composables/mirrorAppearance'
import { copyTextToClipboard } from '../composables/mirrorLinkHealth'
import { FONT_CATEGORY_MAP, getFontCatalog } from '../data/fontsCatalog'
import {
  buildCardPreviewStyle,
  buildMirrorWallpaper,
  getAllMirrorThemes,
  MIRROR_THEME_COUNT,
  PALETTE_FAMILIES,
  THEME_MOODS,
  WALLPAPER_MOTIFS
} from '../themes/mirrorThemes'
import { useTheme } from '../themes/themeHandler'
import { revealThemeChange } from '../themes/themeTransition'

withDefaults(defineProps<{ embedded?: boolean }>(), {
  embedded: false
})

const emit = defineEmits<{ close: [] }>()

type StudioTab = 'themes' | 'fonts' | 'colors' | 'wallpaper' | 'profiles'
const activeTab = ref<StudioTab>('themes')
const profileNameDraft = ref('')

const ANIMATED_BG_OPTIONS: { id: AnimatedBgMode; label: string }[] = [
  { id: 'none', label: 'Off (Static)' },
  { id: 'starfield', label: 'Drifting Starfield' },
  { id: 'bokeh', label: 'Floating Bokeh' },
  { id: 'matrix', label: 'Matrix Rain' },
  { id: 'grid', label: 'Synthwave Horizon Grid' }
]

const handleSaveProfile = () => {
  if (!profileNameDraft.value.trim()) return
  saveCurrentAsProfile(profileNameDraft.value)
  profileNameDraft.value = ''
}

const allProfiles = computed(() => getAllProfiles())

const { mode, amoledEnabled, setAppearance } = useTheme()
const { isDark } = useData()

// Theme browser filters & pagination
const themeSearch = ref('')
const themeFamily = ref('all')
const themeMotif = ref<'all' | WallpaperMotif>('all')
const themeMood = ref<'all' | ThemeMood>('all')
const themePage = ref(1)
const THEMES_PER_PAGE = 24

// Font browser filters & pagination
const fontSearch = ref('')
const fontCategory = ref<'all' | FontCategoryCode>('all')
const fontTarget = ref<'body' | 'mono'>('body')
const fontPage = ref(1)
const FONTS_PER_PAGE = 30

// Custom wallpaper URL input + flash state
const customWpInput = ref('')
const wpError = ref('')

const allThemes = computed(() => getAllMirrorThemes())
const allFonts = computed(() => getFontCatalog())

const filteredThemes = computed(() => {
  const q = themeSearch.value.trim().toLowerCase()
  return allThemes.value.filter((item) => {
    if (themeFamily.value !== 'all' && item.familyId !== themeFamily.value)
      return false
    if (themeMotif.value !== 'all' && item.motif !== themeMotif.value)
      return false
    if (themeMood.value !== 'all' && item.mood !== themeMood.value) return false
    if (q) {
      return (
        item.name.toLowerCase().includes(q) ||
        item.id.toLowerCase().includes(q) ||
        item.motifLabel.toLowerCase().includes(q) ||
        item.familyName.toLowerCase().includes(q)
      )
    }
    return true
  })
})

const totalThemePages = computed(() =>
  Math.max(1, Math.ceil(filteredThemes.value.length / THEMES_PER_PAGE))
)

const pagedThemes = computed(() => {
  const safePage = Math.min(themePage.value, totalThemePages.value)
  const start = (safePage - 1) * THEMES_PER_PAGE
  return filteredThemes.value.slice(start, start + THEMES_PER_PAGE)
})

const filteredFonts = computed(() => {
  const q = fontSearch.value.trim().toLowerCase()
  return allFonts.value.filter((item) => {
    if (fontCategory.value !== 'all' && item.code !== fontCategory.value)
      return false
    if (q && !item.family.toLowerCase().includes(q)) return false
    return true
  })
})

const totalFontPages = computed(() =>
  Math.max(1, Math.ceil(filteredFonts.value.length / FONTS_PER_PAGE))
)

const pagedFonts = computed(() => {
  const safePage = Math.min(fontPage.value, totalFontPages.value)
  const start = (safePage - 1) * FONTS_PER_PAGE
  return filteredFonts.value.slice(start, start + FONTS_PER_PAGE)
})

const currentDisplayMode = computed<DisplayMode>(() => mode.value ?? 'light')

onMounted(() => {
  loadAppearanceSettings()
  customWpInput.value = appearanceSettings.value.customWallpaperUrl
})

const resetThemePage = () => {
  themePage.value = 1
}

const resetFontPage = () => {
  fontPage.value = 1
}

const selectMirrorTheme = (id: string) => {
  updateMirrorAppearance({ mirrorThemeId: id, wallpaperEnabled: true })
}

const getThemeThumbStyle = (item: (typeof allThemes.value)[number]) => {
  const base = buildCardPreviewStyle(item, currentDisplayMode.value)
  const wp = buildMirrorWallpaper(item, currentDisplayMode.value)
  return {
    ...base,
    backgroundImage: wp.backgroundImage,
    backgroundSize: wp.backgroundSize,
    backgroundRepeat: wp.backgroundRepeat
  }
}

const selectFont = (family: string) => {
  const value = family === 'Default Theme Font' ? '' : family
  if (fontTarget.value === 'mono') {
    updateMirrorAppearance({ fontMono: value })
  } else {
    updateMirrorAppearance({ fontBody: value })
  }
}

const pickRandomFont = () => {
  const pool =
    filteredFonts.value.length > 0 ? filteredFonts.value : allFonts.value
  const picked = pool[Math.floor(Math.random() * pool.length)]
  if (picked) selectFont(picked.family)
}

const switchDisplayMode = async (
  nextMode: DisplayMode,
  amoled: boolean,
  event: MouseEvent
) => {
  await revealThemeChange(event, nextMode === 'dark', () => {
    setAppearance(nextMode, amoled)
    isDark.value = nextMode === 'dark'
  })
}

const ACCENT_SWATCHES = [
  '#3b82f6',
  '#8b5cf6',
  '#ec4899',
  '#ef4444',
  '#f59e0b',
  '#10b981',
  '#06b6d4',
  '#6366f1',
  '#84cc16',
  '#f97316',
  '#14b8a6',
  '#a855f7'
]

const FONT_SIZE_PRESETS = [
  { label: 'Compact (14px)', size: 14 },
  { label: 'Default (16px)', size: 16 },
  { label: 'Comfort (18px)', size: 18 },
  { label: 'Large (20px)', size: 20 },
  { label: 'XL (22px)', size: 22 }
]

const applyCustomWallpaperUrl = () => {
  wpError.value = ''
  const raw = customWpInput.value.trim()
  if (!raw) {
    updateMirrorAppearance({ customWallpaperUrl: '' })
    return
  }
  if (!/^https?:\/\//i.test(raw) && !raw.startsWith('data:image/')) {
    wpError.value = 'Enter a valid https:// image URL or upload an image file.'
    return
  }
  updateMirrorAppearance({ customWallpaperUrl: raw, wallpaperEnabled: true })
}

const clearCustomWallpaper = () => {
  customWpInput.value = ''
  applyCustomWallpaperUrl()
}

const handleWallpaperFile = (e: Event) => {
  wpError.value = ''
  const input = e.target as HTMLInputElement
  const file = input.files?.[0]
  if (!file) return
  if (file.size > 1_500_000) {
    wpError.value =
      'Choose an image under 1.5 MB so browser storage stays fast.'
    input.value = ''
    return
  }
  const reader = new FileReader()
  reader.onload = () => {
    const result = typeof reader.result === 'string' ? reader.result : ''
    if (result) {
      customWpInput.value = result
      updateMirrorAppearance({
        customWallpaperUrl: result,
        wallpaperEnabled: true
      })
    }
  }
  reader.readAsDataURL(file)
  input.value = ''
}

const activeSummaryText = computed(() => {
  const s = appearanceSettings.value
  return [
    s.mirrorThemeId ? `Theme ${s.mirrorThemeId}` : 'Default Theme',
    s.fontBody || 'Default Font',
    `${s.fontSizePx}px`
  ].join(' · ')
})

const copyCurrentConfig = async () => {
  await copyTextToClipboard(JSON.stringify(appearanceSettings.value, null, 2))
}
</script>

<template>
  <div class="studio-shell" :class="{ 'is-embedded': embedded }">
    <div class="studio-header">
      <div>
        <h2 class="studio-title">Theme, Wallpaper, Color &amp; Font Studio</h2>
        <div class="studio-sub">
          {{ MIRROR_THEME_COUNT.toLocaleString() }} themes ·
          {{ allFonts.length.toLocaleString() }} fonts · {{ activeSummaryText }}
        </div>
      </div>

      <div class="studio-head-actions">
        <button
          type="button"
          class="studio-btn primary"
          @click="randomizeMirrorThemeAndFont(true)"
        >
          🎲 Surprise Me
        </button>
        <button type="button" class="studio-btn" @click="resetMirrorAppearance">
          Reset
        </button>
        <button
          v-if="!embedded"
          type="button"
          class="studio-btn"
          aria-label="Close Studio"
          @click="emit('close')"
        >
          ✕ Close
        </button>
      </div>
    </div>

    <!-- Quick Mode + Live Font Size Strip -->
    <div class="studio-quick-bar">
      <div class="studio-mode-group">
        <button
          type="button"
          class="studio-pill-btn"
          :class="{ active: currentDisplayMode === 'light' }"
          @click="switchDisplayMode('light', false, $event)"
        >
          ☀️ Light
        </button>
        <button
          type="button"
          class="studio-pill-btn"
          :class="{ active: currentDisplayMode === 'dark' && !amoledEnabled }"
          @click="switchDisplayMode('dark', false, $event)"
        >
          🌙 Dark
        </button>
        <button
          type="button"
          class="studio-pill-btn"
          :class="{ active: currentDisplayMode === 'dark' && amoledEnabled }"
          @click="switchDisplayMode('dark', true, $event)"
        >
          🖤 AMOLED
        </button>
      </div>

      <div class="studio-size-quick">
        <span class="studio-label">Font Size:</span>
        <button
          type="button"
          class="studio-step-btn"
          @click="
            updateMirrorAppearance({
              fontSizePx: Math.max(12, appearanceSettings.fontSizePx - 1)
            })
          "
        >
          A-
        </button>
        <strong class="studio-size-readout">
          {{ appearanceSettings.fontSizePx }}px
        </strong>
        <button
          type="button"
          class="studio-step-btn"
          @click="
            updateMirrorAppearance({
              fontSizePx: Math.min(26, appearanceSettings.fontSizePx + 1)
            })
          "
        >
          A+
        </button>
      </div>
    </div>

    <div class="studio-tabs" role="tablist">
      <button
        type="button"
        class="studio-tab"
        :class="{ active: activeTab === 'themes' }"
        @click="activeTab = 'themes'"
      >
        🎨 Themes ({{ MIRROR_THEME_COUNT.toLocaleString() }})
      </button>
      <button
        type="button"
        class="studio-tab"
        :class="{ active: activeTab === 'fonts' }"
        @click="activeTab = 'fonts'"
      >
        🔤 Fonts ({{ allFonts.length.toLocaleString() }})
      </button>
      <button
        type="button"
        class="studio-tab"
        :class="{ active: activeTab === 'colors' }"
        @click="activeTab = 'colors'"
      >
        🖌️ Colors &amp; Size
      </button>
      <button
        type="button"
        class="studio-tab"
        :class="{ active: activeTab === 'wallpaper' }"
        @click="activeTab = 'wallpaper'"
      >
        🖼️ Wallpaper
      </button>
      <button
        type="button"
        class="studio-tab"
        :class="{ active: activeTab === 'profiles' }"
        @click="activeTab = 'profiles'"
      >
        ✨ Profiles &amp; Auto
      </button>
    </div>

    <!-- TAB 1: 1,200 Unique Themes with Procedural Wallpapers -->
    <div v-if="activeTab === 'themes'" class="studio-body">
      <div class="studio-filters">
        <input
          v-model="themeSearch"
          type="search"
          class="studio-input"
          placeholder="Search 1,200+ themes (e.g. Cyber, Sakura, Circuit, Topo)…"
          @input="resetThemePage"
        />
        <select
          v-model="themeFamily"
          class="studio-select"
          @change="resetThemePage"
        >
          <option value="all">All 25 Palettes</option>
          <option v-for="fam in PALETTE_FAMILIES" :key="fam.id" :value="fam.id">
            {{ fam.name }}
          </option>
        </select>
        <select
          v-model="themeMotif"
          class="studio-select"
          @change="resetThemePage"
        >
          <option value="all">All 16 Wallpapers</option>
          <option
            v-for="motif in WALLPAPER_MOTIFS"
            :key="motif.id"
            :value="motif.id"
          >
            {{ motif.label }}
          </option>
        </select>
        <select
          v-model="themeMood"
          class="studio-select"
          @change="resetThemePage"
        >
          <option value="all">All Moods</option>
          <option v-for="m in THEME_MOODS" :key="m" :value="m">{{ m }}</option>
        </select>
      </div>

      <div class="studio-pager-bar">
        <span class="studio-meta">
          Showing {{ filteredThemes.length }} matching themes (Page
          {{ themePage }}/{{ totalThemePages }})
        </span>
        <div class="studio-pager-btns">
          <button
            type="button"
            class="studio-btn small"
            :disabled="themePage <= 1"
            @click="themePage--"
          >
            ← Prev
          </button>
          <button
            type="button"
            class="studio-btn small"
            :disabled="themePage >= totalThemePages"
            @click="themePage++"
          >
            Next →
          </button>
        </div>
      </div>

      <div class="studio-theme-grid">
        <button
          v-for="item in pagedThemes"
          :key="item.id"
          type="button"
          class="studio-theme-card"
          :class="{ active: appearanceSettings.mirrorThemeId === item.id }"
          :style="getThemeThumbStyle(item)"
          @click="selectMirrorTheme(item.id)"
        >
          <span
            class="studio-theme-dot"
            :style="{
              background: `hsl(${item.hue} ${item.sat}% 56%)`
            }"
          />
          <span class="studio-theme-name">{{ item.name }}</span>
          <span class="studio-theme-id">#{{ item.index }}</span>
        </button>
      </div>

      <div class="studio-pager-bar">
        <button
          type="button"
          class="studio-btn small"
          :disabled="themePage <= 1"
          @click="themePage--"
        >
          ← Prev Page
        </button>
        <span class="studio-meta">
          Page {{ themePage }} of {{ totalThemePages }}
        </span>
        <button
          type="button"
          class="studio-btn small"
          :disabled="themePage >= totalThemePages"
          @click="themePage++"
        >
          Next Page →
        </button>
      </div>
    </div>

    <!-- TAB 2: 2,070+ Verified Fonts -->
    <div v-if="activeTab === 'fonts'" class="studio-body">
      <div class="studio-preview-box">
        <div class="studio-meta">
          Live Preview — Body:
          <strong>{{ appearanceSettings.fontBody || 'Default' }}</strong>
          · Code:
          <strong>{{ appearanceSettings.fontMono || 'Default' }}</strong>
        </div>
        <p class="studio-font-sample">
          The quick brown fox jumps over 123 streaming, privacy &amp; tool links
          at {{ appearanceSettings.fontSizePx }}px.
        </p>
      </div>

      <div class="studio-filters">
        <input
          v-model="fontSearch"
          type="search"
          class="studio-input"
          placeholder="Search 2,070+ fonts (e.g. Inter, Poppins, Fira, Roboto, Lora)…"
          @input="resetFontPage"
        />
        <select
          v-model="fontCategory"
          class="studio-select"
          @change="resetFontPage"
        >
          <option value="all">All Categories ({{ allFonts.length }})</option>
          <option
            v-for="(label, code) in FONT_CATEGORY_MAP"
            :key="code"
            :value="code"
          >
            {{ label }}
          </option>
        </select>
        <button type="button" class="studio-btn" @click="pickRandomFont">
          🎲 Random Font
        </button>
      </div>

      <div class="studio-target-row">
        <span class="studio-meta">Apply selected font to:</span>
        <button
          type="button"
          class="studio-pill-btn"
          :class="{ active: fontTarget === 'body' }"
          @click="fontTarget = 'body'"
        >
          Body &amp; UI Text
        </button>
        <button
          type="button"
          class="studio-pill-btn"
          :class="{ active: fontTarget === 'mono' }"
          @click="fontTarget = 'mono'"
        >
          Code / URLs (Mono)
        </button>
        <label class="studio-checkbox">
          <input
            type="checkbox"
            :checked="appearanceSettings.applyFontToHeadings"
            @change="
              updateMirrorAppearance({
                applyFontToHeadings: ($event.target as HTMLInputElement).checked
              })
            "
          />
          <span>Also apply Body font to headings</span>
        </label>
      </div>

      <div class="studio-pager-bar">
        <span class="studio-meta">
          {{ filteredFonts.length }} fonts (Page {{ fontPage }}/{{
            totalFontPages
          }})
        </span>
        <div class="studio-pager-btns">
          <button
            type="button"
            class="studio-btn small"
            :disabled="fontPage <= 1"
            @click="fontPage--"
          >
            ← Prev
          </button>
          <button
            type="button"
            class="studio-btn small"
            :disabled="fontPage >= totalFontPages"
            @click="fontPage++"
          >
            Next →
          </button>
        </div>
      </div>

      <div class="studio-font-grid">
        <button
          v-for="font in pagedFonts"
          :key="font.family"
          type="button"
          class="studio-font-card"
          :class="{
            active:
              fontTarget === 'mono'
                ? appearanceSettings.fontMono === font.family
                : (appearanceSettings.fontBody || 'Default Theme Font') ===
                  font.family
          }"
          @click="selectFont(font.family)"
        >
          <span class="studio-font-name">{{ font.family }}</span>
          <span class="studio-font-cat">
            {{ font.isSystem ? 'system' : font.category }}
          </span>
        </button>
      </div>
    </div>

    <!-- TAB 3: Custom Colors & Typography Size Controls -->
    <div v-if="activeTab === 'colors'" class="studio-body">
      <div class="studio-panel-card">
        <h3>Font Size &amp; Reading Comfort</h3>
        <div class="studio-slider-row">
          <label>
            Font Size:
            <strong>{{ appearanceSettings.fontSizePx }}px</strong>
          </label>
          <input
            type="range"
            min="12"
            max="24"
            step="1"
            :value="appearanceSettings.fontSizePx"
            @input="
              updateMirrorAppearance({
                fontSizePx: Number(($event.target as HTMLInputElement).value)
              })
            "
          />
        </div>

        <div class="studio-btn-row">
          <button
            v-for="p in FONT_SIZE_PRESETS"
            :key="p.size"
            type="button"
            class="studio-pill-btn"
            :class="{ active: appearanceSettings.fontSizePx === p.size }"
            @click="updateMirrorAppearance({ fontSizePx: p.size })"
          >
            {{ p.label }}
          </button>
        </div>

        <div class="studio-slider-row">
          <label>
            Line Spacing:
            <strong>{{ appearanceSettings.lineHeight.toFixed(2) }}</strong>
          </label>
          <input
            type="range"
            min="1.3"
            max="2.1"
            step="0.05"
            :value="appearanceSettings.lineHeight"
            @input="
              updateMirrorAppearance({
                lineHeight: Number(($event.target as HTMLInputElement).value)
              })
            "
          />
        </div>

        <div class="studio-slider-row">
          <label>
            Letter Spacing:
            <strong>
              {{ appearanceSettings.letterSpacingEm.toFixed(2) }}em
            </strong>
          </label>
          <input
            type="range"
            min="-0.03"
            max="0.08"
            step="0.01"
            :value="appearanceSettings.letterSpacingEm"
            @input="
              updateMirrorAppearance({
                letterSpacingEm: Number(
                  ($event.target as HTMLInputElement).value
                )
              })
            "
          />
        </div>
      </div>

      <div class="studio-panel-card">
        <h3>Custom Color Overrides</h3>
        <div class="studio-swatch-row">
          <button
            v-for="hex in ACCENT_SWATCHES"
            :key="hex"
            type="button"
            class="studio-swatch"
            :class="{ active: appearanceSettings.brandColor === hex }"
            :style="{ backgroundColor: hex }"
            :aria-label="`Set accent color ${hex}`"
            @click="updateMirrorAppearance({ brandColor: hex })"
          />
        </div>

        <div class="studio-color-grid">
          <div class="studio-color-field">
            <label>Brand / Accent Color</label>
            <div class="studio-color-inputs">
              <input
                type="color"
                :value="appearanceSettings.brandColor || '#3b82f6'"
                @input="
                  updateMirrorAppearance({
                    brandColor: ($event.target as HTMLInputElement).value
                  })
                "
              />
              <input
                type="text"
                class="studio-input"
                placeholder="#3b82f6 or empty"
                :value="appearanceSettings.brandColor"
                @change="
                  updateMirrorAppearance({
                    brandColor: ($event.target as HTMLInputElement).value
                  })
                "
              />
              <button
                type="button"
                class="studio-btn small"
                @click="updateMirrorAppearance({ brandColor: '' })"
              >
                Clear
              </button>
            </div>
          </div>

          <div class="studio-color-field">
            <label>Body Text Color</label>
            <div class="studio-color-inputs">
              <input
                type="color"
                :value="appearanceSettings.textColor || '#e5e7eb'"
                @input="
                  updateMirrorAppearance({
                    textColor: ($event.target as HTMLInputElement).value
                  })
                "
              />
              <input
                type="text"
                class="studio-input"
                placeholder="Theme default"
                :value="appearanceSettings.textColor"
                @change="
                  updateMirrorAppearance({
                    textColor: ($event.target as HTMLInputElement).value
                  })
                "
              />
              <button
                type="button"
                class="studio-btn small"
                @click="updateMirrorAppearance({ textColor: '' })"
              >
                Clear
              </button>
            </div>
          </div>

          <div class="studio-color-field">
            <label>Page Surface Background</label>
            <div class="studio-color-inputs">
              <input
                type="color"
                :value="appearanceSettings.surfaceColor || '#111827'"
                @input="
                  updateMirrorAppearance({
                    surfaceColor: ($event.target as HTMLInputElement).value
                  })
                "
              />
              <input
                type="text"
                class="studio-input"
                placeholder="Theme default"
                :value="appearanceSettings.surfaceColor"
                @change="
                  updateMirrorAppearance({
                    surfaceColor: ($event.target as HTMLInputElement).value
                  })
                "
              />
              <button
                type="button"
                class="studio-btn small"
                @click="updateMirrorAppearance({ surfaceColor: '' })"
              >
                Clear
              </button>
            </div>
          </div>

          <div class="studio-color-field">
            <label>Wiki Link Highlight Color</label>
            <div class="studio-color-inputs">
              <input
                type="color"
                :value="appearanceSettings.linkColor || '#38bdf8'"
                @input="
                  updateMirrorAppearance({
                    linkColor: ($event.target as HTMLInputElement).value
                  })
                "
              />
              <input
                type="text"
                class="studio-input"
                placeholder="Match accent"
                :value="appearanceSettings.linkColor"
                @change="
                  updateMirrorAppearance({
                    linkColor: ($event.target as HTMLInputElement).value
                  })
                "
              />
              <button
                type="button"
                class="studio-btn small"
                @click="updateMirrorAppearance({ linkColor: '' })"
              >
                Clear
              </button>
            </div>
          </div>
        </div>

        <button
          type="button"
          class="studio-btn small"
          @click="copyCurrentConfig"
        >
          Copy Appearance JSON
        </button>
      </div>
    </div>

    <!-- TAB 4: Wallpaper & Frosted Glass Controls -->
    <div v-if="activeTab === 'wallpaper'" class="studio-body">
      <div class="studio-panel-card">
        <h3>Unique Theme Wallpaper &amp; Custom Image</h3>
        <label class="studio-checkbox">
          <input
            type="checkbox"
            :checked="appearanceSettings.wallpaperEnabled"
            @change="
              updateMirrorAppearance({
                wallpaperEnabled: ($event.target as HTMLInputElement).checked
              })
            "
          />
          <span>Show wallpaper behind frosted wiki cards</span>
        </label>

        <div class="studio-slider-row">
          <label>
            Wallpaper Visibility:
            <strong>
              {{ Math.round(appearanceSettings.wallpaperOpacity * 100) }}%
            </strong>
          </label>
          <input
            type="range"
            min="0.05"
            max="0.95"
            step="0.05"
            :value="appearanceSettings.wallpaperOpacity"
            @input="
              updateMirrorAppearance({
                wallpaperOpacity: Number(
                  ($event.target as HTMLInputElement).value
                )
              })
            "
          />
        </div>

        <div class="studio-slider-row">
          <label>
            Background Blur:
            <strong>{{ appearanceSettings.wallpaperBlurPx }}px</strong>
          </label>
          <input
            type="range"
            min="0"
            max="20"
            step="1"
            :value="appearanceSettings.wallpaperBlurPx"
            @input="
              updateMirrorAppearance({
                wallpaperBlurPx: Number(
                  ($event.target as HTMLInputElement).value
                )
              })
            "
          />
        </div>

        <div class="studio-color-field">
          <label>
            Custom Image Wallpaper URL (optional overrides theme wallpaper)
          </label>
          <div class="studio-color-inputs">
            <input
              v-model="customWpInput"
              type="url"
              class="studio-input"
              placeholder="https://…/wallpaper.jpg or upload below"
            />
            <button
              type="button"
              class="studio-btn primary small"
              @click="applyCustomWallpaperUrl"
            >
              Apply
            </button>
            <button
              type="button"
              class="studio-btn small"
              @click="clearCustomWallpaper"
            >
              Use Theme Wallpaper
            </button>
          </div>
          <label class="studio-btn small file-btn">
            Upload Photo / Wallpaper from Device
            <input type="file" accept="image/*" @change="handleWallpaperFile" />
          </label>
          <p v-if="wpError" class="studio-error">{{ wpError }}</p>
        </div>
      </div>

      <div class="studio-panel-card">
        <h3>Live Animated Backdrop Overlay</h3>
        <div class="studio-btn-row">
          <button
            v-for="opt in ANIMATED_BG_OPTIONS"
            :key="opt.id"
            type="button"
            class="studio-pill-btn"
            :class="{ active: appearanceSettings.animatedBg === opt.id }"
            @click="
              updateMirrorAppearance({
                animatedBg: opt.id,
                wallpaperEnabled: true
              })
            "
          >
            {{ opt.label }}
          </button>
        </div>

        <div
          v-if="appearanceSettings.animatedBg !== 'none'"
          class="studio-slider-row"
        >
          <label>
            Animation Speed:
            <strong>{{ appearanceSettings.animatedSpeed.toFixed(1) }}x</strong>
          </label>
          <input
            type="range"
            min="0.4"
            max="2"
            step="0.2"
            :value="appearanceSettings.animatedSpeed"
            @input="
              updateMirrorAppearance({
                animatedSpeed: Number(($event.target as HTMLInputElement).value)
              })
            "
          />
        </div>
      </div>
    </div>

    <!-- TAB 5: Saved Profiles & Auto Day/Night Schedule -->
    <div v-if="activeTab === 'profiles'" class="studio-body">
      <div class="studio-panel-card">
        <h3>Built-in Comfort &amp; Accessibility Presets</h3>
        <div class="studio-profile-grid">
          <button
            v-for="prof in BUILTIN_PROFILES"
            :key="prof.id"
            type="button"
            class="studio-profile-card"
            @click="applyMirrorProfile(prof)"
          >
            <strong>{{ prof.name }}</strong>
            <span class="studio-meta">
              {{ prof.mode.toUpperCase()
              }}{{ prof.amoled ? ' AMOLED' : '' }} ·
              {{ prof.settings.fontBody || 'Default' }} ·
              {{ prof.settings.fontSizePx ?? 16 }}px
            </span>
          </button>
        </div>
      </div>

      <div class="studio-panel-card">
        <h3>Custom Saved Slots ({{ customProfiles.length }}/8)</h3>
        <div class="studio-color-inputs">
          <input
            v-model="profileNameDraft"
            type="text"
            class="studio-input"
            placeholder="Name current look (e.g. Late Night Stream)…"
            @keyup.enter="handleSaveProfile"
          />
          <button
            type="button"
            class="studio-btn primary small"
            @click="handleSaveProfile"
          >
            Save Slot
          </button>
        </div>

        <p v-if="customProfiles.length === 0" class="studio-meta">
          No custom slots saved yet. Customize a theme/font and save it above for
          1-tap switching.
        </p>

        <div v-else class="studio-profile-grid">
          <div
            v-for="prof in customProfiles"
            :key="prof.id"
            class="studio-profile-card custom"
          >
            <button
              type="button"
              class="studio-profile-apply"
              @click="applyMirrorProfile(prof)"
            >
              <strong>{{ prof.name }}</strong>
              <span class="studio-meta">
                {{ prof.mode }} · {{ prof.settings.fontBody || 'Default' }} ·
                {{ prof.settings.fontSizePx ?? 16 }}px
              </span>
            </button>
            <button
              type="button"
              class="studio-btn small"
              @click="deleteCustomProfile(prof.id)"
            >
              ✕
            </button>
          </div>
        </div>
      </div>

      <div class="studio-panel-card">
        <h3>Automatic Day / Night Schedule (06:00 ↔ 19:00)</h3>
        <label class="studio-checkbox">
          <input
            type="checkbox"
            :checked="appearanceSettings.autoScheduleEnabled"
            @change="
              updateMirrorAppearance({
                autoScheduleEnabled: ($event.target as HTMLInputElement).checked
              })
            "
          />
          <span>Auto-switch between Day and Night profiles by time of day</span>
        </label>

        <div class="studio-filters">
          <div>
            <span class="studio-meta">Daytime Profile (06:00–18:59)</span>
            <select
              class="studio-select"
              :value="appearanceSettings.dayProfileId"
              @change="
                updateMirrorAppearance({
                  dayProfileId: ($event.target as HTMLSelectElement).value
                })
              "
            >
              <option
                v-for="prof in allProfiles"
                :key="prof.id"
                :value="prof.id"
              >
                {{ prof.name }}
              </option>
            </select>
          </div>
          <div>
            <span class="studio-meta">Nighttime Profile (19:00–05:59)</span>
            <select
              class="studio-select"
              :value="appearanceSettings.nightProfileId"
              @change="
                updateMirrorAppearance({
                  nightProfileId: ($event.target as HTMLSelectElement).value
                })
              "
            >
              <option
                v-for="prof in allProfiles"
                :key="prof.id"
                :value="prof.id"
              >
                {{ prof.name }}
              </option>
            </select>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.studio-shell {
  display: flex;
  flex-direction: column;
  gap: 14px;
  padding: 18px;
  border-radius: 16px;
  border: 1px solid var(--vp-c-divider);
  background: var(--vp-c-bg);
  color: var(--vp-c-text-1);
}

.studio-header {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  align-items: center;
  gap: 10px;
}

.studio-title {
  margin: 0;
  font-size: 18px;
  font-weight: 700;
}

.studio-sub {
  font-size: 12px;
  color: var(--vp-c-text-2);
}

.studio-head-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.studio-quick-bar {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  align-items: center;
  gap: 10px;
  padding: 10px 12px;
  border-radius: 12px;
  border: 1px solid var(--vp-c-divider);
  background: var(--vp-c-bg-soft);
}

.studio-mode-group,
.studio-size-quick,
.studio-btn-row,
.studio-target-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
}

.studio-label {
  font-size: 12px;
  color: var(--vp-c-text-2);
}

.studio-step-btn,
.studio-pill-btn {
  padding: 6px 11px;
  border-radius: 999px;
  border: 1px solid var(--vp-c-divider);
  background: var(--vp-c-bg);
  color: var(--vp-c-text-1);
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
}

.studio-pill-btn.active {
  color: #fff;
  background: var(--vp-c-brand-1);
  border-color: var(--vp-c-brand-1);
}

.studio-size-readout {
  min-width: 42px;
  text-align: center;
  font-size: 13px;
}

.studio-tabs {
  display: flex;
  gap: 6px;
  overflow-x: auto;
}

.studio-tab {
  white-space: nowrap;
  padding: 8px 14px;
  border-radius: 10px;
  border: 1px solid var(--vp-c-divider);
  background: var(--vp-c-bg-soft);
  color: var(--vp-c-text-2);
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
}

.studio-tab.active {
  color: #fff;
  background: var(--vp-c-brand-1);
  border-color: var(--vp-c-brand-1);
}

.studio-body {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.studio-filters {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(170px, 1fr));
  gap: 8px;
}

.studio-input,
.studio-select {
  width: 100%;
  padding: 8px 10px;
  border-radius: 8px;
  border: 1px solid var(--vp-c-divider);
  background: var(--vp-c-bg-soft);
  color: var(--vp-c-text-1);
  font-size: 13px;
}

.studio-pager-bar {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  align-items: center;
  gap: 8px;
}

.studio-pager-btns {
  display: flex;
  gap: 6px;
}

.studio-meta {
  font-size: 12px;
  color: var(--vp-c-text-2);
}

.studio-theme-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(170px, 1fr));
  gap: 10px;
}

.studio-theme-card {
  position: relative;
  display: flex;
  flex-direction: column;
  justify-content: flex-end;
  min-height: 92px;
  padding: 10px;
  border-radius: 12px;
  border: 2px solid var(--vp-c-divider);
  text-align: left;
  cursor: pointer;
  overflow: hidden;
  transition:
    transform 0.14s ease,
    box-shadow 0.14s ease;
}

.studio-theme-card:hover {
  transform: translateY(-2px);
}

.studio-theme-card.active {
  box-shadow: 0 0 0 2px var(--vp-c-brand-1);
}

.studio-theme-dot {
  position: absolute;
  top: 8px;
  left: 8px;
  width: 14px;
  height: 14px;
  border-radius: 999px;
  box-shadow: 0 1px 4px rgba(0, 0, 0, 0.35);
}

.studio-theme-id {
  position: absolute;
  top: 7px;
  right: 8px;
  padding: 1px 6px;
  border-radius: 999px;
  font-size: 10px;
  font-weight: 700;
  background: color-mix(in srgb, var(--vp-c-bg) 78%, transparent);
  color: var(--vp-c-text-2);
}

.studio-theme-name {
  padding: 4px 7px;
  border-radius: 8px;
  font-size: 12px;
  font-weight: 600;
  line-height: 1.25;
  color: var(--vp-c-text-1);
  background: color-mix(in srgb, var(--vp-c-bg) 82%, transparent);
}

.studio-font-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(185px, 1fr));
  gap: 8px;
}

.studio-font-card {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 8px;
  padding: 9px 12px;
  border-radius: 10px;
  border: 1px solid var(--vp-c-divider);
  background: var(--vp-c-bg-soft);
  color: var(--vp-c-text-1);
  text-align: left;
  cursor: pointer;
}

.studio-font-card.active {
  border-color: var(--vp-c-brand-1);
  background: var(--vp-c-brand-soft);
}

.studio-font-name {
  font-size: 13px;
  font-weight: 600;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.studio-font-cat {
  font-size: 10px;
  padding: 2px 6px;
  border-radius: 999px;
  background: var(--vp-c-bg);
  color: var(--vp-c-text-2);
}

.studio-preview-box,
.studio-panel-card {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 14px;
  border-radius: 12px;
  border: 1px solid var(--vp-c-divider);
  background: var(--vp-c-bg-soft);
}

.studio-panel-card h3 {
  margin: 0;
  font-size: 15px;
}

.studio-font-sample {
  margin: 0;
  font-family: var(--vp-font-family-base);
  font-size: var(--fmhy-font-size, 16px);
  line-height: var(--fmhy-line-height, 1.65);
  letter-spacing: var(--fmhy-letter-spacing, 0em);
}

.studio-slider-row {
  display: flex;
  flex-direction: column;
  gap: 4px;
  font-size: 13px;
}

.studio-swatch-row {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.studio-swatch {
  width: 28px;
  height: 28px;
  border-radius: 999px;
  border: 2px solid transparent;
  cursor: pointer;
}

.studio-swatch.active {
  border-color: var(--vp-c-text-1);
  transform: scale(1.1);
}

.studio-color-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(230px, 1fr));
  gap: 10px;
}

.studio-color-field {
  display: flex;
  flex-direction: column;
  gap: 6px;
  font-size: 12px;
}

.studio-color-inputs {
  display: flex;
  align-items: center;
  gap: 6px;
}

.studio-color-inputs input[type='color'] {
  width: 38px;
  height: 34px;
  padding: 2px;
  border: 1px solid var(--vp-c-divider);
  border-radius: 6px;
  background: var(--vp-c-bg);
  cursor: pointer;
}

.studio-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 4px;
  padding: 7px 12px;
  border-radius: 8px;
  border: 1px solid var(--vp-c-divider);
  background: var(--vp-c-bg-soft);
  color: var(--vp-c-text-1);
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
}

.studio-btn.primary {
  color: #fff;
  background: var(--vp-c-brand-1);
  border-color: var(--vp-c-brand-1);
}

.studio-btn.small {
  padding: 5px 9px;
  font-size: 12px;
}

.studio-btn:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}

.studio-checkbox {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 13px;
  cursor: pointer;
}

.file-btn {
  align-self: flex-start;
}

.file-btn input[type='file'] {
  display: none;
}

.studio-error {
  margin: 0;
  font-size: 12px;
  color: #ef4444;
}

.studio-profile-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(210px, 1fr));
  gap: 8px;
}

.studio-profile-card {
  display: flex;
  flex-direction: column;
  gap: 3px;
  padding: 10px 12px;
  border-radius: 10px;
  border: 1px solid var(--vp-c-divider);
  background: var(--vp-c-bg);
  color: var(--vp-c-text-1);
  text-align: left;
  cursor: pointer;
}

.studio-profile-card:hover {
  border-color: var(--vp-c-brand-1);
}

.studio-profile-card.custom {
  flex-direction: row;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  cursor: default;
}

.studio-profile-apply {
  display: flex;
  flex-direction: column;
  gap: 2px;
  flex: 1;
  min-width: 0;
  text-align: left;
  background: transparent;
  border: none;
  color: inherit;
  cursor: pointer;
}
</style>
