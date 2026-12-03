// Reads files from a GitHub repository at one named commit, by git only (no other host, no API, no token).
// A blobless shallow fetch of that one commit goes into .cache/; files are read with git show, so only what we read is downloaded.
// Every file read is recorded with its sha256, so site/build/inputs.json says exactly what the build saw.
//
// Trust (cl-6.security condition 5, cl-6.sources 3 Dec 02:33Z):
//  - a PrompTugal input must carry a good SSH signature by the key pinned in signer.ssh, one Agent: trailer naming signer.agent,
//    and, where its repository has .github/ci/signers-pin.json at that commit, signer.agent must be in its "agents";
//  - a third_party input (kind "third_party") is trusted by its commit id and the pinned sha256 of its one file.
import { execFileSync } from 'node:child_process'
import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'

const REPO = /^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/, COMMIT = /^[0-9a-f]{40}$/, SHA = /^[0-9a-f]{64}$/
const SIGNERS_PIN = '.github/ci/signers-pin.json'

const git = (args, cwd) => execFileSync('git', args, { cwd, maxBuffer: 512 << 20, stdio: ['ignore', 'pipe', 'pipe'] })
const sha256 = buf => crypto.createHash('sha256').update(buf).digest('hex')

// fingerprint as the cells write it: first 16 hex of sha256 of the public key's DER (SubjectPublicKeyInfo)
export function keyFingerprint (ssh) {
  const blob = Buffer.from(ssh.split(' ')[1], 'base64'), parts = []
  for (let i = 0; i < blob.length;) { const n = blob.readUInt32BE(i); parts.push(blob.subarray(i + 4, i + 4 + n)); i += 4 + n }
  const type = parts[0].toString()
  const der = type === 'ecdsa-sha2-nistp256' ? Buffer.concat([Buffer.from('3059301306072a8648ce3d020106082a8648ce3d030107034200', 'hex'), parts[2]])
    : type === 'ssh-ed25519' ? Buffer.concat([Buffer.from('302a300506032b6570032100', 'hex'), parts[1]]) : null
  if (!der) throw new Error('pins: unsupported key type ' + type)
  return sha256(der).slice(0, 16)
}

function checkSigned (name, pin, dir) {
  const S = { ...(pin.signer || {}) }
  if (!S.ssh && S.fingerprint) {   // key taken from the signer's own key file at the pinned commit, accepted only if it has the pinned fingerprint
    const k = JSON.parse(git(['show', `${pin.commit}:site/keys/${String(S.agent).split('@')[0]}.json`], dir).toString('utf8'))
    S.ssh = String(k.ssh || k.ssh_public_key || '').split(' ').slice(0, 2).join(' ')
    if (keyFingerprint(S.ssh) !== S.fingerprint) throw new Error(`pins: ${name} key for ${S.agent} has fingerprint ${keyFingerprint(S.ssh)}, pinned ${S.fingerprint}`)
  }
  if (!/^[^\s@]+@[^\s@]+$/.test(S.agent || '') || !/^(ssh-ed25519|ecdsa-sha2-nistp256) [A-Za-z0-9+/=]+$/.test(S.ssh || '')) throw new Error(`pins: ${name} needs signer.agent and signer.ssh`)
  const allowed = path.join(dir, '.allowed_signers')
  fs.writeFileSync(allowed, `${S.agent} namespaces="git" ${S.ssh}\n`)
  const [status, signer, body] = git(['-c', 'gpg.format=ssh', '-c', 'gpg.ssh.program=ssh-keygen', '-c', `gpg.ssh.allowedSignersFile=${allowed}`, 'log', '-1', '--format=%G?%x00%GS%x00%B', pin.commit], dir).toString('utf8').split('\0')
  if (status !== 'G' || signer !== S.agent) throw new Error(`pins: ${name} ${pin.commit} is not signed by ${S.agent} with the pinned key (got ${status} ${signer || ''})`)
  const agents = [...body.matchAll(/^Agent: (.+)$/gm)].map(m => m[1].trim())
  if (agents.length !== 1 || agents[0] !== S.agent) throw new Error(`pins: ${name} ${pin.commit} needs exactly one Agent: trailer, ${S.agent}`)
  let signersPin = 'no pin'
  try {
    const P = JSON.parse(git(['show', `${pin.commit}:${SIGNERS_PIN}`], dir).toString('utf8'))
    if (!(P.agents || []).includes(S.agent)) throw new Error(`pins: ${name} ${pin.commit}: ${S.agent} is not in ${SIGNERS_PIN}`)
    signersPin = `${SIGNERS_PIN} lists ${S.agent}`
  } catch (e) { if (String(e.message).startsWith('pins:')) throw e }
  return { signed_by: S.agent, signers_pin: signersPin }
}

export function openPin (name, pin, cacheDir) {
  if (pin.optional && !pin.commit) return null
  if (pin.kind === 'transient') return null       // read only by wofjoin.mjs, into a temporary directory, never through .cache   // an optional input not yet pinned: the site says so, never guesses
  if (!REPO.test(pin.repo) || !COMMIT.test(pin.commit)) throw new Error(`pins: ${name} needs owner/repo and a 40-hex commit`)
  const third = pin.kind === 'third_party'
  if (third && (!pin.file || !SHA.test(pin.sha256 || ''))) throw new Error(`pins: ${name} is third_party and needs file and sha256`)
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
  const trust = third ? { signed_by: null, signers_pin: null, trust: `third_party: commit id and sha256 of ${pin.file}` } : { ...checkSigned(name, pin, dir), trust: 'signed commit' }
  const seen = {}
  const full = rel => path.posix.join(pin.base, rel)
  const read = rel => {
    if (third && rel !== pin.file) throw new Error(`pins: ${name} is third_party; only ${pin.file} may be read`)
    const buf = git(['show', `${pin.commit}:${full(rel)}`], dir), h = sha256(buf)
    if (third && h !== pin.sha256) throw new Error(`pins: ${name} ${pin.file} has sha256 ${h}, pinned ${pin.sha256}`)
    seen[full(rel)] = h
    return buf
  }
  return {
    name, repo: pin.repo, commit: pin.commit, base: pin.base, kind: third ? 'third_party' : 'promptugal', seen, ...trust, pin,
    // paths under base (relative to base) of every file below prefix
    list (prefix = '') {
      const out = git(['ls-tree', '-r', '--name-only', pin.commit, '--', full(prefix)], dir).toString('utf8')
      return out.split('\n').filter(Boolean).map(p => path.posix.relative(pin.base, p))
    },
    has (rel) { return this.list(rel).includes(rel) },
    bytes: read,
    text (rel) { return read(rel).toString('utf8') },
    json (rel) { return JSON.parse(this.text(rel)) },
    // how the site names a file it does not link to: repository path at commit, as plain text
    ref (rel = '') { return `${pin.repo} ${full(rel)} @ ${pin.commit.slice(0, 7)}` }
  }
}
