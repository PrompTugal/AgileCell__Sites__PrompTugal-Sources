// Municipality codes for the outlines, by route B (cl-6.rights 1c90c5b Addendum 4 and 466e761 Addendum 5).
// Who's On First parish (localadmin) records give a DICOFRE code (pt-dgt:id) and a label point (lbl:*) that WOF computed from DGT CAOP
// geometry. The points are used transiently: the repository is fetched into a temporary directory outside the repo and outside .cache,
// read into memory, and the directory is deleted before this function returns. Only the 4-digit municipality code and the outline's
// OSM relation id leave the join; no point, parish id or geometry is kept, cached or published.
// The route is one switch: tools/pins.json pins.wof_codes.enabled.
import { spawn, execFileSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

const COMMIT = /^[0-9a-f]{40}$/

async function readAll (dir, commit, onRecord) {
  const names = execFileSync('git', ['ls-tree', '-r', '--name-only', commit, '--', 'data'], { cwd: dir, maxBuffer: 64 << 20 }).toString('utf8')
    .split('\n').filter(f => f.endsWith('.geojson') && !f.includes('-alt'))
  const cat = spawn('git', ['cat-file', '--batch'], { cwd: dir, stdio: ['pipe', 'pipe', 'ignore'] })
  let buf = Buffer.alloc(0), want = null, i = 0
  const done = new Promise((resolve, reject) => {
    cat.stdout.on('data', chunk => {
      buf = Buffer.concat([buf, chunk])
      for (;;) {
        if (want === null) { const nl = buf.indexOf(10); if (nl < 0) break; const h = buf.subarray(0, nl).toString().split(' '); if (h[1] !== 'blob') return reject(new Error('wofjoin: missing ' + h[0])); want = Number(h[2]); buf = buf.subarray(nl + 1) }
        if (buf.length < want + 1) break
        onRecord(JSON.parse(buf.subarray(0, want).toString('utf8')).properties); buf = buf.subarray(want + 1); want = null; i++
      }
    })
    cat.on('close', () => i === names.length ? resolve(i) : reject(new Error(`wofjoin: read ${i} of ${names.length}`)))
  })
  for (const n of names) cat.stdin.write(`${commit}:${n}\n`)
  cat.stdin.end()
  return done
}

// returns null when the switch is off; else the parish points (in memory only) and the set of codes
export async function wofPoints (pin) {
  if (!pin || pin.enabled !== true) return null
  if (!/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(pin.repo) || !COMMIT.test(pin.commit)) throw new Error('wofjoin: pin needs repo and 40-hex commit')
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'wof-'))
  try {
    const git = a => execFileSync('git', a, { cwd: dir, stdio: ['ignore', 'pipe', 'pipe'] })
    git(['init', '-q']); git(['remote', 'add', 'origin', `https://github.com/${pin.repo}`])
    git(['fetch', '-q', '--depth', '1', 'origin', pin.commit])
    const points = [], counts = { records: 0, parishes: 0 }
    await readAll(dir, pin.commit, p => {
      counts.records++
      if (p['wof:placetype'] !== 'localadmin') return
      const dgt = (p['wof:concordances'] || {})['pt-dgt:id']
      if (dgt === undefined || dgt === null || p['edtf:deprecated'] || p['wof:superseded_by']?.length || p['mz:is_current'] === 0) return
      const lon = p['lbl:longitude'], lat = p['lbl:latitude']
      if (typeof lon !== 'number' || typeof lat !== 'number') return
      counts.parishes++
      points.push({ lon, lat, code: String(dgt).padStart(6, '0').slice(0, 4) })
    })
    return { points, counts, codes: new Set(points.map(p => p.code)) }
  } finally {
    fs.rmSync(dir, { recursive: true, force: true })   // Addendum 5 (1): nothing of WOF survives the build
  }
}

const inRing = (x, y, r) => { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const [xi, yi] = r[i], [xj, yj] = r[j]; if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c } return c }
const inPoly = (x, y, poly) => inRing(x, y, poly[0]) && !poly.slice(1).some(h => inRing(x, y, h))

// votes each point into the outline that contains it (full source geometry, not the simplified paths), then applies the strict checks:
// one code per outline, every code used once; a failing outline keeps code null and is drawn as join pending
export function joinCodes (munis, W, rowCodes) {
  const boxes = munis.map(f => { let a = [Infinity, Infinity, -Infinity, -Infinity]; for (const poly of f.geometry.coordinates) for (const [x, y] of poly[0]) a = [Math.min(a[0], x), Math.min(a[1], y), Math.max(a[2], x), Math.max(a[3], y)]; return a })
  const votes = munis.map(() => ({}))
  let outside = 0
  for (const { lon, lat, code } of W.points) {
    let hit = -1
    for (let i = 0; i < munis.length && hit < 0; i++) { const b = boxes[i]; if (lon >= b[0] && lon <= b[2] && lat >= b[1] && lat <= b[3] && munis[i].geometry.coordinates.some(p => inPoly(lon, lat, p))) hit = i }
    if (hit < 0) { outside++; continue }
    votes[hit][code] = (votes[hit][code] || 0) + 1
  }
  const result = votes.map(v => { const codes = Object.keys(v), n = Object.values(v).reduce((a, b) => a + b, 0)
    return { votes: n, agreed: codes.length === 1, code: codes.length === 1 ? codes[0] : null, status: n === 0 ? 'no votes' : codes.length === 1 ? 'ok' : 'disagree' } })
  const used = {}; for (const r of result) if (r.code) used[r.code] = (used[r.code] || 0) + 1
  for (const r of result) if (r.code && used[r.code] > 1) { r.status = 'duplicate code'; r.code = null }
  if (rowCodes) for (const r of result) if (r.code && !rowCodes.has(r.code)) { r.status = 'no matching row'; r.code = null }
  const failed = result.filter(r => r.status !== 'ok').length
  return { result, failed, outside, joined: result.length - failed, codes_seen: W.codes.size }
}
