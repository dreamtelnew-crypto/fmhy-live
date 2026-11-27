import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'

const IGNORED_DOCS = new Set([
  'docs/recently-removed.md',
  'docs/public/single-page.md',
  'docs/mirror-updates.md',
  'docs/my-vault.md',
  'docs/studio.md',
  'docs/index.md',
  'docs/posts.md',
  'docs/startpage.md',
  'docs/feedback.md',
  'docs/sandbox.md',
  'docs/single-page.md'
])

const OUTPUT_FILE = 'docs/public/mirror-updates.json'
const MAX_COMMITS = 15

function isTrackedDoc(file) {
  return (
    file.startsWith('docs/') &&
    file.endsWith('.md') &&
    !file.startsWith('docs/posts/') &&
    !file.startsWith('docs/.vitepress/') &&
    !IGNORED_DOCS.has(file)
  )
}

function pageUrlFromDoc(file) {
  return '/' + file.replace(/^docs\//, '').replace(/\.md$/, '')
}

function cleanLabel(raw) {
  return raw
    .replace(/\*+/g, '')
    .replace(/\[([^\]]+)\]/g, '$1')
    .replace(/<[^>]+>/g, '')
    .replace(/\u2060|\u200B/g, '')
    .trim()
}

export function extractBulletLinks(line) {
  if (!/^\s*[*+-]\s+/.test(line)) return []
  const items = []
  for (const match of line.matchAll(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g)) {
    const title = cleanLabel(match[1])
    const url = match[2]
    if (!title || /^https?:\/\//i.test(title)) continue
    items.push({ title, url })
  }
  return items
}

export function generateMirrorUpdates(repoRoot = process.cwd()) {
  let commits = []
  try {
    const rawLog = execFileSync(
      'git',
      [
        'log',
        `--max-count=${MAX_COMMITS}`,
        '--date=short',
        '--pretty=format:%H%x1f%ad%x1f%s',
        '--',
        'docs'
      ],
      {
        cwd: repoRoot,
        encoding: 'utf8',
        maxBuffer: 8 * 1024 * 1024,
        stdio: ['ignore', 'pipe', 'ignore']
      }
    ).trim()

    if (rawLog) {
      commits = rawLog
        .split('\n')
        .filter(Boolean)
        .map((line) => {
          const [hash, date, ...subjectParts] = line.split('\x1f')
          return {
            hash: hash || '',
            shortHash: (hash || '').slice(0, 8),
            date: date || '',
            subject: subjectParts.join('\x1f') || ''
          }
        })
    }
  } catch {
    // Shallow clone or no git history
  }

  const addedByKey = new Map()
  const removedByKey = new Map()
  const changedPages = new Set()
  const recentCommits = []

  for (const commit of commits) {
    let diffText = ''
    try {
      diffText = execFileSync(
        'git',
        [
          'show',
          '--unified=0',
          '--no-color',
          '--format=',
          commit.hash,
          '--',
          'docs'
        ],
        {
          cwd: repoRoot,
          encoding: 'utf8',
          maxBuffer: 16 * 1024 * 1024,
          stdio: ['ignore', 'pipe', 'ignore']
        }
      )
    } catch {
      continue
    }

    let currentFile = ''
    let addedCount = 0
    let removedCount = 0
    const commitPages = new Set()

    for (const line of diffText.split('\n')) {
      if (line.startsWith('+++ b/')) {
        currentFile = line.slice(6).trim()
        continue
      }
      if (!currentFile || !isTrackedDoc(currentFile)) continue
      if (line.startsWith('+++') || line.startsWith('---')) continue

      const page = pageUrlFromDoc(currentFile)
      if (line.startsWith('+')) {
        const links = extractBulletLinks(line.slice(1))
        for (const item of links) {
          commitPages.add(page)
          changedPages.add(page)
          addedCount++
          const key = `${page}|${item.url}`
          if (!addedByKey.has(key)) {
            addedByKey.set(key, {
              ...item,
              page,
              date: commit.date,
              commit: commit.shortHash
            })
          }
        }
      } else if (line.startsWith('-')) {
        const links = extractBulletLinks(line.slice(1))
        for (const item of links) {
          commitPages.add(page)
          changedPages.add(page)
          removedCount++
          const key = `${page}|${item.url}`
          if (!removedByKey.has(key)) {
            removedByKey.set(key, {
              ...item,
              page,
              date: commit.date,
              commit: commit.shortHash
            })
          }
        }
      }
    }

    if (addedCount > 0 || removedCount > 0 || recentCommits.length < 10) {
      recentCommits.push({
        ...commit,
        pages: [...commitPages].slice(0, 8),
        addedCount,
        removedCount
      })
    }
  }

  // Entries both added and removed within the window stay in their first-seen
  // state, filtering out line edits where an entry moved slightly.
  const added = []
  const removed = []
  for (const [key, item] of addedByKey.entries()) {
    if (!removedByKey.has(key)) added.push(item)
  }
  for (const [key, item] of removedByKey.entries()) {
    if (!addedByKey.has(key)) removed.push(item)
  }

  const report = {
    generatedAt: new Date().toISOString(),
    commitsAnalyzed: commits.length,
    summary: {
      addedCount: added.length,
      removedCount: removed.length,
      pagesTouched: changedPages.size
    },
    recentCommits: recentCommits.slice(0, 12),
    added: added.slice(0, 150),
    removed: removed.slice(0, 150)
  }

  const outPath = path.join(repoRoot, OUTPUT_FILE)
  fs.mkdirSync(path.dirname(outPath), { recursive: true })
  fs.writeFileSync(outPath, `${JSON.stringify(report, null, 2)}\n`, 'utf8')

  // Ensure optional link health placeholder exists so clients never 404.
  const healthPath = path.join(repoRoot, 'docs/public/mirror-health.json')
  if (!fs.existsSync(healthPath)) {
    fs.writeFileSync(
      healthPath,
      `${JSON.stringify({ checkedAt: null, checkedCount: 0, flagged: {} }, null, 2)}\n`,
      'utf8'
    )
  }

  console.log(
    `Generated ${OUTPUT_FILE}: +${added.length} / -${removed.length} across ${commits.length} commits.`
  )
  return report
}

if (
  import.meta.url === `file://${process.argv[1]}` ||
  path.resolve(process.argv[1] || '') ===
    path.resolve(
      new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')
    )
) {
  generateMirrorUpdates()
}
