// The sources site: node tools/build.mjs
// Reads every input by git at the commit named in tools/pins.json (GitHub only, no token), builds site/data/model.json,
// records what was read in site/build/inputs.json, and writes the static pages into site/. No dependencies.
import fs from 'node:fs'
import path from 'node:path'
import { openPin } from './pins.mjs'
import { prep } from './prep.mjs'
import { render, ATTRIB } from './render.mjs'
import { boundaries } from './geo.mjs'
import { wofPoints } from './wofjoin.mjs'
import { validate } from './validate.mjs'

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..')
const SITE = path.join(ROOT, 'site'), CACHE = path.join(ROOT, '.cache')
const PINS = JSON.parse(fs.readFileSync(path.join(ROOT, 'tools/pins.json'), 'utf8')).pins
const REGIONS = JSON.parse(fs.readFileSync(path.join(ROOT, 'tools/regions.json'), 'utf8')).regions
const built = new Date().toISOString().slice(0, 16) + 'Z'

// .cache keeps only the repositories of current non-transient pins (Addendum 5: nothing of WOF is kept)
if (fs.existsSync(CACHE)) { const keep = new Set(Object.values(PINS).filter(p => p.kind !== 'transient' && p.commit).map(p => p.repo.replace('/', '__')))
  for (const d of fs.readdirSync(CACHE)) if (!keep.has(d)) fs.rmSync(path.join(CACHE, d), { recursive: true, force: true }) }
const pins = Object.fromEntries(Object.entries(PINS).map(([k, p]) => [k, openPin(k, p, CACHE)]).filter(([, p]) => p))
const model = prep(pins, REGIONS, built)
// the map: outlines from the ruled OSM-derived file, kept in their own ODbL file beside the ODbL text, never in model.json
const BP = pins.boundaries.pin
const CODES_NOTICE = 'Municipality codes joined using Who\'s On First label points derived from DGT CAOP'
const WP = PINS.wof_codes
let W = await wofPoints(WP)
const B = boundaries(pins.boundaries, model.collection.rows, W)
W = null   // Addendum 5: the points live only for the join
const joined = B.features.filter(f => f.code_dicofre && model.collection.rows.some(r => r.code_dicofre === f.code_dicofre && r.osm_relation === f.osm_relation)).length
const relMismatch = B.features.filter(f => f.code_dicofre && model.collection.rows.some(r => r.code_dicofre === f.code_dicofre && r.osm_relation !== f.osm_relation)).length
model.map = {
  status: 'drawn', joined, relation_mismatch: relMismatch, outlines: B.features.length, file: 'data/boundaries.odbl.json', licence_file: 'data/LICENSE-ODbL.txt', attribution: ATTRIB,
  source: { name: BP.title, repo: BP.repo, commit: BP.commit, file: `${BP.base}/${BP.file}`, sha256: BP.sha256, read: BP.read, derived_from: BP.derived_from, licence: BP.licence },
  licence: BP.licence, ruling: BP.ruling,
  codes: B.join ? { route: 'B', enabled: true, notice: CODES_NOTICE, credit: 'Data from Who\'s On First', repo: WP.repo, commit: WP.commit, read: WP.read, licence_url: WP.licence_url, ruling: WP.ruling,
    outlines_with_code: B.join.joined, failed: B.join.failed, points_outside: B.join.points_outside, codes_seen: B.join.codes_seen, matched_to_rows: B.join.matched_to_rows } : { route: 'B', enabled: false },
  note: joined < B.features.length ? 'No outline carries a DICOFRE code yet, so outlines are not joined to status rows; the table is the source of truth.' : null
}
const outline = {
  notice: (B.join ? `${CODES_NOTICE}: Data from Who's On First (${WP.repo}, commit ${WP.commit}, read ${WP.read}; licence ${WP.licence_url}). ` : '') + `This file is a derivative database of ${BP.title} (${BP.repo}, commit ${BP.commit}, file ${BP.base}/${BP.file}), which is derived from OpenStreetMap. ` +
    '© OpenStreetMap contributors. It is made available under the Open Database License (ODbL) v1.0, https://opendatacommons.org/licenses/odbl/1-0/ (notice: LICENSE-ODbL.txt beside it). Any rights in individual contents are licensed under the Database Contents License (DbCL) 1.0, as in the source.',
  licence: 'ODbL-1.0', licence_url: 'https://opendatacommons.org/licenses/odbl/1-0/', licence_notice: 'LICENSE-ODbL.txt', attribution: '© OpenStreetMap contributors',
  source: model.map.source, ruling: BP.ruling, built,
  changes: [
    'kept only the 308 municipalities (admin_level 7) of the Portugal file',
    'projected to a flat map in map units (equirectangular per area, the Azores and Madeira drawn as insets)',
    `left out ${B.dropped_selvagens_polygons} polygons of the Selvagens Islands (south of 31°N) from the Madeira inset`,
    'simplified (Douglas-Peucker) with every shared border simplified once, so neighbours never gap or overlap; clipped to the coastline as in the source',
    'dropped islets smaller than about one pixel, keeping each municipality\'s largest shape',
    'rounded coordinates to whole map units and wrote them as SVG path data',
    B.join ? `added code_dicofre to ${B.join.joined} outlines by route B: ${CODES_NOTICE} (Data from Who's On First, ${WP.repo}, commit ${WP.commit}, read ${WP.read}, licence ${WP.licence_url}); per outline, join gives how many parish points voted, whether they agreed and the outcome; no point or WOF geometry is kept`
      : 'the source has no DICOFRE tag and the code join (route B) is switched off, so code_dicofre is null',
    'joined to our status rows by code_dicofre only, never by name'
  ],
  fields: { join: 'route B check per outline: votes (parish points inside), agreed (all one code), status', osm_relation: 'OpenStreetMap relation id (source external_id)', name: 'local name from OpenStreetMap as the source gives it (language un, kind common)', group: 'mainland, acores or madeira', code_dicofre: 'DICOFRE code when a tag in the source gives it, else null', point: 'a point inside the outline (source rep_point), map units', d: 'SVG path data, map units' },
  viewBox: B.viewBox, unit: B.unit, frames: B.frames, features: B.features
}
model.inputs = Object.values(pins).map(p => ({ name: p.name, repo: p.repo, commit: p.commit, base: p.base, kind: p.kind, signed_by: p.signed_by, signers_pin: p.signers_pin, trust: p.trust }))
const inputs = { built, inputs: Object.values(pins).map(p => ({ name: p.name, repo: p.repo, commit: p.commit, base: p.base, kind: p.kind, signed_by: p.signed_by, signers_pin: p.signers_pin, trust: p.trust, files: p.seen })) }
if (B.join) {
  const t = { name: 'wof_codes', repo: WP.repo, commit: WP.commit, base: 'data', kind: 'transient', signed_by: null, signers_pin: null, trust: 'transient: read into a temporary directory during the build and deleted; only codes kept', files: {} }
  inputs.inputs.push(t); model.inputs.push({ ...t, files: undefined })
}

