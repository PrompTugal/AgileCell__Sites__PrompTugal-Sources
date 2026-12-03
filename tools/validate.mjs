// Fails the build when site/ breaks any of cl-6.security's six conditions for this public site (3 Dec 2026, via cl-6.sources):
//  1 no fetched bodies, raw feed text or page content; 2 no titles; 3 request-log fields only url, final_url, status, at, bytes, sha256, purpose, result;
//  4 storage and GitHub as repository paths and commit ids only, never a token or key; 5 built from pinned signed commits, no script, every
//  absolute link rel="noopener noreferrer nofollow"; map only from rights-cleared geometry with attribution, nothing loaded from a third-party host.
//  Condition 6 (security reviews the patch and the live page) is a human gate, not checked here.
// Also: every file under 2 MB, no symlinks. Run alone with: node tools/validate.mjs
import fs from 'node:fs'
import path from 'node:path'
import { privateHost } from './prep.mjs'

const MAX = 2 * 1024 * 1024
const LOG_FIELDS = ['url', 'final_url', 'status', 'at', 'bytes', 'sha256', 'purpose', 'result']
// keys that would carry content, titles, request metadata beyond the log fields, or secrets
const FORBIDDEN_KEYS = /^(title|title_held|headline|body|raw|content|html|text_raw|summary_raw|headers|request_headers|response_headers|user_agent|useragent|cookie|cookies|ip|ip_address|token|access_token|read_key|public_read_key|vault_key|append_token|sealed|sealed_payload|password|secret|private_key)$/i
const SECRET_TEXT = [
  [/-----BEGIN [A-Z ]*PRIVATE KEY-----/, 'a private key block'],
  [/\b(ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9]{30,}/, 'a GitHub token'], [/\bgithub_pat_[A-Za-z0-9_]{30,}/, 'a GitHub token'],
  [/\bsk-ant-[A-Za-z0-9_-]{20,}/, 'an Anthropic key'], [/\bxox[abprs]-[A-Za-z0-9-]{10,}/, 'a Slack token'], [/\bAKIA[0-9A-Z]{16}\b/, 'an AWS key'],
  [/\b(read[_-]?key|vault[_-]?key|append[_-]?token)\s*[:=]/i, 'a vault key or token']
]

