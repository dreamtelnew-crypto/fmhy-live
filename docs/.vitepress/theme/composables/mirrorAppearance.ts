import type { DisplayMode } from '../themes/types'
import { ref } from 'vue'
import { getFontCatalog } from '../data/fontsCatalog'
import {
  buildMirrorWallpaper,
  getAllMirrorThemes,
  getMirrorThemeById,
  resolveMirrorThemeColors
} from '../themes/mirrorThemes'
import { setMirrorThemeHook, useThemeHandler } from '../themes/themeHandler'

export type AnimatedBgMode = 'none' | 'starfield' | 'bokeh' | 'matrix' | 'grid'

export interface MirrorAppearanceSettings {
  mirrorThemeId: string
  fontBody: string
  fontMono: string
  applyFontToHeadings: boolean
  fontSizePx: number
  lineHeight: number
  letterSpacingEm: number
  brandColor: string
  textColor: string
  surfaceColor: string
  linkColor: string
  wallpaperEnabled: boolean
  wallpaperOpacity: number
  wallpaperBlurPx: number
  customWallpaperUrl: string
  animatedBg: AnimatedBgMode
  animatedSpeed: number
  autoScheduleEnabled: boolean
  dayProfileId: string
  nightProfileId: string
}

export interface MirrorProfile {
  id: string
  name: string
  mode: DisplayMode
  amoled: boolean
  settings: Partial<MirrorAppearanceSettings>
  builtin?: boolean
}

export const APPEARANCE_STORAGE_KEY = 'fmhy-mirror-appearance-v1'
export const PROFILES_STORAGE_KEY = 'fmhy-mirror-profiles-v1'

export const DEFAULT_APPEARANCE: MirrorAppearanceSettings = {
  mirrorThemeId: '',
  fontBody: '',
  fontMono: '',
  applyFontToHeadings: true,
  fontSizePx: 16,
  lineHeight: 1.65,
  letterSpacingEm: 0,
  brandColor: '',
  textColor: '',
  surfaceColor: '',
  linkColor: '',
  wallpaperEnabled: true,
  wallpaperOpacity: 0.42,
  wallpaperBlurPx: 0,
  customWallpaperUrl: '',
  animatedBg: 'none',
  animatedSpeed: 1,
  autoScheduleEnabled: false,
  dayProfileId: 'builtin-study',
  nightProfileId: 'builtin-oled'
}

export const BUILTIN_PROFILES: MirrorProfile[] = [
  {
    id: 'builtin-default',
    name: 'Classic FMHY Default',
    mode: 'light',
    amoled: false,
    builtin: true,
    settings: { ...DEFAULT_APPEARANCE }
  },
  {
    id: 'builtin-study',
    name: 'High-Readability Day (Lexend)',
    mode: 'light',
    amoled: false,
    builtin: true,
    settings: {
      mirrorThemeId: 'mt-0099',
      fontBody: 'Lexend',
      fontSizePx: 18,
      lineHeight: 1.75,
      letterSpacingEm: 0.01,
      wallpaperEnabled: true,
      wallpaperOpacity: 0.25,
      animatedBg: 'none'
    }
  },
  {
    id: 'builtin-dyslexia',
    name: 'Accessibility Comfort (Atkinson)',
    mode: 'light',
    amoled: false,
    builtin: true,
    settings: {
      mirrorThemeId: 'mt-0429',
      fontBody: 'Atkinson Hyperlegible',
      fontSizePx: 19,
      lineHeight: 1.85,
      letterSpacingEm: 0.03,
      wallpaperEnabled: true,
      wallpaperOpacity: 0.2,
      animatedBg: 'none'
    }
  },
  {
    id: 'builtin-sepia',
    name: 'Warm Paper Study (Lora Serif)',
    mode: 'light',
    amoled: false,
    builtin: true,
    settings: {
      mirrorThemeId: 'mt-0432',
      fontBody: 'Lora',
      fontSizePx: 18,
      lineHeight: 1.75,
      surfaceColor: '#f8f3e8',
      textColor: '#2d241c',
      brandColor: '#b45309',
      wallpaperEnabled: true,
      wallpaperOpacity: 0.22,
      animatedBg: 'none'
    }
  },
  {
    id: 'builtin-oled',
    name: 'OLED Midnight Matrix',
    mode: 'dark',
    amoled: true,
    builtin: true,
    settings: {
      mirrorThemeId: 'mt-0158',
      fontBody: 'Plus Jakarta Sans',
      fontMono: 'JetBrains Mono',
      fontSizePx: 16,
      lineHeight: 1.65,
      wallpaperEnabled: true,
      wallpaperOpacity: 0.35,
      animatedBg: 'matrix'
    }
  },
  {
    id: 'builtin-cyber',
    name: 'Cyberpunk Neon Horizon',
    mode: 'dark',
    amoled: false,
    builtin: true,
    settings: {
      mirrorThemeId: 'mt-0350',
      fontBody: 'Space Grotesk',
      fontMono: 'Fira Code',
      fontSizePx: 16,
      lineHeight: 1.65,
      wallpaperEnabled: true,
      wallpaperOpacity: 0.48,
      animatedBg: 'grid'
    }
  }
]

