import fs from 'node:fs'
import path from 'node:path'

function updateFile(relPath, transform) {
  const fullPath = path.resolve(relPath)
  const raw = fs.readFileSync(fullPath, 'utf8')
  const eol = raw.includes('\r\n') ? '\r\n' : '\n'
  const normalized = raw.replace(/\r\n/g, '\n')
  const updated = transform(normalized)
  if (updated !== normalized) {
    const out = eol === '\r\n' ? updated.replace(/\n/g, '\r\n') : updated
    fs.writeFileSync(fullPath, out, 'utf8')
    console.log(`Updated ${relPath}`)
  }
}

function replaceOnce(text, target, replacement, label) {
  if (text.includes(replacement)) return text
  if (!text.includes(target)) {
    throw new Error(
      `Expected snippet not found in ${label}: ${target.slice(0, 80)}`
    )
  }
  return text.replace(target, replacement)
}

// 1. Dynamic baseUrl, subpath-safe head links, and distinct mirror title
updateFile('docs/.vitepress/config.mts', (text) => {
  let out = replaceOnce(
    text,
    `const baseUrl = process.env.GITHUB_ACTIONS ? '/edit' : '/'`,
    `const repoName = process.env.GITHUB_REPOSITORY?.split('/')[1]
const baseUrl =
  process.env.VITEPRESS_BASE ??
  (process.env.GITHUB_ACTIONS && repoName && !repoName.endsWith('.github.io')
    ? \`/\${repoName}\`
    : '/')
const basePrefix = baseUrl === '/' ? '' : baseUrl.replace(/\\/+$/, '')`,
    'docs/.vitepress/config.mts (baseUrl)'
  )

  out = replaceOnce(
    out,
    `  title: 'FMHY',
  description: meta.description,
  titleTemplate: ':title • freemediaheckyeah',`,
    `  title: 'FMHY Mirror',
  description: meta.description,
  titleTemplate: ':title • FMHY Mirror',`,
    'docs/.vitepress/config.mts (title)'
  )

  for (const asset of [
    '/fmhy.ico',
    '/feed.rss',
    '/manifest.json',
    '/pwa_icon.png'
  ]) {
    const rawHref = `href: '${asset}'`
    const prefixedHref = `href: \`\${basePrefix}${asset}\``
    if (out.includes(rawHref)) {
      out = out.replaceAll(rawHref, prefixedHref)
    }
  }

  out = replaceOnce(
    out,
    `            {
              urlPattern: ({ request }) => request.mode === 'navigate',
              handler: 'NetworkFirst',
              options: {
                cacheName: 'pages-cache',
                expiration: {
                  maxEntries: 50,
                  maxAgeSeconds: 60 * 60 * 24 // 1 day
                }
              }
            }`,
    `            {
              urlPattern: ({ request }) => request.mode === 'navigate',
              handler: 'NetworkFirst',
              options: {
                cacheName: 'pages-cache',
                networkTimeoutSeconds: 4,
                expiration: {
                  maxEntries: 200,
                  maxAgeSeconds: 60 * 60 * 24 * 30 // 30 days
                },
                cacheableResponse: {
                  statuses: [0, 200]
                }
              }
            },
            {
              urlPattern: /(?:mirror-updates|mirror-health)\\.json$/i,
              handler: 'NetworkFirst',
              options: {
                cacheName: 'mirror-data-cache',
                networkTimeoutSeconds: 4,
                expiration: {
                  maxEntries: 10,
                  maxAgeSeconds: 60 * 60 * 24 * 7
                },
                cacheableResponse: {
                  statuses: [0, 200]
                }
              }
            },
            {
              urlPattern: /(?:semantic-index\\.bin|@localSearchIndex.*\\.js)$/i,
              handler: 'StaleWhileRevalidate',
              options: {
                cacheName: 'search-index-cache',
                expiration: {
                  maxEntries: 16,
                  maxAgeSeconds: 60 * 60 * 24 * 14
                },
                cacheableResponse: {
                  statuses: [0, 200]
                }
              }
            }`,
    'docs/.vitepress/config.mts (Workbox offline cache)'
  )

  if (!out.includes(`fmhy-mirror-boot-fonts`)) {
    out = replaceOnce(
      out,
      `            if (varsJson) {
              var vars = JSON.parse(varsJson);
              for (var k in vars) {
                if (Object.prototype.hasOwnProperty.call(vars, k) && k.indexOf('--vp-') === 0) {
                  d.style.setProperty(k, vars[k]);
                }
              }
            }`,
      `            if (varsJson) {
              var vars = JSON.parse(varsJson);
              for (var k in vars) {
                if (
                  Object.prototype.hasOwnProperty.call(vars, k) &&
                  (k.indexOf('--vp-') === 0 || k.indexOf('--fmhy-') === 0)
                ) {
                  d.style.setProperty(k, vars[k]);
                }
              }
            }
            var bootFontsJson = localStorage.getItem('fmhy-mirror-boot-fonts');
            if (bootFontsJson) {
              var bf = JSON.parse(bootFontsJson);
              if (bf.hasWp) d.classList.add('has-mirror-wallpaper');
              var injectFont = function(id, href) {
                if (!href || href.indexOf('https://fonts.googleapis.com/') !== 0) return;
                if (document.getElementById(id)) return;
                var link = document.createElement('link');
                link.id = id;
                link.rel = 'stylesheet';
                link.href = href;
                document.head.appendChild(link);
              };
              injectFont('fmhy-gfont-body', bf.body);
              injectFont('fmhy-gfont-mono', bf.mono);
            }`,
      'docs/.vitepress/config.mts (pre-paint mirror fonts)'
    )
  }

  if (!out.includes('google-fonts-files-cache')) {
    out = replaceOnce(
      out,
      `              urlPattern: /^https:\\/\\/fonts\\.googleapis\\.com\\/.*/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'google-fonts-cache',
                expiration: {
                  maxEntries: 10,
                  maxAgeSeconds: 60 * 60 * 24 * 365 // 365 days
                },
                cacheableResponse: {
                  statuses: [0, 200]
                }
              }`,
      `              urlPattern: /^https:\\/\\/fonts\\.googleapis\\.com\\/.*/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'google-fonts-cache',
                expiration: {
                  maxEntries: 20,
                  maxAgeSeconds: 60 * 60 * 24 * 365 // 365 days
                },
                cacheableResponse: {
                  statuses: [0, 200]
                }
              }
            },
            {
              urlPattern: /^https:\\/\\/fonts\\.gstatic\\.com\\/.*/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'google-fonts-files-cache',
                expiration: {
                  maxEntries: 60,
                  maxAgeSeconds: 60 * 60 * 24 * 365 // 365 days
                },
                cacheableResponse: {
                  statuses: [0, 200]
                }
              }`,
      'docs/.vitepress/config.mts (Google Fonts files cache)'
    )
  }

  return out
})

