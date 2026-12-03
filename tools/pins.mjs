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
  // condition 5: the pinned commit must carry a good SSH signature by the pinned key, and an Agent trailer naming that agent
  const S = pin.signer || {}
  if (!/^[^\s@]+@[^\s@]+$/.test(S.agent || '') || !/^(ssh-ed25519|ecdsa-sha2-nistp256) [A-Za-z0-9+/=]+$/.test(S.ssh || '')) throw new Error(`pins: ${name} needs signer.agent and signer.ssh`)
  const allowed = path.join(dir, '.allowed_signers')
  fs.writeFileSync(allowed, `${S.agent} ${S.ssh}\n`)
  const signed = git(['-c', 'gpg.ssh.program=ssh-keygen', '-c', `gpg.ssh.allowedSignersFile=${allowed}`, 'log', '-1', '--format=%G?%x00%GS%x00%B', pin.commit], dir).toString('utf8').split('\0')
  if (signed[0] !== 'G' || signed[1] !== S.agent) throw new Error(`pins: ${name} ${pin.commit} is not signed by ${S.agent} with the pinned key (got ${signed[0]} ${signed[1] || ''})`)
  if (!new RegExp(`^Agent: ${S.agent.replace(/[.]/g, '\\.')}$`, 'm').test(signed[2])) throw new Error(`pins: ${name} ${pin.commit} has no Agent trailer for ${S.agent}`)
  const seen = {}
  const full = rel => path.posix.join(pin.base, rel)
  return {
    name, repo: pin.repo, commit: pin.commit, base: pin.base, seen, signed_by: S.agent,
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
