// Municipality outlines for the coverage map, from Datasphere Locations (PanadvertOfficial/locations), derived from OpenStreetMap, ODbL 1.0.
// Ruled by cl-6.rights d83e3e4 (register/more-data-sources-1.md Addendum 3): the Portugal file only.
// The result is a derivative database under the ODbL and is written to its own file, site/data/boundaries.odbl.json, with the ODbL text
// beside it; it is never merged into model.json.
//
// What we change (stated in the file's notice): projected to a flat map with the Azores and Madeira as insets; the Selvagens Islands
// (south of 31°N) left out of the Madeira inset; simplified with shared borders kept shared (each border between two municipalities is
// simplified once, so neighbours never gap or overlap); islets smaller than about a pixel dropped; coordinates rounded to whole map units.
// Joined to our status rows only by code_dicofre taken from tags in the file; the file carries no such tag, so no outline is joined yet.
import zlib from 'node:zlib'
import { joinCodes } from './wofjoin.mjs'

const Q = 1e6                                  // the file has 7 decimals; 1e-6 degree keeps shared vertices identical
const UNIT = 4                                 // map units per pixel of the drawn map at its full width
const GROUPS = {                               // equirectangular per group, scaled by cos of its middle latitude; px per degree
  mainland: { lon0: -9.6, lat0: 42.2, k: 100, coslat: Math.cos(39.6 * Math.PI / 180), x: 190, y: 8 },
  acores: { lon0: -31.35, lat0: 39.8, k: 70, coslat: Math.cos(38.4 * Math.PI / 180), x: 8, y: 8 },
  madeira: { lon0: -17.35, lat0: 33.2, k: 100, coslat: Math.cos(32.8 * Math.PI / 180), x: 40, y: 150 }
}
const SELVAGENS_LAT = 31
const TOL = 0.55 * UNIT                        // simplification tolerance, map units
const MIN_RING_AREA = (1.2 * UNIT) ** 2        // islets below this area (map units squared) are dropped, except a feature's largest ring

const groupOf = f => { const [x, y] = f.properties.rep_point.coordinates; return x < -20 ? 'acores' : y < 34 ? 'madeira' : 'mainland' }
const proj = (g, lon, lat) => { const G = GROUPS[g]; return [(G.x + (lon - G.lon0) * G.coslat * G.k) * UNIT, (G.y + (G.lat0 - lat) * G.k) * UNIT] }

function dp (pts, tol) {                       // Douglas-Peucker on an open polyline, keeping both ends
  if (pts.length < 3) return pts.slice()
  const keep = new Uint8Array(pts.length); keep[0] = keep[pts.length - 1] = 1
  const stack = [[0, pts.length - 1]]
  while (stack.length) {
    const [a, b] = stack.pop(), [ax, ay] = pts[a], [bx, by] = pts[b], dx = bx - ax, dy = by - ay, L = Math.hypot(dx, dy)
    let m = -1, im = -1
    for (let i = a + 1; i < b; i++) {
      const [px, py] = pts[i], d = L ? Math.abs(dy * (px - ax) - dx * (py - ay)) / L : Math.hypot(px - ax, py - ay)
      if (d > m) { m = d; im = i }
    }
    if (m > tol) { keep[im] = 1; stack.push([a, im], [im, b]) }
  }
  return pts.filter((_, i) => keep[i])
}
const area = r => { let s = 0; for (let i = 0, n = r.length; i < n; i++) { const [x1, y1] = r[i], [x2, y2] = r[(i + 1) % n]; s += x1 * y2 - x2 * y1 } return Math.abs(s) / 2 }