// 2. Differentiate instance metadata and disable broken feedback link when API is off
updateFile('docs/.vitepress/shared.ts', (text) => {
  let out = replaceOnce(
    text,
    `export const meta = {
  name: 'freemediaheckyeah',
  description: 'The largest collection of free stuff on the internet!',
  hostname: 'https://fmhy.net',`,
    `const safeEnv = (key: string) =>
  typeof process !== 'undefined' ? process.env?.[key] : undefined

const vercelHost =
  safeEnv('VERCEL_PROJECT_PRODUCTION_URL') || safeEnv('VERCEL_URL')

export const meta = {
  name: 'FMHY Mirror',
  description: 'Personal live mirror synced from fmhy/edit.',
  hostname:
    safeEnv('SITE_HOST') ||
    (vercelHost ? \`https://\${vercelHost}\` : 'https://localhost'),`,
    'docs/.vitepress/shared.ts (meta)'
  )

  const duplicateSafeEnv = `const safeEnv = (key: string) =>
  typeof process !== 'undefined' ? process.env?.[key] : undefined

// Treat the common falsy spellings as "off", not just the exact string 'false'.`
  if (out.includes(duplicateSafeEnv)) {
    out = out.replace(
      duplicateSafeEnv,
      `// Treat the common falsy spellings as "off", not just the exact string 'false'.`
    )
  } else if (
    out.lastIndexOf('const safeEnv') !== out.indexOf('const safeEnv')
  ) {
    throw new Error(
      'Duplicate safeEnv declaration found in docs/.vitepress/shared.ts'
    )
  }

  out = replaceOnce(
    out,
    `if (isFalsy(safeEnv('FMHY_BUILD_API'))) {
  meta.build.api = false
}`,
    `if (
  isFalsy(safeEnv('FMHY_BUILD_API')) ||
  ((safeEnv('VERCEL') || safeEnv('GITHUB_ACTIONS')) &&
    safeEnv('FMHY_BUILD_API') !== 'true')
) {
  meta.build.api = false
}`,
    'docs/.vitepress/shared.ts (api default)'
  )

  out = replaceOnce(
    out,
    `export const feedback = \`<a href="/feedback" class="feedback-footer">Made with ❤</a>\``,
    `export const feedback = meta.build.api
  ? \`<a href="/feedback" class="feedback-footer">Made with ❤</a>\`
  : \`Mirror synced from <a href="https://github.com/fmhy/edit">fmhy/edit</a>\``,
    'docs/.vitepress/shared.ts (feedback)'
  )

  if (!out.includes(`'studio.md'`)) {
    out = replaceOnce(
      out,
      `  'sandbox.md',
  'startpage.md'
]`,
      `  'sandbox.md',
  'startpage.md',
  'mirror-updates.md',
  'my-vault.md',
  'studio.md'
]`,
      'docs/.vitepress/shared.ts (excluded)'
    )
  }

  if (!out.includes(`link: '/studio'`)) {
    out = replaceOnce(
      out,
      `  { text: '📑 Changelog', link: '/posts/changelog-sites' },
  {
    text: '🛠️ Tools',`,
      `  { text: '📑 Changelog', link: '/posts/changelog-sites' },
  { text: '⭐ Vault', link: '/my-vault' },
  { text: '🎨 Studio', link: '/studio' },
  { text: '🔄 Digest', link: '/mirror-updates' },
  {
    text: '🛠️ Tools',`,
      'docs/.vitepress/shared.ts (nav)'
    )
    out = replaceOnce(
      out,
      `  {
    text: '<span class="i-twemoji:light-bulb"></span> Contribute',
    link: '/other/contributing'
  },`,
      `  {
    text: '<span class="i-twemoji:light-bulb"></span> Contribute',
    link: '/other/contributing'
  },
  {
    text: '<span class="i-twemoji:star"></span> My Vault',
    link: '/my-vault'
  },
  {
    text: '<span class="i-twemoji:artist-palette"></span> Theme Studio',
    link: '/studio'
  },
  {
    text: '<span class="i-twemoji:counterclockwise-arrows-button"></span> Mirror Updates',
    link: '/mirror-updates'
  },`,
      'docs/.vitepress/shared.ts (sidebar)'
    )
  }

  return out
})

