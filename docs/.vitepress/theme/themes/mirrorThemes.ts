import type { DisplayMode } from './types'

export type WallpaperMotif =
  | 'nebula'
  | 'topo'
  | 'hex'
  | 'isometric'
  | 'circuit'
  | 'waves'
  | 'starfield'
  | 'prism'
  | 'dots'
  | 'grid'
  | 'scanlines'
  | 'aurora'
  | 'voronoi'
  | 'rings'
  | 'chevrons'
  | 'linen'

export type ThemeMood = 'Radiant' | 'Deep' | 'Soft'

export interface PaletteFamily {
  id: string
  name: string
  hue: number
  secondaryHue: number
  sat: number
  tintLight: number
  tintDark: number
}

export interface MirrorThemeSpec {
  id: string
  index: number
  name: string
  familyId: string
  familyName: string
  motif: WallpaperMotif
  motifLabel: string
  mood: ThemeMood
  hue: number
  secondaryHue: number
  sat: number
  seed: number
}

export interface MirrorThemeResolvedColors {
  brand1: string
  brand2: string
  brand3: string
  brandSoft: string
  bg: string
  bgAlt: string
  bgElv: string
  text1: string
  text2: string
  accentGlow: string
}

export interface MirrorWallpaperStyle {
  backgroundImage: string
  backgroundSize: string
  backgroundRepeat: string
  backgroundPosition: string
}

export const PALETTE_FAMILIES: PaletteFamily[] = [
  {
    id: 'cyber-cyan',
    name: 'Cyber Cyan',
    hue: 192,
    secondaryHue: 258,
    sat: 86,
    tintLight: 14,
    tintDark: 22
  },
  {
    id: 'neon-violet',
    name: 'Neon Violet',
    hue: 266,
    secondaryHue: 320,
    sat: 84,
    tintLight: 14,
    tintDark: 24
  },
  {
    id: 'sakura-rose',
    name: 'Sakura Rose',
    hue: 342,
    secondaryHue: 288,
    sat: 82,
    tintLight: 15,
    tintDark: 20
  },
  {
    id: 'emerald-matrix',
    name: 'Emerald Matrix',
    hue: 152,
    secondaryHue: 186,
    sat: 78,
    tintLight: 12,
    tintDark: 20
  },
  {
    id: 'amber-solar',
    name: 'Amber Solar',
    hue: 36,
    secondaryHue: 14,
    sat: 88,
    tintLight: 14,
    tintDark: 18
  },
  {
    id: 'crimson-obsidian',
    name: 'Crimson Obsidian',
    hue: 355,
    secondaryHue: 24,
    sat: 82,
    tintLight: 12,
    tintDark: 20
  },
  {
    id: 'arctic-frost',
    name: 'Arctic Frost',
    hue: 206,
    secondaryHue: 178,
    sat: 74,
    tintLight: 16,
    tintDark: 24
  },
  {
    id: 'synthwave-magenta',
    name: 'Synthwave Magenta',
    hue: 308,
    secondaryHue: 196,
    sat: 88,
    tintLight: 14,
    tintDark: 26
  },
  {
    id: 'coffee-cream',
    name: 'Coffee Cream',
    hue: 26,
    secondaryHue: 42,
    sat: 54,
    tintLight: 14,
    tintDark: 18
  },
  {
    id: 'lavender-dusk',
    name: 'Lavender Dusk',
    hue: 252,
    secondaryHue: 212,
    sat: 70,
    tintLight: 16,
    tintDark: 22
  },
  {
    id: 'ocean-abyss',
    name: 'Ocean Abyss',
    hue: 216,
    secondaryHue: 184,
    sat: 82,
    tintLight: 14,
    tintDark: 26
  },
  {
    id: 'matcha-paper',
    name: 'Matcha Paper',
    hue: 112,
    secondaryHue: 158,
    sat: 58,
    tintLight: 12,
    tintDark: 18
  },
  {
    id: 'copper-forge',
    name: 'Copper Forge',
    hue: 18,
    secondaryHue: 350,
    sat: 76,
    tintLight: 13,
    tintDark: 20
  },
  {
    id: 'royal-velvet',
    name: 'Royal Velvet',
    hue: 278,
    secondaryHue: 232,
    sat: 80,
    tintLight: 15,
    tintDark: 25
  },
  {
    id: 'mint-breeze',
    name: 'Mint Breeze',
    hue: 166,
    secondaryHue: 198,
    sat: 72,
    tintLight: 14,
    tintDark: 20
  },
  {
    id: 'sunset-coral',
    name: 'Sunset Coral',
    hue: 8,
    secondaryHue: 328,
    sat: 84,
    tintLight: 15,
    tintDark: 20
  },
  {
    id: 'slate-monochrome',
    name: 'Slate Mono',
    hue: 220,
    secondaryHue: 210,
    sat: 18,
    tintLight: 8,
    tintDark: 12
  },
  {
    id: 'gold-imperial',
    name: 'Gold Imperial',
    hue: 46,
    secondaryHue: 28,
    sat: 86,
    tintLight: 14,
    tintDark: 18
  },
  {
    id: 'electric-lime',
    name: 'Electric Lime',
    hue: 86,
    secondaryHue: 142,
    sat: 78,
    tintLight: 13,
    tintDark: 20
  },
  {
    id: 'berry-soda',
    name: 'Berry Soda',
    hue: 326,
    secondaryHue: 268,
    sat: 82,
    tintLight: 15,
    tintDark: 22
  },
  {
    id: 'midnight-indigo',
    name: 'Midnight Indigo',
    hue: 236,
    secondaryHue: 194,
    sat: 82,
    tintLight: 15,
    tintDark: 28
  },
  {
    id: 'sandstone-dune',
    name: 'Sandstone Dune',
    hue: 34,
    secondaryHue: 198,
    sat: 58,
    tintLight: 15,
    tintDark: 18
  },
  {
    id: 'aurora-teal',
    name: 'Aurora Teal',
    hue: 174,
    secondaryHue: 274,
    sat: 80,
    tintLight: 14,
    tintDark: 22
  },
  {
    id: 'cherry-blossom',
    name: 'Cherry Pop',
    hue: 350,
    secondaryHue: 208,
    sat: 86,
    tintLight: 15,
    tintDark: 20
  },
  {
    id: 'cobalt-blueprint',
    name: 'Cobalt Blueprint',
    hue: 224,
    secondaryHue: 186,
    sat: 86,
    tintLight: 15,
    tintDark: 28
  }
]