export function boundaries (P, rows, WOF) {
  const all = zlib.gunzipSync(P.bytes(P.pin.file)).toString('utf8').split('\n').filter(Boolean).map(l => JSON.parse(l))
  const munis = all.filter(f => f.properties.admin_level === 7)
  // the designer's build stop: exactly 308 outlines and 308 rows, or no build
  if (munis.length !== 308) throw new Error(`geo: ${munis.length} municipality outlines, not 308`)
  if (rows.length !== 308) throw new Error(`geo: ${rows.length} coverage rows, not 308`)

  // route B: codes by WOF label-point votes into the full source outlines (transient points; see wofjoin.mjs)
  const rowCodes = rows.some(r => r.code_dicofre) ? new Set(rows.map(r => r.code_dicofre).filter(Boolean)) : null
  const J = WOF ? joinCodes(munis, WOF, rowCodes) : null
  if (J && J.failed > Math.floor(0.05 * munis.length)) throw new Error(`geo: ${J.failed} of ${munis.length} outlines failed the code join, over 5%`)
  // rings as quantised point keys, with projected coordinates per key
  const xy = new Map(), rings = []           // rings: {f, pts:[key]}
  let dropped = 0
  munis.forEach((f, fi) => {
    const g = groupOf(f)
    for (const poly of f.geometry.coordinates) {
      if (g === 'madeira' && poly[0].every(([, lat]) => lat < SELVAGENS_LAT)) { dropped++; continue }
      for (const ring of poly) {
        const pts = []
        for (const [lon, lat] of ring) {
          const k = `${Math.round(lon * Q)},${Math.round(lat * Q)}`
          if (!xy.has(k)) xy.set(k, proj(g, lon, lat))
          if (pts[pts.length - 1] !== k) pts.push(k)
        }
        if (pts.length > 1 && pts[0] === pts[pts.length - 1]) pts.pop()
        if (pts.length >= 3) rings.push({ f: fi, pts })
      }
    }
  })
  // who owns each edge, and in how many rings each point sits
  const ekey = (a, b) => a < b ? `${a}|${b}` : `${b}|${a}`
  const owners = new Map(), uses = new Map()
  rings.forEach((r, ri) => {
    const n = r.pts.length
    for (let i = 0; i < n; i++) {
      const e = ekey(r.pts[i], r.pts[(i + 1) % n]); (owners.get(e) || owners.set(e, []).get(e)).push(ri)
      uses.set(r.pts[i], (uses.get(r.pts[i]) || 0) + 1)
    }
  })
  const own = e => owners.get(e).slice().sort((a, b) => a - b).join(',')
  // split each ring at junctions into arcs; simplify each arc once, in one canonical direction, so shared borders match exactly
  const memo = new Map()
  const simplifyArc = keys => {
    let fwd = true, c = keys
    if (keys[0] > keys[keys.length - 1] || (keys[0] === keys[keys.length - 1] && keys[1] > keys[keys.length - 2])) { c = keys.slice().reverse(); fwd = false }
    const id = c.join(';')
    let s = memo.get(id)
    if (!s) { s = dp(c.map(k => xy.get(k)), TOL); memo.set(id, s) }
    return fwd ? s : s.slice().reverse()
  }
  const out = munis.map(() => [])
  rings.forEach((r, ri) => {
    const n = r.pts.length, P_ = r.pts
    const junction = i => uses.get(P_[i]) >= 3 || own(ekey(P_[(i - 1 + n) % n], P_[i])) !== own(ekey(P_[i], P_[(i + 1) % n]))
    let starts = []
    for (let i = 0; i < n; i++) if (junction(i)) starts.push(i)
    let shape = []
    if (!starts.length) {
      // a ring with no junction (an island, or an enclave and its hole): anchor at its smallest key and at the point opposite
      let a = 0; for (let i = 1; i < n; i++) if (P_[i] < P_[a]) a = i
      starts = [a, (a + Math.floor(n / 2)) % n].sort((x, y) => x - y)
    }
    for (let j = 0; j < starts.length; j++) {
      const s = starts[j], e = starts[(j + 1) % starts.length], seg = []
      for (let i = s; ; i = (i + 1) % n) { seg.push(P_[i]); if (i === e && seg.length > 1) break }
      const pts = simplifyArc(seg)
      shape.push(...pts.slice(0, -1))
    }
    const ring = []
    for (const [x, y] of shape) { const p = [Math.round(x), Math.round(y)], q = ring[ring.length - 1]; if (!q || q[0] !== p[0] || q[1] !== p[1]) ring.push(p) }
    if (ring.length >= 3) out[r.f].push(ring)
  })
  const features = munis.map((f, fi) => {
    const rs = out[fi].sort((a, b) => area(b) - area(a)).filter((r, i) => i === 0 || area(r) >= MIN_RING_AREA)
    // compact SVG path: one relative line-to for the whole ring (implicit repeats), and no space before a minus sign
    const pair = (x, y) => `${x}${y < 0 ? '' : ' '}${y}`
    const d = rs.map(r => 'M' + pair(...r[0]) + 'l' + r.slice(1).map(([x, y], i) => pair(x - r[i][0], y - r[i][1])).join(' ').replace(/ -/g, '-') + 'z').join('')
    // the local name as copied from OpenStreetMap (source README section 6: language un, kind common), else its official name
    const nm = f.properties.names, name = (nm.find(n => n.language === 'un' && n.name_kind === 'common') || nm.find(n => n.language === 'un' && n.name_kind === 'official') || {}).name || null
    const rp = proj(groupOf(f), ...f.properties.rep_point.coordinates)
    // code_dicofre only from the route B join (never by name); null when the route is off or this outline failed its checks
    const j = J ? J.result[fi] : null
    return { osm_relation: f.properties.external_id, name, group: groupOf(f), code_dicofre: j ? j.code : null, join: j ? { votes: j.votes, agreed: j.agreed, status: j.status } : null, point: rp.map(Math.round), d }
  })
  if (features.some(f => !f.d)) throw new Error('geo: a municipality lost its outline in simplification')
  let mx = 0, my = 0
  const box = {}
  out.forEach((rs, fi) => { const g = groupOf(munis[fi]), b = box[g] || (box[g] = [Infinity, Infinity, -Infinity, -Infinity])
    for (const r of rs) for (const [x, y] of r) { if (x > mx) mx = x; if (y > my) my = y; b[0] = Math.min(b[0], x); b[1] = Math.min(b[1], y); b[2] = Math.max(b[2], x); b[3] = Math.max(b[3], y) } })
  const pad = 6 * UNIT
  const frames = Object.fromEntries(['mainland', 'acores', 'madeira'].map(g => { const [x0, y0, x1, y1] = box[g]; return [g, [x0 - pad, y0 - pad, x1 - x0 + 2 * pad, y1 - y0 + 2 * pad].map(Math.round)] }))
  const W = Math.ceil(mx / UNIT + 8) * UNIT, H = Math.ceil(my / UNIT + 8) * UNIT
  return {
    join: J ? { joined: J.joined, failed: J.failed, points_outside: J.outside, codes_seen: J.codes_seen, matched_to_rows: !!rowCodes } : null, features, frames, viewBox: `0 0 ${W} ${H}`, width: W / UNIT, height: H / UNIT, unit: UNIT, dropped_selvagens_polygons: dropped,
    insets: Object.fromEntries(['acores', 'madeira'].map(g => { const ps = features.filter(f => f.group === g); return [g, ps.length] }))
  }
}