// 2b. Exclude custom mirror pages from wiki markdown header transformer
updateFile('docs/.vitepress/transformer/constants.ts', (text) => {
  if (text.includes(`'studio.md'`)) return text
  return replaceOnce(
    text,
    `  'sandbox.md',
  'startpage.md'
]`,
    `  'sandbox.md',
  'startpage.md',
  'mirror-updates.md',
  'my-vault.md',
  'studio.md'
]`,
    'docs/.vitepress/transformer/constants.ts (excluded)'
  )
})

// 2c. Mount MobileQuickBar, DocLinkTools, LiveWallpaperCanvas, HiddenVaultPanel, and ThemeStudio inside Layout.vue
updateFile('docs/.vitepress/theme/Layout.vue', (text) => {
  let out = text
  if (!out.includes('ThemeStudio')) {
    out = replaceOnce(
      out,
      `import CriticalDialog from './components/CriticalDialog.vue'`,
      `import CriticalDialog from './components/CriticalDialog.vue'
import DocLinkTools from './components/DocLinkTools.vue'
import HiddenVaultPanel from './components/HiddenVaultPanel.vue'
import LiveWallpaperCanvas from './components/LiveWallpaperCanvas.vue'
import MobileQuickBar from './components/MobileQuickBar.vue'`,
      'docs/.vitepress/theme/Layout.vue (imports)'
    )
    out = replaceOnce(
      out,
      `import Sidebar from './components/SidebarCard.vue'`,
      `import Sidebar from './components/SidebarCard.vue'
import ThemeStudio from './components/ThemeStudio.vue'`,
      'docs/.vitepress/theme/Layout.vue (studio component import)'
    )
    out = replaceOnce(
      out,
      `import { getCriticalNote } from './composables/criticalRegistry'`,
      `import { getCriticalNote } from './composables/criticalRegistry'
import { isHiddenVaultOpen } from './composables/hiddenVault'
import { isStudioOpen } from './composables/mirrorAppearance'`,
      'docs/.vitepress/theme/Layout.vue (studio & vault import)'
    )
    out = replaceOnce(
      out,
      `onMounted(() => {`,
      `const checkHiddenVaultHash = () => {
  const hash = window.location.hash.replace('#', '').toLowerCase()
  if (hash === 'vault' || hash === '18+' || hash === 'nsfw') {
    isHiddenVaultOpen.value = true
  }
}

const closeHiddenVault = () => {
  isHiddenVaultOpen.value = false
  const hash = window.location.hash.replace('#', '').toLowerCase()
  if (hash === 'vault' || hash === '18+' || hash === 'nsfw') {
    window.history.replaceState(
      null,
      '',
      window.location.pathname + window.location.search
    )
  }
}

let vaultLogoClicks = 0
let vaultLogoTimer: ReturnType<typeof setTimeout> | null = null

const handleHiddenVaultKey = (e: KeyboardEvent) => {
  if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 'v') {
    e.preventDefault()
    isHiddenVaultOpen.value = !isHiddenVaultOpen.value
  }
}

const handleHiddenVaultLogoClick = (e: MouseEvent) => {
  const target = e.target as HTMLElement | null
  if (!target?.closest('.VPNavBarTitle')) return
  vaultLogoClicks += 1
  if (vaultLogoTimer) clearTimeout(vaultLogoTimer)
  if (vaultLogoClicks >= 5) {
    vaultLogoClicks = 0
    e.preventDefault()
    isHiddenVaultOpen.value = true
    return
  }
  vaultLogoTimer = setTimeout(() => {
    vaultLogoClicks = 0
  }, 2000)
}

onMounted(() => {`,
      'docs/.vitepress/theme/Layout.vue (hidden vault handlers)'
    )
    out = replaceOnce(
      out,
      `  window.addEventListener('click', handleClick, { capture: true })`,
      `  window.addEventListener('click', handleClick, { capture: true })
  window.addEventListener('click', handleHiddenVaultLogoClick, {
    passive: false
  })`,
      'docs/.vitepress/theme/Layout.vue (vault logo listener)'
    )
    out = replaceOnce(
      out,
      `  window.addEventListener('click', handleAnyClick, { passive: true })`,
      `  window.addEventListener('click', handleAnyClick, { passive: true })
  window.addEventListener('hashchange', checkHiddenVaultHash)
  window.addEventListener('keydown', handleHiddenVaultKey)
  checkHiddenVaultHash()`,
      'docs/.vitepress/theme/Layout.vue (vault listeners)'
    )
    out = replaceOnce(
      out,
      `  window.removeEventListener('click', handleClick, { capture: true })`,
      `  window.removeEventListener('click', handleClick, { capture: true })
  window.removeEventListener('click', handleHiddenVaultLogoClick)`,
      'docs/.vitepress/theme/Layout.vue (vault cleanup 1)'
    )
    out = replaceOnce(
      out,
      `  window.removeEventListener('click', handleAnyClick)`,
      `  window.removeEventListener('click', handleAnyClick)
  window.removeEventListener('hashchange', checkHiddenVaultHash)
  window.removeEventListener('keydown', handleHiddenVaultKey)`,
      'docs/.vitepress/theme/Layout.vue (vault cleanup 2)'
    )
    out = replaceOnce(
      out,
      `<template>\n  <div class="fmhy-scroll-inset"`,
      `<template>\n  <div class="fmhy-wallpaper-backdrop" aria-hidden="true"></div>\n  <LiveWallpaperCanvas />\n  <div class="fmhy-scroll-inset"`,
      'docs/.vitepress/theme/Layout.vue (backdrop)'
    )
    out = replaceOnce(
      out,
      `  </CriticalDialog>
</template>`,
      `  </CriticalDialog>
  <DocLinkTools />
  <MobileQuickBar />
  <Teleport to="body">
    <div
      v-if="isStudioOpen"
      class="fmhy-studio-modal-backdrop"
      @click.self="isStudioOpen = false"
    >
      <div class="fmhy-studio-modal-wrap">
        <ThemeStudio @close="isStudioOpen = false" />
      </div>
    </div>
    <HiddenVaultPanel v-if="isHiddenVaultOpen" @close="closeHiddenVault" />
  </Teleport>
</template>`,
      'docs/.vitepress/theme/Layout.vue (template)'
    )
    if (!out.includes('.fmhy-studio-modal-backdrop')) {
      out = replaceOnce(
        out,
        `html:not(.dark)::view-transition-new(root) {
  clip-path: circle(0px);
}`,
        `html:not(.dark)::view-transition-new(root) {
  clip-path: circle(0px);
}

.fmhy-studio-modal-backdrop {
  position: fixed;
  inset: 0;
  z-index: 90;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 16px;
  background: rgba(0, 0, 0, 0.56);
  backdrop-filter: blur(6px);
}

.fmhy-studio-modal-wrap {
  width: min(920px, 100%);
  max-height: 90vh;
  overflow-y: auto;
  border-radius: 16px;
  box-shadow: 0 24px 60px rgba(0, 0, 0, 0.35);
}`,
        'docs/.vitepress/theme/Layout.vue (styles)'
      )
    }
  }
  return out
})

