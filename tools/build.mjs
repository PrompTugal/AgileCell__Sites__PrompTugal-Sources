// The sources site: node tools/build.mjs
// Reads every input by git at the commit named in tools/pins.json (GitHub only, no token), builds site/data/model.json,
// records what was read in site/build/inputs.json, and writes the static pages into site/. No dependencies.
import fs from 'node:fs'
import path from 'node:path'
import { openPin } from './pins.mjs'
import { prep } from './prep.mjs'
import { render } from './render.mjs'
import { validate } from './validate.mjs'

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..')
const SITE = path.join(ROOT, 'site'), CACHE = path.join(ROOT, '.cache')
const PINS = JSON.parse(fs.readFileSync(path.join(ROOT, 'tools/pins.json'), 'utf8')).pins
const REGIONS = JSON.parse(fs.readFileSync(path.join(ROOT, 'tools/regions.json'), 'utf8')).regions
const built = new Date().toISOString().slice(0, 16) + 'Z'

const pins = Object.fromEntries(Object.entries(PINS).map(([k, p]) => [k, openPin(k, p, CACHE)]))
const model = prep(pins, REGIONS, built)
model.inputs = Object.values(pins).map(p => ({ name: p.name, repo: p.repo, commit: p.commit, base: p.base, signed_by: p.signed_by }))
const inputs = { built, inputs: Object.values(pins).map(p => ({ name: p.name, repo: p.repo, commit: p.commit, base: p.base, signed_by: p.signed_by, files: p.seen })) }

// site/ is build output: clear what an earlier build wrote, keep anything else (keys/ belongs to security's process)
for (const d of ['region', 'town', 'source', 'data', 'build']) fs.rmSync(path.join(SITE, d), { recursive: true, force: true })
const write = (rel, body) => { const f = path.join(SITE, rel); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, body) }
for (const [rel, html] of Object.entries(render(model))) write(rel, html)
write('style.css', fs.readFileSync(path.join(ROOT, 'tools/style.css')))
write('data/model.json', JSON.stringify(model, null, 1) + '\n')
write('build/inputs.json', JSON.stringify(inputs, null, 1) + '\n')

const E = model.editor
console.log(`build: ${built} ${model.collection.rows.length} municipalities, ${E.towns.length} towns, ${E.sources.length} sources (${E.sources.filter(s => s.side === 'read').length} read), ` +
  `${E.sources.reduce((a, s) => a + s.requests.length, 0)} requests, ${Object.values(model.reader).filter(Boolean).reduce((a, r) => a + r.candidates.length, 0)} scout candidates, ` +
  `${inputs.inputs.reduce((a, i) => a + Object.keys(i.files).length, 0)} input files`)

const errors = validate(SITE)
if (errors.length) { console.error('validate: FAIL\n  ' + errors.join('\n  ')); process.exit(1) }
console.log('validate: ok')