export const WALLPAPER_MOTIFS: { id: WallpaperMotif; label: string }[] = [
  { id: 'nebula', label: 'Nebula Mesh' },
  { id: 'topo', label: 'Topo Contours' },
  { id: 'hex', label: 'Hex Honeycomb' },
  { id: 'isometric', label: 'Isometric Cubes' },
  { id: 'circuit', label: 'Circuit Trace' },
  { id: 'waves', label: 'Silk Waves' },
  { id: 'starfield', label: 'Constellation' },
  { id: 'prism', label: 'Prism Facets' },
  { id: 'dots', label: 'Halftone Matrix' },
  { id: 'grid', label: 'Blueprint Grid' },
  { id: 'scanlines', label: 'CRT Scanlines' },
  { id: 'aurora', label: 'Aurora Ribbons' },
  { id: 'voronoi', label: 'Stained Glass' },
  { id: 'rings', label: 'Sonar Ripples' },
  { id: 'chevrons', label: 'Swiss Chevrons' },
  { id: 'linen', label: 'Woven Linen' }
]

export const THEME_MOODS: ThemeMood[] = ['Radiant', 'Deep', 'Soft']

// 25 families * 16 motifs * 3 moods = 1,200 unique themes with deterministic wallpapers
export const MIRROR_THEME_COUNT =
  PALETTE_FAMILIES.length * WALLPAPER_MOTIFS.length * THEME_MOODS.length

let allThemesCache: MirrorThemeSpec[] | null = null
const wallpaperCache = new Map<string, MirrorWallpaperStyle>()

