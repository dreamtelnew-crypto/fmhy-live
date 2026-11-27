import fs from 'node:fs'
import path from 'node:path'

const ALLOWED_CATS = new Map([
  ['sans-serif', 's'],
  ['serif', 'r'],
  ['display', 'd'],
  ['monospace', 'm'],
  ['handwriting', 'h']
])

async function main() {
  const res = await fetch('https://api.fontsource.org/v1/fonts', {
    signal: AbortSignal.timeout(20_000)
  })
  if (!res.ok) {
    throw new Error(`Fontsource API returned HTTP ${res.status}`)
  }
  const items = await res.json()

  const seen = new Set()
  const lines = []
  for (const item of items) {
    if (!item || typeof item.family !== 'string') continue
    if (!Array.isArray(item.subsets) || !item.subsets.includes('latin'))
      continue
    const code = ALLOWED_CATS.get(item.category)
    if (!code) continue
    const family = item.family.trim()
    if (!family || family.includes('|') || seen.has(family)) continue
    seen.add(family)
    lines.push(`${family}|${code}`)
  }

  lines.sort((a, b) => a.localeCompare(b))

  const outPath = path.resolve('docs/.vitepress/theme/data/fontsCatalog.ts')
  fs.mkdirSync(path.dirname(outPath), { recursive: true })
  const header = `// Auto-generated verified Google/Fontsource Latin font catalog (${lines.length} families).\n// Format: "<family>|<categoryCode>" where s=sans-serif, r=serif, d=display, m=monospace, h=handwriting.\n\nexport const FONT_CATEGORY_MAP = {\n  s: 'sans-serif',\n  r: 'serif',\n  d: 'display',\n  m: 'monospace',\n  h: 'handwriting'\n} as const\n\nexport type FontCategoryCode = keyof typeof FONT_CATEGORY_MAP\nexport type FontCategoryName = (typeof FONT_CATEGORY_MAP)[FontCategoryCode]\n\nexport interface FontEntry {\n  family: string\n  category: FontCategoryName\n  code: FontCategoryCode\n  isSystem?: boolean\n}\n\nexport const SYSTEM_FONTS: FontEntry[] = [\n  { family: 'Default Theme Font', category: 'sans-serif', code: 's', isSystem: true },\n  { family: 'System UI', category: 'sans-serif', code: 's', isSystem: true },\n  { family: 'Segoe UI', category: 'sans-serif', code: 's', isSystem: true },\n  { family: 'Helvetica Neue', category: 'sans-serif', code: 's', isSystem: true },\n  { family: 'Georgia', category: 'serif', code: 'r', isSystem: true },\n  { family: 'Palatino Linotype', category: 'serif', code: 'r', isSystem: true },\n  { family: 'Trebuchet MS', category: 'display', code: 'd', isSystem: true },\n  { family: 'Consolas', category: 'monospace', code: 'm', isSystem: true }\n]\n\nexport const FONT_CATALOG_RAW = ${JSON.stringify(lines.join('\n'))}\n\nlet cachedFonts: FontEntry[] | null = null\n\nexport function getFontCatalog(): FontEntry[] {\n  if (cachedFonts) return cachedFonts\n  const parsed = FONT_CATALOG_RAW.split('\\n')\n    .filter(Boolean)\n    .map((line) => {\n      const idx = line.lastIndexOf('|')\n      const family = line.slice(0, idx)\n      const code = (line.slice(idx + 1) || 's') as FontCategoryCode\n      return {\n        family,\n        code,\n        category: FONT_CATEGORY_MAP[code] || 'sans-serif'\n      }\n    })\n  cachedFonts = [...SYSTEM_FONTS, ...parsed]\n  return cachedFonts\n}\n`

  fs.writeFileSync(outPath, header, 'utf8')
  console.log(
    `Wrote ${lines.length} Latin fonts + 8 system fonts to ${outPath}.`
  )
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