export function validate (siteDir) {
  const errors = [], fail = (f, m) => errors.push(`${f}: ${m}`)
  const walk = d => fs.readdirSync(d, { withFileTypes: true }).flatMap(e => {
    const p = path.join(d, e.name)
    if (e.isSymbolicLink()) { fail(path.relative(siteDir, p), 'symlink'); return [] }
    return e.isDirectory() ? walk(p) : [p]
  })
  const files = walk(siteDir)
  for (const f of files) {
    const rel = path.relative(siteDir, f), size = fs.statSync(f).size, s = fs.readFileSync(f, 'utf8')
    if (size >= MAX) fail(rel, `${size} bytes, over 2 MB`)
    if (!rel.startsWith('keys/')) for (const [re, what] of SECRET_TEXT) if (re.test(s)) fail(rel, `looks like ${what}`)
    // no session or scheduled-task id anywhere we publish, except the key files that must name their session (cl-6.security, 3 Dec)
    if (!rel.startsWith('keys/') && /session_01|trig_/.test(s)) fail(rel, 'a session or scheduled-task id')
    // no private, loopback, link-local or unspecified address anywhere we publish (cl-6.security, 3 Dec 12:14Z)
    for (const m of s.matchAll(/\b(?:https?|ftp):\/\/(\[[0-9a-fA-F:.]+\]|[^\s"'<>\/:?#]+)/g)) if (privateHost(m[1])) { fail(rel, 'private address ' + m[1]); break }
    if (rel.endsWith('.html')) {
      if (/<script\b/i.test(s)) fail(rel, 'script element')
      if (/\son[a-z]+\s*=/i.test(s)) fail(rel, 'inline event handler')
      if (/<(iframe|object|embed|img|video|audio|source)\b/i.test(s)) fail(rel, 'embedded media or frame')
      for (const m of s.matchAll(/<link\b[^>]*>/gi)) if (/href="(https?:)?\/\//i.test(m[0])) fail(rel, 'stylesheet from another host')
      for (const m of s.matchAll(/<a\b[^>]*>/gi)) {
        const href = (m[0].match(/href="([^"]*)"/) || [])[1] || ''
        if (/^(javascript|data|vbscript):/i.test(href)) fail(rel, 'unsafe link ' + href)
        if (/^(https?:)?\/\//i.test(href) && !/rel="noopener noreferrer nofollow"/.test(m[0])) fail(rel, 'absolute link without rel="noopener noreferrer nofollow": ' + href)
      }
    }
    if (rel.endsWith('.css') && /@import|url\(\s*['"]?(https?:)?\/\//i.test(s)) fail(rel, 'loads from another host')
  }
  // the model: no forbidden keys anywhere, log fields exactly, inputs pinned and signed
  const M = JSON.parse(fs.readFileSync(path.join(siteDir, 'data/model.json'), 'utf8'))
  const scan = (v, at) => {
    if (Array.isArray(v)) v.forEach((x, i) => scan(x, `${at}[${i}]`))
    else if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) { if (FORBIDDEN_KEYS.test(k)) fail('data/model.json', `forbidden key ${at}.${k}`); scan(x, `${at}.${k}`) }
  }
  scan(M, '$')
  for (const s of M.editor.sources) for (const q of s.requests) {
    const k = Object.keys(q).sort().join(','), want = [...LOG_FIELDS].sort().join(',')
    if (k !== want) { fail('data/model.json', `request log of ${s.id} has fields ${k}`); break }
  }
  for (const s of M.editor.sources) for (const x of s.extracted.samples) {
    const k = Object.keys(x).sort().join(',')
    if (k !== 'date,date_kind,id,source_type,tech,topics') fail('data/model.json', `sample of ${s.id} has fields ${k}`)
  }
  const I = JSON.parse(fs.readFileSync(path.join(siteDir, 'build/inputs.json'), 'utf8'))
  // a vault read key only from cl-6.vault's pinned, signed registry, for an entry that is both read-only and redistributable
  const vin = I.inputs.find(i => i.name === 'vaults')
  for (const v of M.vaults?.entries || []) if (v.vault_read_key && !(vin && vin.signed_by === 'cl-6.vault@PrompTugal.dinis' && v.read_only === true && v.redistributable === true && v.read_only_confirmed?.at && v.read_only_confirmed?.ref)) fail('data/model.json', `vault ${v.id} shows a read key without a signed registry entry that is read-only, redistributable and confirmed read-only`)
  const keys = new Set((M.vaults?.entries || []).map(v => v.vault_read_key).filter(Boolean))
  for (const f of files.filter(f => f.endsWith('.html'))) for (const m of fs.readFileSync(f, 'utf8').matchAll(/public read key <code>([^<]*)<\/code>/g)) if (!keys.has(m[1])) fail(path.relative(siteDir, f), 'a read key not from the registry')
  for (const i of I.inputs) {
    if (!/^[0-9a-f]{40}$/.test(i.commit)) fail('build/inputs.json', `${i.repo} not pinned to a 40-hex commit`)
    else if (i.kind === 'transient' ? Object.keys(i.files).length !== 0 : i.kind === 'third_party' ? !/^third_party: /.test(i.trust || '') || Object.keys(i.files).length !== 1 : !i.signed_by || !i.signers_pin) fail('build/inputs.json', `${i.repo} is neither a signed input nor a single-file third_party pin`)
  }
  // the map: placeholder, or outlines from a ruled source, in their own ODbL file beside the licence text, attributed on the page
  if (M.map.status !== 'pending') {
    const need = (ok, f, m) => { if (!ok) fail(f, m) }
    need(M.map.source && M.map.licence && M.map.attribution && M.map.ruling, 'data/model.json', 'map without source, licence, attribution and ruling')
    need(!('features' in M.map) && !JSON.stringify(M).includes('"d":'), 'data/model.json', 'outline geometry merged into the model')
    const bf = path.join(siteDir, M.map.file || 'data/boundaries.odbl.json'), lf = path.join(siteDir, M.map.licence_file || 'data/LICENSE-ODbL.txt')
    need(fs.existsSync(lf) && fs.readFileSync(lf, 'utf8').startsWith('Open Database License (ODbL) v1.0: https://opendatacommons.org/licenses/odbl/1-0/'), 'data/LICENSE-ODbL.txt', 'ODbL notice missing')
    if (!fs.existsSync(bf)) fail('data/boundaries.odbl.json', 'missing')
    else {
      const O = JSON.parse(fs.readFileSync(bf, 'utf8'))
      need(O.features?.length === 308, 'data/boundaries.odbl.json', `${O.features?.length} outlines, not 308`)
      need(/OpenStreetMap/.test(O.notice || '') && O.licence === 'ODbL-1.0' && Array.isArray(O.changes) && O.changes.length && O.source?.commit, 'data/boundaries.odbl.json', 'notice, licence, source or changes missing')
    }
    // route B (Addendum 5): only code and OSM id leave the join; no point or parish data; notice everywhere; nothing of WOF left behind
    if (fs.existsSync(bf)) {
      const O = JSON.parse(fs.readFileSync(bf, 'utf8')), allowed = 'code_dicofre,d,group,join,name,osm_relation,point'
      for (const f of O.features || []) { const k = Object.keys(f).sort().join(','); if (k !== allowed) { fail('data/boundaries.odbl.json', `outline fields ${k}`); break } }
      if (M.map.codes?.enabled) need(O.notice.startsWith(M.map.codes.notice), 'data/boundaries.odbl.json', 'route B notice missing')
    }
    for (const f of files) if (/"?lbl:(latitude|longitude)|pt-dgt:id|wof:id/.test(fs.readFileSync(f, 'utf8'))) fail(path.relative(siteDir, f), 'WOF point or record data')
    const cache = path.join(siteDir, '..', '.cache')
    if (fs.existsSync(cache) && fs.readdirSync(cache).some(d => /whosonfirst/i.test(d))) fail('.cache', 'WOF data kept')
    if (M.map.codes?.enabled) for (const f of files.filter(f => f.endsWith('.html'))) need(fs.readFileSync(f, 'utf8').includes(M.map.codes.notice.replace(/'/g, '&#39;')), path.relative(siteDir, f), 'route B notice missing from footer')
    const idx = fs.readFileSync(path.join(siteDir, 'index.html'), 'utf8')
    need(idx.includes(`<figcaption class="attrib">${M.map.attribution}</figcaption>`), 'index.html', 'map attribution missing from under the map')
    for (const f of files.filter(f => f.endsWith('.html'))) {
      const s = fs.readFileSync(f, 'utf8'), rel = path.relative(siteDir, f)
      need(/href="(\.\.\/)*data\/boundaries\.odbl\.json"/.test(s) && /href="(\.\.\/)*data\/LICENSE-ODbL\.txt"/.test(s) && s.includes('© OpenStreetMap contributors'), rel, 'footer lacks the outline file, the ODbL text or the OpenStreetMap credit')
    }
  }
  return errors
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const site = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../site')
  const errors = validate(site)
  if (errors.length) { console.error('validate: FAIL\n  ' + errors.join('\n  ')); process.exit(1) }
  console.log('validate: ok')
}