function clamp(num: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, num))
}

function wrapHue(h: number): number {
  return ((Math.round(h) % 360) + 360) % 360
}

export function getAllMirrorThemes(): MirrorThemeSpec[] {
  if (allThemesCache) return allThemesCache
  const list: MirrorThemeSpec[] = []
  let index = 0

  for (let f = 0; f < PALETTE_FAMILIES.length; f++) {
    const family = PALETTE_FAMILIES[f]
    for (let m = 0; m < WALLPAPER_MOTIFS.length; m++) {
      const motif = WALLPAPER_MOTIFS[m]
      for (let d = 0; d < THEME_MOODS.length; d++) {
        const mood = THEME_MOODS[d]
        index++
        const seed = f * 97 + m * 31 + d * 13 + 7
        const hueJitter = ((seed % 15) - 7) * 1.5
        const secJitter = ((seed % 19) - 9) * 2
        const satAdjust = mood === 'Soft' ? -18 : mood === 'Deep' ? 6 : 0
        list.push({
          id: `mt-${String(index).padStart(4, '0')}`,
          index,
          name: `${family.name} · ${motif.label} (${mood})`,
          familyId: family.id,
          familyName: family.name,
          motif: motif.id,
          motifLabel: motif.label,
          mood,
          hue: wrapHue(family.hue + hueJitter),
          secondaryHue: wrapHue(family.secondaryHue + secJitter),
          sat: clamp(family.sat + satAdjust, 16, 94),
          seed
        })
      }
    }
  }

  allThemesCache = list
  return list
}

export function getMirrorThemeById(
  id: string | null | undefined
): MirrorThemeSpec | undefined {
  if (!id || !id.startsWith('mt-')) return undefined
  const num = Number.parseInt(id.slice(3), 10)
  const all = getAllMirrorThemes()
  if (Number.isFinite(num) && num >= 1 && num <= all.length) {
    return all[num - 1]
  }
  return all.find((item) => item.id === id)
}

export function resolveMirrorThemeColors(
  theme: MirrorThemeSpec,
  mode: DisplayMode,
  amoled: boolean
): MirrorThemeResolvedColors {
  const family =
    PALETTE_FAMILIES.find((item) => item.id === theme.familyId) ??
    PALETTE_FAMILIES[0]
  const h = theme.hue
  const s = theme.sat

  if (mode === 'dark') {
    const l1 = theme.mood === 'Soft' ? 72 : theme.mood === 'Deep' ? 64 : 66
    const tint = amoled
      ? 0
      : theme.mood === 'Deep'
        ? clamp(family.tintDark + 6, 10, 34)
        : family.tintDark
    const baseLight = amoled
      ? 0
      : theme.mood === 'Deep'
        ? 7
        : theme.mood === 'Soft'
          ? 11
          : 9
    return {
      brand1: `hsl(${h} ${s}% ${l1}%)`,
      brand2: `hsl(${h} ${s}% ${clamp(l1 - 8, 42, 82)}%)`,
      brand3: `hsl(${h} ${s}% ${clamp(l1 + 7, 50, 88)}%)`,
      brandSoft: `hsla(${h}, ${s}%, ${l1}%, 0.16)`,
      bg: amoled ? '#000000' : `hsl(${h} ${tint}% ${baseLight}%)`,
      bgAlt: amoled
        ? '#050507'
        : `hsl(${h} ${tint}% ${clamp(baseLight - 2, 4, 14)}%)`,
      bgElv: amoled
        ? '#111114'
        : `hsl(${h} ${clamp(tint + 2, 4, 34)}% ${clamp(baseLight + 4, 8, 18)}%)`,
      text1: `hsl(${h} 14% 94%)`,
      text2: `hsl(${h} 10% 72%)`,
      accentGlow: `hsl(${theme.secondaryHue} ${s}% 62%)`
    }
  }

  const l1 = theme.mood === 'Soft' ? 44 : theme.mood === 'Deep' ? 38 : 42
  const tint =
    theme.mood === 'Soft'
      ? clamp(family.tintLight + 6, 8, 28)
      : family.tintLight
  const bgL = theme.mood === 'Soft' ? 97 : 99
  return {
    brand1: `hsl(${h} ${s}% ${l1}%)`,
    brand2: `hsl(${h} ${s}% ${clamp(l1 - 6, 26, 60)}%)`,
    brand3: `hsl(${h} ${s}% ${clamp(l1 + 8, 36, 70)}%)`,
    brandSoft: `hsla(${h}, ${s}%, ${l1}%, 0.14)`,
    bg: `hsl(${h} ${tint}% ${bgL}%)`,
    bgAlt: `hsl(${h} ${clamp(tint + 4, 6, 32)}% ${bgL - 3}%)`,
    bgElv: `hsl(${h} ${tint}% 100%)`,
    text1: `hsl(${h} 18% 15%)`,
    text2: `hsl(${h} 12% 38%)`,
    accentGlow: `hsl(${theme.secondaryHue} ${s}% 48%)`
  }
}

