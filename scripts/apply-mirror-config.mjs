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

  return out
})

// 3. Make seasonal favicons work under repository subpath deployments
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

// 7. Skip upstream Cloudflare Worker deployment in mirror repos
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

// 9. Harden semantic indexing on low-core CI containers (avoid Worker hang, add exit handler + progress)
updateFile('docs/.vitepress/hooks/semantic.ts', (text) => {
  if (text.includes('Semantic worker exited unexpectedly')) return text
  return replaceOnce(
    text,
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
// 8. Ensure vercel.json exists for zero-config Vercel deployments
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
