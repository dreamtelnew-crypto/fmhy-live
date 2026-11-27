import fs from 'node:fs'
import path from 'node:path'

const DOC_FILES = [
  'docs/video.md',
  'docs/audio.md',
  'docs/gaming.md',
  'docs/reading.md',
  'docs/ai.md',
  'docs/privacy.md',
  'docs/mobile.md'
]
const OUTPUT_FILE = 'docs/public/mirror-health.json'
const CONCURRENCY = 12
const TIMEOUT_MS = 6000
const MAX_URLS = Number(process.env.FMHY_LINK_CHECK_LIMIT || 120)

function collectUrls(files) {
  const seen = new Set()
  for (const rel of files) {
    if (!fs.existsSync(rel)) continue
    const text = fs.readFileSync(rel, 'utf8')
    for (const match of text.matchAll(/\[[^\]]+\]\((https?:\/\/[^\s)]+)\)/g)) {
      const url = match[1]
      if (url.includes('.onion')) continue
      try {
        const parsed = new URL(url)
        if (parsed.hostname) seen.add(parsed.toString())
      } catch {
        // Skip invalid URLs
      }
    }
  }
  return [...seen].slice(0, MAX_URLS)
}

async function probeUrl(url) {
  try {
    let res = await fetch(url, {
      method: 'HEAD',
      redirect: 'follow',
      signal: AbortSignal.timeout(TIMEOUT_MS),
      headers: { 'User-Agent': 'FMHY-Mirror-HealthCheck/1.0' }
    })
    if (res.status === 405 || res.status === 403 || res.status === 501) {
      res = await fetch(url, {
        method: 'GET',
        redirect: 'follow',
        signal: AbortSignal.timeout(TIMEOUT_MS),
        headers: { 'User-Agent': 'FMHY-Mirror-HealthCheck/1.0' }
      })
    }
    if (res.status === 404 || res.status === 410 || res.status >= 500) {
      return { status: 'down', code: res.status, reason: `HTTP ${res.status}` }
    }
    if (res.status === 403 || res.status === 429) {
      return {
        status: 'warn',
        code: res.status,
        reason: `HTTP ${res.status} (Cloudflare/rate-limit possible)`
      }
    }
    return null
  } catch (err) {
    return {
      status: 'down',
      reason: err instanceof Error ? err.message : 'Network error'
    }
  }
}

async function main() {
  const urls = collectUrls(DOC_FILES)
  const flagged = {}
  let cursor = 0

  const workers = Array.from({ length: CONCURRENCY }, async () => {
    while (cursor < urls.length) {
      const url = urls[cursor++]
      const result = await probeUrl(url)
      if (result) {
        flagged[url] = result
      }
    }
  })

  await Promise.all(workers)
  const report = {
    checkedAt: new Date().toISOString(),
    checkedCount: urls.length,
    flagged
  }

  fs.mkdirSync(path.dirname(OUTPUT_FILE), { recursive: true })
  fs.writeFileSync(OUTPUT_FILE, `${JSON.stringify(report, null, 2)}\n`, 'utf8')
  console.log(
    `Checked ${urls.length} links; flagged ${Object.keys(flagged).length} into ${OUTPUT_FILE}.`
  )
}

main().catch((err) => {
  console.error('Link check failed:', err)
  process.exit(1)
})