function encodeSvg(svg: string): string {
  const compact = svg.replace(/\s+/g, ' ').replace(/> </g, '><').trim()
  return `url("data:image/svg+xml,${encodeURIComponent(compact)}")`
}

function motifSvg(
  theme: MirrorThemeSpec,
  stroke1: string,
  stroke2: string,
  fillSoft: string
): { uri: string; size: string; repeat: string } {
  const angle = (theme.seed * 23) % 180
  const scaleMod = 1 + (theme.seed % 5) * 0.14

  switch (theme.motif) {
    case 'nebula': {
      const r1 = 36 + (theme.seed % 18)
      const r2 = 22 + ((theme.seed * 3) % 16)
      return {
        uri: encodeSvg(
          `<svg xmlns="http://www.w3.org/2000/svg" width="320" height="320" viewBox="0 0 320 320"><circle cx="${70 + (theme.seed % 50)}" cy="85" r="${r1}" fill="${fillSoft}"/><circle cx="240" cy="${200 + (theme.seed % 40)}" r="${r2}" fill="none" stroke="${stroke2}" stroke-width="1.2"/><path d="M20 260 Q 160 ${90 + (theme.seed % 70)} 300 40" fill="none" stroke="${stroke1}" stroke-width="1" stroke-dasharray="4 6"/></svg>`
        ),
        size: `${Math.round(320 * scaleMod)}px ${Math.round(320 * scaleMod)}px`,
        repeat: 'repeat'
      }
    }
    case 'topo': {
      const shift = theme.seed % 26
      return {
        uri: encodeSvg(
          `<svg xmlns="http://www.w3.org/2000/svg" width="240" height="240" viewBox="0 0 240 240"><g fill="none" stroke="${stroke1}" stroke-width="1"><path d="M0 ${40 + shift} Q60 ${10 + shift} 120 ${40 + shift} T240 ${40 + shift}"/><path d="M0 ${90 + shift} Q60 ${55 + shift} 120 ${90 + shift} T240 ${90 + shift}" stroke="${stroke2}"/><path d="M0 ${145 - shift} Q60 ${185 - shift} 120 ${145 - shift} T240 ${145 - shift}"/><path d="M0 ${200 + shift / 2} Q60 ${170 + shift / 2} 120 ${200 + shift / 2} T240 ${200 + shift / 2}" stroke="${stroke2}"/></g></svg>`
        ),
        size: `${Math.round(240 * scaleMod)}px ${Math.round(240 * scaleMod)}px`,
        repeat: 'repeat'
      }
    }
    case 'hex':
      return {
        uri: encodeSvg(
          `<svg xmlns="http://www.w3.org/2000/svg" width="56" height="98" viewBox="0 0 56 98"><g fill="none" stroke="${stroke1}" stroke-width="1"><path d="M28 0 L56 16 L56 48 L28 64 L0 48 L0 16 Z"/><path d="M28 64 L28 98" stroke="${stroke2}"/><circle cx="28" cy="32" r="${2 + (theme.seed % 4)}" fill="${fillSoft}" stroke="none"/></g></svg>`
        ),
        size: `${Math.round(56 * scaleMod)}px ${Math.round(98 * scaleMod)}px`,
        repeat: 'repeat'
      }
    case 'isometric':
      return {
        uri: encodeSvg(
          `<svg xmlns="http://www.w3.org/2000/svg" width="64" height="74" viewBox="0 0 64 74"><g fill="none" stroke="${stroke1}" stroke-width="1"><path d="M32 2 L62 19 L62 55 L32 72 L2 55 L2 19 Z"/><path d="M32 37 L32 72 M32 37 L62 19 M32 37 L2 19" stroke="${stroke2}"/></g></svg>`
        ),
        size: `${Math.round(64 * scaleMod)}px ${Math.round(74 * scaleMod)}px`,
        repeat: 'repeat'
      }
    case 'circuit': {
      const node = 24 + (theme.seed % 20)
      return {
        uri: encodeSvg(
          `<svg xmlns="http://www.w3.org/2000/svg" width="120" height="120" viewBox="0 0 120 120"><g fill="none" stroke="${stroke1}" stroke-width="1.2"><path d="M10 10 H${node} L${node + 18} 38 H108"/><path d="M14 96 H56 L74 72 H112" stroke="${stroke2}"/><circle cx="${node}" cy="10" r="3" fill="${stroke2}"/><circle cx="74" cy="72" r="3" fill="${stroke1}"/><rect x="92" y="28" width="10" height="10" rx="2"/></g></svg>`
        ),
        size: `${Math.round(120 * scaleMod)}px ${Math.round(120 * scaleMod)}px`,
        repeat: 'repeat'
      }
    }
    case 'waves': {
      const amp = 14 + (theme.seed % 16)
      return {
        uri: encodeSvg(
          `<svg xmlns="http://www.w3.org/2000/svg" width="160" height="80" viewBox="0 0 160 80"><g fill="none" stroke-width="1.2"><path d="M0 40 C40 ${40 - amp}, 40 ${40 + amp}, 80 40 S120 ${40 - amp}, 160 40" stroke="${stroke1}"/><path d="M0 64 C40 ${64 - amp}, 40 ${64 + amp}, 80 64 S120 ${64 - amp}, 160 64" stroke="${stroke2}"/></g></svg>`
        ),
        size: `${Math.round(160 * scaleMod)}px ${Math.round(80 * scaleMod)}px`,
        repeat: 'repeat'
      }
    }
    case 'starfield': {
      const ox = theme.seed % 40
      return {
        uri: encodeSvg(
          `<svg xmlns="http://www.w3.org/2000/svg" width="220" height="220" viewBox="0 0 220 220"><g stroke="${stroke2}" stroke-width="0.7" fill="${stroke1}"><line x1="${30 + ox}" y1="36" x2="112" y2="84"/><line x1="112" y1="84" x2="180" y2="48"/><line x1="112" y1="84" x2="148" y2="174"/><circle cx="${30 + ox}" cy="36" r="2.2"/><circle cx="112" cy="84" r="2.8"/><circle cx="180" cy="48" r="1.8"/><circle cx="148" cy="174" r="2.4"/><circle cx="48" cy="168" r="1.6"/><circle cx="195" cy="145" r="1.3"/></g></svg>`
        ),
        size: `${Math.round(220 * scaleMod)}px ${Math.round(220 * scaleMod)}px`,
        repeat: 'repeat'
      }
    }
    case 'prism':
      return {
        uri: encodeSvg(
          `<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100" viewBox="0 0 100 100"><g fill="none" stroke-width="1"><polygon points="0,0 100,0 50,50" fill="${fillSoft}" stroke="${stroke1}"/><polygon points="50,50 100,100 0,100" stroke="${stroke2}"/><line x1="0" y1="50" x2="100" y2="50" stroke="${stroke1}"/></g></svg>`
        ),
        size: `${Math.round(100 * scaleMod)}px ${Math.round(100 * scaleMod)}px`,
        repeat: 'repeat'
      }
    case 'dots': {
      const r = 1.6 + (theme.seed % 3) * 0.6
      return {
        uri: encodeSvg(
          `<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32"><circle cx="8" cy="8" r="${r}" fill="${stroke1}"/><circle cx="24" cy="24" r="${r * 0.85}" fill="${stroke2}"/></svg>`
        ),
        size: `${Math.round(28 * scaleMod)}px ${Math.round(28 * scaleMod)}px`,
        repeat: 'repeat'
      }
    }
    case 'grid':
      return {
        uri: encodeSvg(
          `<svg xmlns="http://www.w3.org/2000/svg" width="60" height="60" viewBox="0 0 60 60"><path d="M60 0 L0 0 0 60" fill="none" stroke="${stroke1}" stroke-width="1"/><path d="M30 0 V60 M0 30 H60" fill="none" stroke="${stroke2}" stroke-width="0.6" stroke-dasharray="2 4"/></svg>`
        ),
        size: `${Math.round(60 * scaleMod)}px ${Math.round(60 * scaleMod)}px`,
        repeat: 'repeat'
      }
    case 'scanlines':
      return {
        uri: encodeSvg(
          `<svg xmlns="http://www.w3.org/2000/svg" width="16" height="12" viewBox="0 0 16 12"><line x1="0" y1="2" x2="16" y2="2" stroke="${stroke1}" stroke-width="1.2"/><line x1="0" y1="8" x2="16" y2="8" stroke="${stroke2}" stroke-width="0.7"/></svg>`
        ),
        size: '16px 12px',
        repeat: 'repeat'
      }
    case 'aurora':
      return {
        uri: encodeSvg(
          `<svg xmlns="http://www.w3.org/2000/svg" width="400" height="240" viewBox="0 0 400 240"><g transform="rotate(${(angle % 24) - 12} 200 120)"><path d="M-40 90 Q120 20 260 110 T460 70" fill="none" stroke="${stroke1}" stroke-width="26" stroke-linecap="round"/><path d="M-40 165 Q150 220 280 130 T460 170" fill="none" stroke="${stroke2}" stroke-width="18" stroke-linecap="round"/></g></svg>`
        ),
        size: `${Math.round(420 * scaleMod)}px ${Math.round(250 * scaleMod)}px`,
        repeat: 'repeat'
      }
    case 'voronoi':
      return {
        uri: encodeSvg(
          `<svg xmlns="http://www.w3.org/2000/svg" width="128" height="128" viewBox="0 0 128 128"><g fill="none" stroke="${stroke1}" stroke-width="1"><path d="M0 44 L48 18 L96 42 L128 24"/><path d="M48 18 L60 74 L12 104 L0 86"/><path d="M96 42 L84 96 L128 110" stroke="${stroke2}"/><path d="M60 74 L84 96 L48 128"/></g></svg>`
        ),
        size: `${Math.round(128 * scaleMod)}px ${Math.round(128 * scaleMod)}px`,
        repeat: 'repeat'
      }
    case 'rings': {
      const rA = 20 + (theme.seed % 10)
      return {
        uri: encodeSvg(
          `<svg xmlns="http://www.w3.org/2000/svg" width="140" height="140" viewBox="0 0 140 140"><g fill="none" stroke-width="1"><circle cx="70" cy="70" r="${rA}" stroke="${stroke1}"/><circle cx="70" cy="70" r="${rA + 20}" stroke="${stroke2}"/><circle cx="70" cy="70" r="${rA + 40}" stroke="${stroke1}"/></g></svg>`
        ),
        size: `${Math.round(140 * scaleMod)}px ${Math.round(140 * scaleMod)}px`,
        repeat: 'repeat'
      }
    }
    case 'chevrons':
      return {
        uri: encodeSvg(
          `<svg xmlns="http://www.w3.org/2000/svg" width="48" height="48" viewBox="0 0 48 48"><g fill="none" stroke-width="1.3"><polyline points="0,24 24,6 48,24" stroke="${stroke1}"/><polyline points="0,42 24,24 48,42" stroke="${stroke2}"/></g></svg>`
        ),
        size: `${Math.round(48 * scaleMod)}px ${Math.round(48 * scaleMod)}px`,
        repeat: 'repeat'
      }
    case 'linen':
    default:
      return {
        uri: encodeSvg(
          `<svg xmlns="http://www.w3.org/2000/svg" width="36" height="36" viewBox="0 0 36 36"><path d="M0 36 L36 0 M-9 9 L9 -9 M27 45 L45 27" stroke="${stroke1}" stroke-width="0.9"/><path d="M0 0 L36 36" stroke="${stroke2}" stroke-width="0.6"/></svg>`
        ),
        size: `${Math.round(36 * scaleMod)}px ${Math.round(36 * scaleMod)}px`,
        repeat: 'repeat'
      }
  }
}