// site/ is build output: clear what an earlier build wrote, keep anything else (keys/ belongs to security's process)
for (const d of ['region', 'scout', 'town', 'editor', 'source', 'data', 'build']) fs.rmSync(path.join(SITE, d), { recursive: true, force: true })
const write = (rel, body) => { const f = path.join(SITE, rel); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, body) }
for (const [rel, html] of Object.entries(render(model, B))) write(rel, html)
write('style.css', fs.readFileSync(path.join(ROOT, 'tools/style.css')))
write('data/model.json', JSON.stringify(model, null, 1) + '\n')
write('build/inputs.json', JSON.stringify(inputs, null, 1) + '\n')
write('data/boundaries.odbl.json', JSON.stringify(outline) + '\n')
write('data/LICENSE-ODbL.txt', [
  'Open Database License (ODbL) v1.0: https://opendatacommons.org/licenses/odbl/1-0/',
  '',
  'This notice covers boundaries.odbl.json, beside it. That file is a derivative database of',
  `${BP.title} (${BP.repo}, commit ${BP.commit}, file ${BP.base}/${BP.file}), read ${BP.read} UTC,`,
  'which is derived from OpenStreetMap. © OpenStreetMap contributors: https://www.openstreetmap.org/copyright',
  'Any rights in individual contents are licensed under the Database Contents License (DbCL) v1.0: https://opendatacommons.org/licenses/dbcl/1-0/',
  '',
  'What we changed:',
  ...outline.changes.map(c => `- ${c}`),
  ''
].join('\n'))

const E = model.editor
console.log(`build: ${built} ${model.collection.rows.length} municipalities, ${B.features.length} outlines (${B.join ? `${B.join.joined} with a code, ${B.join.failed} failed, ${B.join.points_outside} points outside, ` : 'code join off, '}${joined} joined to status rows, ${relMismatch} with a relation mismatch), ${E.towns.length} towns, ${E.sources.length} sources (${E.sources.filter(s => s.side === 'read').length} read), ` +
  `${E.sources.reduce((a, s) => a + s.requests.length, 0)} requests, ${Object.values(model.reader).filter(Boolean).reduce((a, r) => a + r.candidates.length, 0)} scout candidates, ` +
  `${inputs.inputs.reduce((a, i) => a + Object.keys(i.files).length, 0)} input files`)

const errors = validate(SITE)
if (errors.length) { console.error('validate: FAIL\n  ' + errors.join('\n  ')); process.exit(1) }
console.log('validate: ok')