export const customProfiles = ref<MirrorProfile[]>([])
export const appearanceSettings = ref<MirrorAppearanceSettings>({
  ...DEFAULT_APPEARANCE
})
export const isStudioOpen = ref(false)
export const appearanceReady = ref(false)
let scheduleTimer: ReturnType<typeof setInterval> | null = null

const inBrowser = typeof window !== 'undefined'

const CUSTOM_OVERRIDDEN_PROPS = [
  '--fmhy-font-size',
  '--fmhy-line-height',
  '--fmhy-letter-spacing',
  '--fmhy-heading-font',
  '--fmhy-link-color',
  '--fmhy-wp-opacity',
  '--fmhy-wp-blur',
  '--fmhy-wp-image',
  '--fmhy-wp-size',
  '--fmhy-wp-repeat',
  '--fmhy-wp-position'
]

function sanitizeWallpaperUrl(raw: string): string {
  const trimmed = raw.trim()
  if (!trimmed) return ''
  if (trimmed.startsWith('data:image/')) {
    return trimmed
  }
  try {
    const parsed = new URL(trimmed)
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString()
    }
  } catch {
    // Reject invalid URLs
  }
  return ''
}

function parseHexToRgb(hex: string): [number, number, number] | null {
  const clean = hex.trim().replace(/^#/, '')
  if (/^[0-9a-f]{3}$/i.test(clean)) {
    return [
      Number.parseInt(clean[0] + clean[0], 16),
      Number.parseInt(clean[1] + clean[1], 16),
      Number.parseInt(clean[2] + clean[2], 16)
    ]
  }
  if (/^[0-9a-f]{6}$/i.test(clean)) {
    return [
      Number.parseInt(clean.slice(0, 2), 16),
      Number.parseInt(clean.slice(2, 4), 16),
      Number.parseInt(clean.slice(4, 6), 16)
    ]
  }
  return null
}

function mixRgb(
  rgb: [number, number, number],
  target: [number, number, number],
  weight: number
): string {
  const r = Math.round(rgb[0] * (1 - weight) + target[0] * weight)
  const g = Math.round(rgb[1] * (1 - weight) + target[1] * weight)
  const b = Math.round(rgb[2] * (1 - weight) + target[2] * weight)
  return `rgb(${r}, ${g}, ${b})`
}

function injectGoogleFontStylesheet(id: string, family: string) {
  if (!inBrowser) return
  const existing = document.getElementById(id) as HTMLLinkElement | null
  const clean = family.trim()
  const systemSet = new Set([
    '',
    'Default Theme Font',
    'System UI',
    'Segoe UI',
    'Helvetica Neue',
    'Georgia',
    'Palatino Linotype',
    'Trebuchet MS',
    'Consolas'
  ])
  if (!clean || systemSet.has(clean)) {
    existing?.remove()
    return
  }

  const encoded = clean.replace(/\s+/g, '+')
  const href = `https://fonts.googleapis.com/css2?family=${encoded}:wght@300;400;500;600;700&display=swap`
  if (existing && existing.href === href) return
  const link = existing ?? document.createElement('link')
  link.id = id
  link.rel = 'stylesheet'
  link.href = href
  if (!existing) document.head.appendChild(link)
}

function formatCssFontFamily(family: string, fallback: string): string {
  const clean = family.trim()
  if (!clean || clean === 'Default Theme Font') return ''
  if (clean === 'System UI') return 'system-ui, -apple-system, sans-serif'
  const escaped = clean.replace(/"/g, '')
  return `"${escaped}", ${fallback}`
}

export function loadAppearanceSettings(force = false) {
  if (!inBrowser || (appearanceReady.value && !force)) return
  try {
    const raw = localStorage.getItem(APPEARANCE_STORAGE_KEY)
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<MirrorAppearanceSettings>
      appearanceSettings.value = {
        ...DEFAULT_APPEARANCE,
        ...parsed,
        fontSizePx:
          typeof parsed.fontSizePx === 'number'
            ? Math.max(12, Math.min(26, parsed.fontSizePx))
            : DEFAULT_APPEARANCE.fontSizePx,
        lineHeight:
          typeof parsed.lineHeight === 'number'
            ? Math.max(1.25, Math.min(2.2, parsed.lineHeight))
            : DEFAULT_APPEARANCE.lineHeight,
        letterSpacingEm:
          typeof parsed.letterSpacingEm === 'number'
            ? Math.max(-0.04, Math.min(0.12, parsed.letterSpacingEm))
            : DEFAULT_APPEARANCE.letterSpacingEm,
        wallpaperOpacity:
          typeof parsed.wallpaperOpacity === 'number'
            ? Math.max(0, Math.min(1, parsed.wallpaperOpacity))
            : DEFAULT_APPEARANCE.wallpaperOpacity,
        wallpaperBlurPx:
          typeof parsed.wallpaperBlurPx === 'number'
            ? Math.max(0, Math.min(24, parsed.wallpaperBlurPx))
            : DEFAULT_APPEARANCE.wallpaperBlurPx
      }
    }
  } catch {
    appearanceSettings.value = { ...DEFAULT_APPEARANCE }
  }
  try {
    const rawProfiles = localStorage.getItem(PROFILES_STORAGE_KEY)
    if (rawProfiles) {
      const parsed = JSON.parse(rawProfiles)
      if (Array.isArray(parsed)) {
        customProfiles.value = parsed.filter(
          (item) =>
            item &&
            typeof item.id === 'string' &&
            typeof item.name === 'string' &&
            item.settings
        )
      }
    }
  } catch {
    customProfiles.value = []
  }
  appearanceReady.value = true
}

export function saveCustomProfiles() {
  if (!inBrowser) return
  try {
    localStorage.setItem(
      PROFILES_STORAGE_KEY,
      JSON.stringify(customProfiles.value)
    )
  } catch {
    // Ignore storage quota issues
  }
}

export function getAllProfiles(): MirrorProfile[] {
  loadAppearanceSettings()
  return [...BUILTIN_PROFILES, ...customProfiles.value]
}

export function applyMirrorProfile(profile: MirrorProfile) {
  loadAppearanceSettings()
  const preservedSchedule = {
    autoScheduleEnabled: appearanceSettings.value.autoScheduleEnabled,
    dayProfileId: appearanceSettings.value.dayProfileId,
    nightProfileId: appearanceSettings.value.nightProfileId
  }
  appearanceSettings.value = {
    ...DEFAULT_APPEARANCE,
    ...profile.settings,
    ...preservedSchedule
  }
  saveAppearanceSettings()
  useThemeHandler().setAppearance(profile.mode, profile.amoled)
}

export function saveCurrentAsProfile(name: string): MirrorProfile | null {
  loadAppearanceSettings()
  const cleanName = name.trim()
  if (!cleanName) return null
  const handler = useThemeHandler()
  const state = handler.getState().value
  const profile: MirrorProfile = {
    id: `custom-${Date.now().toString(36)}`,
    name: cleanName,
    mode: state.currentMode,
    amoled: handler.getAmoledEnabledRef().value,
    settings: { ...appearanceSettings.value }
  }
  customProfiles.value.unshift(profile)
  if (customProfiles.value.length > 8) {
    customProfiles.value = customProfiles.value.slice(0, 8)
  }
  saveCustomProfiles()
  return profile
}

export function deleteCustomProfile(id: string) {
  customProfiles.value = customProfiles.value.filter((item) => item.id !== id)
  saveCustomProfiles()
}

export function evaluateDayNightSchedule() {
  if (!inBrowser) return
  loadAppearanceSettings()
  const cfg = appearanceSettings.value
  if (!cfg.autoScheduleEnabled) return

  const hour = new Date().getHours()
  const isDaytime = hour >= 6 && hour < 19
  const targetId = isDaytime ? cfg.dayProfileId : cfg.nightProfileId
  const target = getAllProfiles().find((item) => item.id === targetId)
  if (!target) return

  const handler = useThemeHandler()
  const curMode = handler.getState().value.currentMode
  const curAmoled = handler.getAmoledEnabledRef().value
  if (
    curMode !== target.mode ||
    curAmoled !== target.amoled ||
    cfg.mirrorThemeId !== (target.settings.mirrorThemeId ?? '')
  ) {
    applyMirrorProfile(target)
  }
}

export function saveAppearanceSettings() {
  if (!inBrowser) return
  try {
    localStorage.setItem(
      APPEARANCE_STORAGE_KEY,
      JSON.stringify(appearanceSettings.value)
    )
  } catch {
    // Ignore storage quota issues
  }
}

export function applyMirrorCustomizations(
  overrideMode?: DisplayMode,
  overrideAmoled?: boolean
) {
  if (!inBrowser) return
  loadAppearanceSettings()

  const cfg = appearanceSettings.value
  const root = document.documentElement
  const handler = useThemeHandler()
  const state = handler.getState().value
  const mode: DisplayMode =
    overrideMode ??
    state.currentMode ??
    (root.classList.contains('dark') ? 'dark' : 'light')
  const amoled =
    overrideAmoled ??
    (handler.getAmoledEnabledRef().value || root.classList.contains('amoled'))

  // 1. Apply 1,200+ mirror theme colors + wallpaper if selected
  const mirrorTheme = getMirrorThemeById(cfg.mirrorThemeId)
  if (mirrorTheme) {
    const resolved = resolveMirrorThemeColors(mirrorTheme, mode, amoled)
    root.style.setProperty('--vp-c-brand-1', resolved.brand1)
    root.style.setProperty('--vp-c-brand-2', resolved.brand2)
    root.style.setProperty('--vp-c-brand-3', resolved.brand3)
    root.style.setProperty('--vp-c-brand-soft', resolved.brandSoft)
    root.style.setProperty('--vp-c-bg', resolved.bg)
    root.style.setProperty('--vp-c-bg-alt', resolved.bgAlt)
    root.style.setProperty('--vp-c-bg-elv', resolved.bgElv)
    root.style.setProperty('--vp-c-text-1', resolved.text1)
    root.style.setProperty('--vp-c-text-2', resolved.text2)
    root.style.setProperty('--vp-button-brand-bg', resolved.brand1)
    root.style.setProperty('--vp-button-brand-border', resolved.brand1)
    root.style.setProperty('--vp-button-brand-hover-bg', resolved.brand2)
    root.style.setProperty('--vp-home-hero-name-color', 'transparent')
    root.style.setProperty(
      '--vp-home-hero-name-background',
      `linear-gradient(120deg, ${resolved.brand1} 20%, ${resolved.accentGlow})`
    )

    if (cfg.wallpaperEnabled) {
      const customWp = sanitizeWallpaperUrl(cfg.customWallpaperUrl)
      if (customWp) {
        root.style.setProperty('--fmhy-wp-image', `url("${customWp}")`)
        root.style.setProperty('--fmhy-wp-size', 'cover')
        root.style.setProperty('--fmhy-wp-repeat', 'no-repeat')
        root.style.setProperty('--fmhy-wp-position', 'center')
      } else {
        const wp = buildMirrorWallpaper(mirrorTheme, mode)
        root.style.setProperty('--fmhy-wp-image', wp.backgroundImage)
        root.style.setProperty('--fmhy-wp-size', wp.backgroundSize)
        root.style.setProperty('--fmhy-wp-repeat', wp.backgroundRepeat)
        root.style.setProperty('--fmhy-wp-position', wp.backgroundPosition)
      }
    }
  } else {
    const customWp = cfg.wallpaperEnabled
      ? sanitizeWallpaperUrl(cfg.customWallpaperUrl)
      : ''
    if (customWp) {
      root.style.setProperty('--fmhy-wp-image', `url("${customWp}")`)
      root.style.setProperty('--fmhy-wp-size', 'cover')
      root.style.setProperty('--fmhy-wp-repeat', 'no-repeat')
      root.style.setProperty('--fmhy-wp-position', 'center')
    } else {
      root.style.removeProperty('--fmhy-wp-image')
      root.style.removeProperty('--fmhy-wp-size')
      root.style.removeProperty('--fmhy-wp-repeat')
      root.style.removeProperty('--fmhy-wp-position')
    }
  }

  // 2. Apply explicit user color overrides (highest priority)
  const brandRgb = parseHexToRgb(cfg.brandColor)
  if (brandRgb) {
    root.style.setProperty('--vp-c-brand-1', cfg.brandColor)
    root.style.setProperty('--vp-c-brand-2', mixRgb(brandRgb, [0, 0, 0], 0.16))
    root.style.setProperty(
      '--vp-c-brand-3',
      mixRgb(brandRgb, [255, 255, 255], 0.16)
    )
    root.style.setProperty(
      '--vp-c-brand-soft',
      `rgba(${brandRgb[0]}, ${brandRgb[1]}, ${brandRgb[2]}, 0.16)`
    )
    root.style.setProperty('--vp-button-brand-bg', cfg.brandColor)
    root.style.setProperty('--vp-button-brand-border', cfg.brandColor)
  }

  const textRgb = parseHexToRgb(cfg.textColor)
  if (textRgb) {
    root.style.setProperty('--vp-c-text-1', cfg.textColor)
    const fallbackTarget: [number, number, number] =
      mode === 'dark' ? [120, 120, 130] : [130, 130, 140]
    root.style.setProperty(
      '--vp-c-text-2',
      mixRgb(textRgb, fallbackTarget, 0.35)
    )
  }

  const surfaceRgb = parseHexToRgb(cfg.surfaceColor)
  if (surfaceRgb) {
    root.style.setProperty('--vp-c-bg', cfg.surfaceColor)
    const shift: [number, number, number] =
      mode === 'dark' ? [20, 20, 26] : [245, 245, 248]
    root.style.setProperty('--vp-c-bg-alt', mixRgb(surfaceRgb, shift, 0.25))
    root.style.setProperty(
      '--vp-c-bg-elv',
      mixRgb(surfaceRgb, mode === 'dark' ? [34, 34, 42] : [255, 255, 255], 0.35)
    )
  }

  if (parseHexToRgb(cfg.linkColor)) {
    root.style.setProperty('--fmhy-link-color', cfg.linkColor)
  } else {
    root.style.removeProperty('--fmhy-link-color')
  }

  // 3. Apply typography controls
  injectGoogleFontStylesheet('fmhy-gfont-body', cfg.fontBody)
  injectGoogleFontStylesheet('fmhy-gfont-mono', cfg.fontMono)

  const bodyCss = formatCssFontFamily(
    cfg.fontBody,
    "'Inter', system-ui, -apple-system, sans-serif"
  )
  if (bodyCss) {
    root.style.setProperty('--vp-font-family-base', bodyCss)
    if (cfg.applyFontToHeadings) {
      root.style.setProperty('--fmhy-heading-font', bodyCss)
    } else {
      root.style.removeProperty('--fmhy-heading-font')
    }
  } else {
    root.style.removeProperty('--fmhy-heading-font')
  }

  const monoCss = formatCssFontFamily(
    cfg.fontMono,
    'ui-monospace, SFMono-Regular, Menlo, monospace'
  )
  if (monoCss) {
    root.style.setProperty('--vp-font-family-mono', monoCss)
  } else {
    root.style.removeProperty('--vp-font-family-mono')
  }

  root.style.setProperty('--fmhy-font-size', `${cfg.fontSizePx}px`)
  root.style.setProperty('--fmhy-line-height', `${cfg.lineHeight}`)
  root.style.setProperty('--fmhy-letter-spacing', `${cfg.letterSpacingEm}em`)
  root.style.setProperty(
    '--fmhy-wp-opacity',
    cfg.wallpaperEnabled ? `${cfg.wallpaperOpacity}` : '0'
  )
  root.style.setProperty('--fmhy-wp-blur', `${cfg.wallpaperBlurPx}px`)
  root.classList.toggle(
    'has-mirror-wallpaper',
    cfg.wallpaperEnabled &&
      Boolean(mirrorTheme || sanitizeWallpaperUrl(cfg.customWallpaperUrl))
  )

  persistBootSnapshot()
}

function persistBootSnapshot() {
  if (!inBrowser) return
  const root = document.documentElement
  const vars: Record<string, string> = {}
  for (let i = 0; i < root.style.length; i++) {
    const prop = root.style[i]
    if (prop.startsWith('--vp-') || prop.startsWith('--fmhy-')) {
      vars[prop] = root.style.getPropertyValue(prop)
    }
  }
  try {
    localStorage.setItem('vitepress-theme-vars', JSON.stringify(vars))
    const bodyLink = document.getElementById(
      'fmhy-gfont-body'
    ) as HTMLLinkElement | null
    const monoLink = document.getElementById(
      'fmhy-gfont-mono'
    ) as HTMLLinkElement | null
    localStorage.setItem(
      'fmhy-mirror-boot-fonts',
      JSON.stringify({
        body: bodyLink?.href || '',
        mono: monoLink?.href || '',
        hasWp: root.classList.contains('has-mirror-wallpaper')
      })
    )
  } catch {
    // Ignore storage quota errors
  }
}

export function initMirrorAppearance() {
  if (!inBrowser) return
  loadAppearanceSettings()
  setMirrorThemeHook((mode, amoled) => {
    applyMirrorCustomizations(mode, amoled)
  })
  applyMirrorCustomizations()
  evaluateDayNightSchedule()
  if (scheduleTimer) clearInterval(scheduleTimer)
  scheduleTimer = setInterval(() => {
    evaluateDayNightSchedule()
  }, 60_000)
}

export function updateMirrorAppearance(
  patch: Partial<MirrorAppearanceSettings>
) {
  loadAppearanceSettings()
  appearanceSettings.value = {
    ...appearanceSettings.value,
    ...patch
  }
  saveAppearanceSettings()
  useThemeHandler().applyTheme()
  if (patch.autoScheduleEnabled) {
    evaluateDayNightSchedule()
  }
}

export function resetMirrorAppearance() {
  if (!inBrowser) return
  const root = document.documentElement
  for (const prop of CUSTOM_OVERRIDDEN_PROPS) {
    root.style.removeProperty(prop)
  }
  root.style.removeProperty('--vp-font-family-base')
  root.style.removeProperty('--vp-font-family-mono')
  root.classList.remove('has-mirror-wallpaper')
  document.getElementById('fmhy-gfont-body')?.remove()
  document.getElementById('fmhy-gfont-mono')?.remove()
  appearanceSettings.value = { ...DEFAULT_APPEARANCE }
  saveAppearanceSettings()
  useThemeHandler().applyTheme()
}

export function randomizeMirrorThemeAndFont(includeFont = true) {
  const themes = getAllMirrorThemes()
  const randomTheme = themes[Math.floor(Math.random() * themes.length)]
  const patch: Partial<MirrorAppearanceSettings> = {
    mirrorThemeId: randomTheme.id,
    wallpaperEnabled: true
  }
  if (includeFont) {
    const fonts = getFontCatalog().filter((f) => !f.isSystem)
    const readable = fonts.filter(
      (f) => f.code === 's' || f.code === 'r' || f.code === 'd'
    )
    const pool = readable.length > 0 ? readable : fonts
    const pick = pool[Math.floor(Math.random() * pool.length)]
    if (pick) patch.fontBody = pick.family
  }
  updateMirrorAppearance(patch)
}