// 3. Make seasonal favicons work under repository subpath deployments and init appearance
updateFile('docs/.vitepress/theme/index.ts', (text) => {
  let out = text
  if (!out.includes('withBase')) {
    out = replaceOnce(
      out,
      `import type { Theme } from 'vitepress'`,
      `import type { Theme } from 'vitepress'\nimport { withBase } from 'vitepress'`,
      'docs/.vitepress/theme/index.ts (import)'
    )
  }
  if (!out.includes('mirrorStudio.css')) {
    out = replaceOnce(
      out,
      `import './style.scss'`,
      `import { initMirrorAppearance } from './composables/mirrorAppearance'\n\nimport './style.scss'\nimport './styles/mirrorStudio.css'`,
      'docs/.vitepress/theme/index.ts (styles)'
    )
  }
  if (!out.includes('initMirrorAppearance()')) {
    out = replaceOnce(
      out,
      `    if (typeof window !== 'undefined') {\n      applySeasonalBranding()`,
      `    if (typeof window !== 'undefined') {\n      initMirrorAppearance()\n      applySeasonalBranding()`,
      'docs/.vitepress/theme/index.ts (initMirrorAppearance)'
    )
  }

  out = out.replace(
    /(?<!withBase\()'(\/(?:june_icon\.webp|hall\.png|fmhy\.ico|pwa_icon\.png))'/g,
    (_, iconPath) => `withBase('${iconPath}')`
  )

  return out
})

// 4. Differentiate home page hero per FMHY self-hosting guidelines
updateFile('docs/index.md', (text) => {
  if (
    text.includes('name: FMHY Mirror') &&
    text.includes('Personal live mirror of freemediaheckyeah')
  ) {
    return text
  }
  return replaceOnce(
    text,
    `hero:
  name: freemediaheckyeah
  tagline: The largest collection of free stuff on the internet!`,
    `hero:
  name: FMHY Mirror
  tagline:
    Personal live mirror of freemediaheckyeah, auto-synced daily from fmhy/edit.`,
    'docs/index.md (hero)'
  )
})

// 5. Make PWA manifest relative so "Add to Home Screen" works on any subpath
updateFile('docs/public/manifest.json', (text) => {
  const manifest = JSON.parse(text)
  const needsUpdate =
    manifest.name !== 'FMHY Mirror' ||
    manifest.short_name !== 'FMHY Mirror' ||
    manifest.scope !== './' ||
    manifest.start_url !== './'
  if (!needsUpdate) return text

  manifest.name = 'FMHY Mirror'
  manifest.short_name = 'FMHY Mirror'
  manifest.description = 'Personal live mirror synced from fmhy/edit.'
  manifest.scope = './'
  manifest.start_url = './'
  if (Array.isArray(manifest.icons)) {
    manifest.icons = manifest.icons.map((icon) => ({
      ...icon,
      src: String(icon.src || '').replace(/^\/+/, '')
    }))
  }
  if (Array.isArray(manifest.screenshots)) {
    manifest.screenshots = manifest.screenshots.map((shot) => ({
      ...shot,
      src: String(shot.src || '').replace(/^\/+/, '')
    }))
  }
  return JSON.stringify(manifest, null, 2) + '\n'
})

// 6. Auto-deploy GitHub Pages on push to main + workflow_call
updateFile(
  '.github/workflows/deploy-gh-pages.yml',
  () => `name: Deploy to GitHub Pages

on:
  push:
    branches:
      - main
  workflow_dispatch:
  workflow_call:

permissions:
  contents: read
  pages: write
  id-token: write

concurrency:
  group: pages
  cancel-in-progress: false

jobs:
  build:
    runs-on: ubuntu-latest
    steps:
      - name: Checkout
        uses: actions/checkout@v6
        with:
          # Full history so generate-removed.js can read git log for the
          # "recently removed" page.
          fetch-depth: 0
      - uses: pnpm/action-setup@v6
      - name: Setup Node
        uses: actions/setup-node@v6
        with:
          node-version: 24
          cache: pnpm
      - name: Setup Pages
        uses: actions/configure-pages@v6
      - name: Cache semantic search embeddings
        uses: actions/cache@v4
        with:
          path: docs/.vitepress/cache
          key: semantic-cache-\${{ hashFiles('docs/**/*.md', '!docs/public/single-page.md', '!docs/recently-removed.md') }}
          restore-keys: |
            semantic-cache-
      - name: Install dependencies
        run: pnpm install
      - name: Build with VitePress
        env:
          FMHY_BUILD_API: 'false'
          SITE_HOST: https://\${{ github.repository_owner }}.github.io
        run: |
          pnpm docs:build
          touch docs/.vitepress/dist/.nojekyll
      - name: Upload artifact
        id: deployment
        uses: actions/upload-pages-artifact@v5
        with:
          path: docs/.vitepress/dist

  deploy:
    environment:
      name: github-pages
      url: \${{ steps.deployment.outputs.page_url }}
    needs: build
    runs-on: ubuntu-latest
    name: Deploy
    steps:
      - name: Deploy to GitHub Pages
        id: deployment
        uses: actions/deploy-pages@v5
`
)

// 7. Skip upstream Cloudflare Worker & PR preview deployments in mirror repos
updateFile('.github/workflows/deploy-api.yml', (text) => {
  return replaceOnce(
    text,
    `  ci:
    name: Build and Deploy`,
    `  ci:
    if: github.repository == 'fmhy/edit'
    name: Build and Deploy`,
    '.github/workflows/deploy-api.yml'
  )
})

updateFile('.github/workflows/pr-preview-build.yml', (text) => {
  if (text.includes(`github.repository == 'fmhy/edit'`)) return text
  return replaceOnce(
    text,
    `  decide:
    name: Check preview eligibility
    runs-on: ubuntu-latest
    if: >-`,
    `  decide:
    name: Check preview eligibility
    runs-on: ubuntu-latest
    if: >-
      github.repository == 'fmhy/edit' && (`,
    '.github/workflows/pr-preview-build.yml (if open)'
  ).replace(
    `      || github.event.label.name == 'preview' || github.event.label.name ==
      'skip-preview'`,
    `      || github.event.label.name == 'preview' || github.event.label.name ==
      'skip-preview')`
  )
})

updateFile('.github/workflows/pr-preview-deploy.yml', (text) => {
  if (text.includes(`github.repository == 'fmhy/edit'`)) return text
  return replaceOnce(
    text,
    `  deploy:
    name: Deploy preview artifact
    if: >-
      github.event.workflow_run.conclusion == 'success' &&`,
    `  deploy:
    name: Deploy preview artifact
    if: >-
      github.repository == 'fmhy/edit' &&
      github.event.workflow_run.conclusion == 'success' &&`,
    '.github/workflows/pr-preview-deploy.yml'
  )
})

// 8. Ensure generate-removed.js, package.json, and .gitignore preserve mirror pages & generators
updateFile('scripts/generate-removed.js', (text) => {
  if (text.includes(`'docs/studio.md'`)) return text
  return replaceOnce(
    text,
    `  'docs/public/single-page.md',
  OUTPUT_FILE`,
    `  'docs/public/single-page.md',
  'docs/mirror-updates.md',
  'docs/my-vault.md',
  'docs/studio.md',
  OUTPUT_FILE`,
    'scripts/generate-removed.js (IGNORED_FILES)'
  )
})

updateFile('package.json', (text) => {
  let out = text
  if (!out.includes('generate-mirror-updates.mjs')) {
    out = replaceOnce(
      out,
      `"docs:build": "node scripts/generate-removed.js && node scripts/generate-single-page.js && vitepress build docs/",`,
      `"docs:build": "node scripts/generate-removed.js && node scripts/generate-single-page.js && node scripts/generate-mirror-updates.mjs && vitepress build docs/",`,
      'package.json (docs:build)'
    )
    out = replaceOnce(
      out,
      `"docs:dev": "node scripts/generate-removed.js && node scripts/generate-single-page.js && vitepress dev docs/",`,
      `"docs:dev": "node scripts/generate-removed.js && node scripts/generate-single-page.js && node scripts/generate-mirror-updates.mjs && vitepress dev docs/",`,
      'package.json (docs:dev)'
    )
  }
  if (!out.includes('"check:links"')) {
    out = replaceOnce(
      out,
      `"docs:preview": "vitepress preview docs/",`,
      `"docs:preview": "vitepress preview docs/",\n    "check:links": "node scripts/check-mirror-links.mjs",`,
      'package.json (check:links)'
    )
  }
  return out
})

updateFile('.gitignore', (text) => {
  if (text.includes('docs/public/mirror-updates.json')) return text
  return replaceOnce(
    text,
    `docs/public/single-page.md`,
    `docs/public/single-page.md\ndocs/public/mirror-updates.json`,
    '.gitignore'
  )
})

// 9. Harden semantic indexing on low-core CI containers (avoid Worker hang, add exit handler + progress)
updateFile('docs/.vitepress/hooks/semantic.ts', (text) => {
  let out = text
  if (!out.includes('FMHY_SKIP_SEMANTIC')) {
    out = replaceOnce(
      out,
      `export async function generateSemanticIndex(config: SiteConfig) {\n  const start = performance.now()`,
      `export async function generateSemanticIndex(config: SiteConfig) {\n  if (process.env.FMHY_SKIP_SEMANTIC === 'true') {\n    consola.info('Skipping semantic search index (FMHY_SKIP_SEMANTIC=true).')\n    return\n  }\n  const start = performance.now()`,
      'docs/.vitepress/hooks/semantic.ts (FMHY_SKIP_SEMANTIC)'
    )
  }
  if (out.includes('Semantic worker exited unexpectedly')) return out
  return replaceOnce(
    out,
    `async function embedAll(texts: string[]): Promise<Float32Array> {
  const out = new Float32Array(texts.length * SEMANTIC_DIMS)
  const batches: number[] = []
  for (let i = 0; i < texts.length; i += BATCH_SIZE) batches.push(i)
  const threads = Math.max(
    1,
    Math.min(os.availableParallelism() - 1, batches.length)
  )
  const workers = Array.from(
    { length: threads },
    () => new Worker(new URL('./semantic-worker.mjs', import.meta.url))
  )
  try {
    await Promise.all(
      workers.map(async (worker) => {
        for (let start = batches.shift(); start !== undefined;) {
          const texts_ = texts.slice(start, start + BATCH_SIZE)
          const vectors = await new Promise<Float32Array>((resolve, reject) => {
            worker.once('message', ({ out }) => resolve(out))
            worker.once('error', reject)
            worker.postMessage({ id: start, texts: texts_ })
          })
          worker.removeAllListeners('error')
          out.set(vectors, start * SEMANTIC_DIMS)
          start = batches.shift()
        }
      })
    )
  } finally {
    await Promise.all(workers.map((w) => w.terminate()))
  }
  return out
}`,
    `async function embedAll(texts: string[]): Promise<Float32Array> {
  const out = new Float32Array(texts.length * SEMANTIC_DIMS)
  const batches: number[] = []
  for (let i = 0; i < texts.length; i += BATCH_SIZE) batches.push(i)
  const threads = Math.max(
    1,
    Math.min(os.availableParallelism() - 1, batches.length)
  )
  if (threads === 1) {
    const { embed } = await import('@ternlight/base')
    let done = 0
    for (const start of batches) {
      const slice = texts.slice(start, start + BATCH_SIZE)
      slice.forEach((text, i) => out.set(embed(text), (start + i) * SEMANTIC_DIMS))
      done++
      if (done % 15 === 0 || done === batches.length) {
        consola.info(\`Semantic index progress: \${done}/\${batches.length} batches\`)
        await new Promise((resolve) => setImmediate(resolve))
      }
    }
    return out
  }
  const workers = Array.from(
    { length: threads },
    () => new Worker(new URL('./semantic-worker.mjs', import.meta.url))
  )
  try {
    await Promise.all(
      workers.map(async (worker) => {
        for (let start = batches.shift(); start !== undefined; ) {
          const texts_ = texts.slice(start, start + BATCH_SIZE)
          const vectors = await new Promise<Float32Array>((resolve, reject) => {
            const onMessage = ({ out }: { out: Float32Array }) => {
              cleanup()
              resolve(out)
            }
            const onError = (err: Error) => {
              cleanup()
              reject(err)
            }
            const onExit = (code: number) => {
              cleanup()
              reject(new Error(\`Semantic worker exited unexpectedly (\${code})\`))
            }
            const cleanup = () => {
              worker.off('message', onMessage)
              worker.off('error', onError)
              worker.off('exit', onExit)
            }
            worker.once('message', onMessage)
            worker.once('error', onError)
            worker.once('exit', onExit)
            worker.postMessage({ id: start, texts: texts_ })
          })
          out.set(vectors, start * SEMANTIC_DIMS)
          start = batches.shift()
        }
      })
    )
  } finally {
    await Promise.all(workers.map((w) => w.terminate()))
  }
  return out
}`,
    'docs/.vitepress/hooks/semantic.ts (embedAll)'
  )
})
// 10. Ensure vercel.json exists for zero-config Vercel deployments
const vercelConfigPath = path.resolve('vercel.json')
const vercelConfig =
  JSON.stringify(
    {
      $schema: 'https://openapi.vercel.sh/vercel.json',
      framework: 'vitepress',
      installCommand: 'pnpm install',
      buildCommand: 'pnpm docs:build',
      outputDirectory: 'docs/.vitepress/dist',
      cleanUrls: true
    },
    null,
    2
  ) + '\n'
if (
  !fs.existsSync(vercelConfigPath) ||
  fs.readFileSync(vercelConfigPath, 'utf8').replace(/\r\n/g, '\n') !==
    vercelConfig
) {
  fs.writeFileSync(vercelConfigPath, vercelConfig, 'utf8')
  console.log('Updated vercel.json')
}
