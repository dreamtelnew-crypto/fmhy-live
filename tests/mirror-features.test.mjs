import assert from 'node:assert/strict'
import { execFile as execFileCallback } from 'node:child_process'
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import process from 'node:process'
import { describe, test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { promisify } from 'node:util'
import {
  extractBulletLinks,
  generateMirrorUpdates
} from '../scripts/generate-mirror-updates.mjs'

const execFile = promisify(execFileCallback)
const ROOT_DIR = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '..'
)

describe('mirror updates digest generator', () => {
  test('extracts named HTTP links from markdown bullets and skips bare URLs', () => {
    const items = extractBulletLinks(
      '* ⭐ **[Example Stream](https://example.com/watch)** - / [GitHub](https://github.com/org/repo) / [https://bare.example](https://bare.example)'
    )
    assert.deepEqual(items, [
      { title: 'Example Stream', url: 'https://example.com/watch' },
      { title: 'GitHub', url: 'https://github.com/org/repo' }
    ])
    assert.deepEqual(
      extractBulletLinks('Plain paragraph [Link](https://a.test)'),
      []
    )
  })

  test('writes valid mirror-updates.json and fallback mirror-health.json in isolated root', () => {
    const tempRoot = mkdtempSync(path.join(tmpdir(), 'fmhy-digest-'))
    try {
      const report = generateMirrorUpdates(tempRoot)
      assert.equal(typeof report.generatedAt, 'string')
      assert.equal(report.commitsAnalyzed, 0)
      assert.equal(
        existsSync(path.join(tempRoot, 'docs/public/mirror-updates.json')),
        true
      )
      assert.equal(
        existsSync(path.join(tempRoot, 'docs/public/mirror-health.json')),
        true
      )
    } finally {
      rmSync(tempRoot, { recursive: true, force: true })
    }
  })
})

describe('mirror custom pages and config invariants', () => {
  test('mirror-updates.md and my-vault.md are excluded from wiki page transforms', () => {
    const shared = readFileSync(
      path.join(ROOT_DIR, 'docs/.vitepress/shared.ts'),
      'utf8'
    )
    const transformerConstants = readFileSync(
      path.join(ROOT_DIR, 'docs/.vitepress/transformer/constants.ts'),
      'utf8'
    )
    const removedGen = readFileSync(
      path.join(ROOT_DIR, 'scripts/generate-removed.js'),
      'utf8'
    )

    for (const page of ['mirror-updates.md', 'my-vault.md']) {
      assert.equal(
        existsSync(path.join(ROOT_DIR, 'docs', page)),
        true,
        `Missing docs/${page}`
      )
      assert.equal(shared.includes(`'${page}'`), true)
      assert.equal(transformerConstants.includes(`'${page}'`), true)
      assert.equal(removedGen.includes(`'docs/${page}'`), true)
    }
  })

  test('manifest.json and vercel.json keep valid subpath-safe settings', () => {
    const manifest = JSON.parse(
      readFileSync(path.join(ROOT_DIR, 'docs/public/manifest.json'), 'utf8')
    )
    const vercel = JSON.parse(
      readFileSync(path.join(ROOT_DIR, 'vercel.json'), 'utf8')
    )
    assert.equal(manifest.scope, './')
    assert.equal(manifest.start_url, './')
    assert.equal(vercel.framework, 'vitepress')
    assert.equal(vercel.outputDirectory, 'docs/.vitepress/dist')
  })

  test('new custom markdown pages pass scripts/lint-markdown.js cleanly', async () => {
    const linter = path.join(ROOT_DIR, 'scripts/lint-markdown.js')
    for (const rel of ['docs/my-vault.md', 'docs/mirror-updates.md']) {
      const { stdout } = await execFile(
        process.execPath,
        [linter, path.join(ROOT_DIR, rel)],
        {
          cwd: ROOT_DIR,
          encoding: 'utf8',
          env: { ...process.env, NO_COLOR: '1' }
        }
      )
      assert.equal(stdout.includes('ERROR'), false, stdout)
    }
  })
})
