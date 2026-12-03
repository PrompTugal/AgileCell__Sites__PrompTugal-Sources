// Reads files from a GitHub repository at one named commit, by git only (no other host, no API, no token).
// A blobless shallow fetch of that one commit goes into .cache/; files are read with git show, so only what we read is downloaded.
// Every file read is recorded with its sha256, so site/build/inputs.json says exactly what the build saw.
import { execFileSync } from 'node:child_process'
import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'

const REPO = /^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/, COMMIT = /^[0-9a-f]{40}$/

const git = (args, cwd) => execFileSync('git', args, { cwd, maxBuffer: 512 << 20, stdio: ['ignore', 'pipe', 'pipe'] })

export function openPin (name, pin, cacheDir) {
  if (!REPO.test(pin.repo) || !COMMIT.test(pin.commit)) throw new Error(`pins: ${name} needs owner/repo and a 40-hex commit`)
  const dir = path.join(cacheDir, pin.repo.replace('/', '__'))
  if (!fs.existsSync(path.join(dir, '.git'))) {
    fs.mkdirSync(dir, { recursive: true })
    git(['init', '-q'], dir)
    git(['remote', 'add', 'origin', `https://github.com/${pin.repo}`], dir)
    git(['config', 'remote.origin.promisor', 'true'], dir)
    git(['config', 'remote.origin.partialclonefilter', 'blob:none'], dir)
  }
  try { git(['cat-file', '-e', `${pin.commit}^{commit}`], dir) } catch {
    git(['fetch', '-q', '--depth', '1', '--filter=blob:none', 'origin', pin.commit], dir)
  }
  const seen = {}
  const full = rel => path.posix.join(pin.base, rel)
  return {
    name, repo: pin.repo, commit: pin.commit, base: pin.base, seen,
    // paths under base (relative to base) of every file below prefix
    list (prefix = '') {
      const out = git(['ls-tree', '-r', '--name-only', pin.commit, '--', full(prefix)], dir).toString('utf8')
      return out.split('\n').filter(Boolean).map(p => path.posix.relative(pin.base, p))
    },
    has (rel) { return this.list(rel).includes(rel) },
    text (rel) {
      const buf = git(['show', `${pin.commit}:${full(rel)}`], dir)
      seen[full(rel)] = crypto.createHash('sha256').update(buf).digest('hex')
      return buf.toString('utf8')
    },
    json (rel) { return JSON.parse(this.text(rel)) },
    // how the site names a file it does not link to: repository path at commit, as plain text
    ref (rel = '') { return `${pin.repo} ${full(rel)} @ ${pin.commit.slice(0, 7)}` }
  }
}