export function buildMirrorWallpaper(
  theme: MirrorThemeSpec,
  mode: DisplayMode
): MirrorWallpaperStyle {
  const cacheKey = `${theme.id}:${mode}`
  const cached = wallpaperCache.get(cacheKey)
  if (cached) return cached

  const h1 = theme.hue
  const h2 = theme.secondaryHue
  const s = theme.sat
  const angle = (theme.seed * 37) % 360
  const x1 = 12 + (theme.seed % 32)
  const y1 = 10 + ((theme.seed * 5) % 28)
  const x2 = 72 + (theme.seed % 20)
  const y2 = 68 + ((theme.seed * 3) % 24)

  const alphaLine1 = mode === 'dark' ? 0.24 : 0.22
  const alphaLine2 = mode === 'dark' ? 0.17 : 0.16
  const stroke1 = `hsla(${h1}, ${s}%, ${mode === 'dark' ? 66 : 42}%, ${alphaLine1})`
  const stroke2 = `hsla(${h2}, ${s}%, ${mode === 'dark' ? 64 : 44}%, ${alphaLine2})`
  const fillSoft = `hsla(${h1}, ${s}%, ${mode === 'dark' ? 58 : 48}%, 0.08)`

  const svg = motifSvg(theme, stroke1, stroke2, fillSoft)
  const glow1 = `hsla(${h1}, ${s}%, ${mode === 'dark' ? 50 : 62}%, ${mode === 'dark' ? 0.26 : 0.24})`
  const glow2 = `hsla(${h2}, ${s}%, ${mode === 'dark' ? 46 : 60}%, ${mode === 'dark' ? 0.22 : 0.2})`
  const gradientLayer = `radial-gradient(circle at ${x1}% ${y1}%, ${glow1} 0%, transparent 54%), radial-gradient(circle at ${x2}% ${y2}%, ${glow2} 0%, transparent 52%), linear-gradient(${angle}deg, hsla(${h1}, ${s}%, 50%, 0.06), hsla(${h2}, ${s}%, 50%, 0.06))`

  const style: MirrorWallpaperStyle = {
    backgroundImage: `${svg.uri}, ${gradientLayer}`,
    backgroundSize: `${svg.size}, 100% 100%, 100% 100%, 100% 100%`,
    backgroundRepeat: `${svg.repeat}, no-repeat, no-repeat, no-repeat`,
    backgroundPosition: `${(theme.seed * 11) % 60}px ${(theme.seed * 7) % 60}px, center, center, center`
  }

  if (wallpaperCache.size >= 256) {
    const oldestKey = wallpaperCache.keys().next().value
    if (oldestKey) wallpaperCache.delete(oldestKey)
  }
  wallpaperCache.set(cacheKey, style)
  return style
}

export function buildCardPreviewStyle(
  theme: MirrorThemeSpec,
  mode: DisplayMode
): Record<string, string> {
  const colors = resolveMirrorThemeColors(theme, mode, false)
  const angle = (theme.seed * 41) % 360
  return {
    background: `linear-gradient(${angle}deg, ${colors.bgAlt} 0%, ${colors.bg} 45%, ${colors.brandSoft} 100%)`,
    borderColor: colors.brand1
  }
}
