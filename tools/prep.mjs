// Builds the site's one model (site/data/model.json) from the pinned inputs.
// Rules, carried from cl-6.dev's first sources page (PrompTugal__Agent__Dev, review/2026-12-03-sources-page.patch) and from cl-6.sources's plan:
//  - never invent a field: a value missing upstream stays null and the page says "not given";
//  - no headline and no item URL from any source (the Editor's title_held and url are never read into the model);
//  - an open source the Editor marks CLOSED or PENDING sits on the do-not-read side; no HELD block is copied; no open-data counts;
//  - Editor, Rights and Reader files are named as plain text: repository, path, commit;
//  - towns with no weeks are allowed;
//  - the municipality list and its status come from cl-6.collection as given; the key is code_dicofre, else the row index.

const need = (ok, what) => { if (!ok) throw new Error('prep: ' + what) }
const HOST = /^[a-z0-9.-]+\.[a-z]{2,}$/, SHA = /^[0-9a-f]{64}$/, ISOT = /^\d{4}-\d\d-\d\dT[\d:.]+Z$/, DAY = /^\d{4}-\d\d-\d\d$/, ITEM = /^[0-9a-f]{16}$/
const STATUS = ['no candidates', 'candidates', 'read', 'ruled', 'in use']
const TOPICS = ['tech', 'innovation', 'health', 'education', 'environment', 'culture', 'mobility', 'economy', 'governance']

export const text = (s, max = 600) => {
  if (s === null || s === undefined) return null
  s = String(s).replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim()
  return s.length > max ? s.slice(0, max - 1) + '…' : s
}
// cl-6.security (3 Dec 12:14Z): a URL whose host is a private, loopback, link-local or unspecified address is never published or
// treated as a source; it is shown as PRIVATE, with no link, whichever input it comes from
export const PRIVATE = 'private address, not read'
export function privateHost (host) {
  const h = String(host).toLowerCase().replace(/^\[|\]$/g, '')
  if (h === 'localhost' || h.endsWith('.localhost')) return true
  const v4 = h.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/)
  if (v4) { const [a, b] = [Number(v4[1]), Number(v4[2])]
    return a === 10 || a === 127 || a === 0 || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || (a === 169 && b === 254) || (a === 100 && b >= 64 && b <= 127) }
  if (h.includes(':')) {
    if (h === '::' || h === '::1') return true
    // IPv4-mapped (::ffff:a.b.c.d, or as the URL parser writes it, ::ffff:hhhh:hhhh): private unless it decodes to a public IPv4
    if (h.startsWith('::ffff:')) {
      const t = h.slice(7), d = t.match(/^(\d+\.\d+\.\d+\.\d+)$/), x = t.match(/^([0-9a-f]{1,4}):([0-9a-f]{1,4})$/)
      if (d) return privateHost(d[1])
      if (x) { const hi = parseInt(x[1], 16), lo = parseInt(x[2], 16); return privateHost(`${hi >> 8}.${hi & 255}.${lo >> 8}.${lo & 255}`) }
      return true
    }
    const first = parseInt(h.split(':')[0] || '0', 16)
    return (first & 0xfe00) === 0xfc00 || (first & 0xffc0) === 0xfe80
  }
  return false
}
const url = u => {
  if (!u) return null
  let x; try { x = new URL(String(u)) } catch { throw new Error('prep: bad url ' + u) }
  need(['https:', 'http:'].includes(x.protocol) && !x.username && !x.password, 'url ' + u)
  if (privateHost(x.hostname)) return PRIVATE
  x.hash = ''; return x.toString().slice(0, 300)
}
const int = v => Number.isInteger(v) && v >= 0 ? v : null
export const slug = s => String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')

// RFC 4180 enough for the register's csv files: quoted fields, doubled quotes, commas and newlines inside quotes
export function csv (src) {
  const rows = []; let row = [], f = '', q = false
  for (let i = 0; i < src.length; i++) {
    const c = src[i]
    if (q) { if (c === '"') { if (src[i + 1] === '"') { f += '"'; i++ } else q = false } else f += c; continue }
    if (c === '"') q = true
    else if (c === ',') { row.push(f); f = '' } else if (c === '\n' || c === '\r') { if (c === '\r' && src[i + 1] === '\n') i++; row.push(f); rows.push(row); row = []; f = '' } else f += c
  }
  if (f !== '' || row.length) { row.push(f); rows.push(row) }
  const [head, ...body] = rows.filter(r => r.some(v => v !== ''))
  return body.map(r => Object.fromEntries(head.map((h, i) => [h.trim(), r[i] ?? ''])))
}

function collection (P, regions) {
  const M = P.json('municipalities.json')
  need(Array.isArray(M.municipalities), 'collection municipalities')
  const known = new Set(regions.map(r => r.id))
  need(M.municipalities.length === 308, `collection has ${M.municipalities.length} rows, not 308`)   // the designer's build stop
  const rows = M.municipalities.map((r, i) => {
    need(STATUS.includes(r.status), `collection row ${i} status ${r.status}`)
    need(known.has(r.region), `collection row ${i} region ${r.region}`)
    const code = r.code_dicofre ? text(r.code_dicofre, 8) : null
    return {
      key: code || `row-${i}`, row: i, code_dicofre: code, osm_relation: Number.isInteger(r.osm_relation) ? r.osm_relation : null, name: text(r.municipality, 80), district: text(r.district, 80), region: r.region,
      scout: text(r.scout, 80), status: r.status, district_capital: r.is_district_capital === true, regional_seat: r.is_regional_seat === true,
      note: text(r.note, 400) || null, last_change_utc: text(r.last_change_utc, 30)
    }
  })
  // this site's own page per municipality: name slug, with the district added only if two names share a slug (a URL, never a join)
  const n = {}; for (const r of rows) n[slug(r.name)] = (n[slug(r.name)] || 0) + 1
  for (const r of rows) r.page = n[slug(r.name)] > 1 ? slug(`${r.name}-${r.district}`) : slug(r.name)
  // the site's 20 groups (design 02:22Z): the 18 districts, plus the Azores and Madeira, which collection lists as autonomous regions
  for (const r of rows) r.group = r.region === 'acores' ? 'acores' : r.region === 'madeira' ? 'madeira' : slug(r.district)
  need(new Set(rows.map(r => r.page)).size === rows.length, 'municipality page names are not unique')
  const counts = Object.fromEntries(STATUS.map(s => [s, rows.filter(r => r.status === s).length]))
  return { ref: P.ref('municipalities.json'), pipeline_ref: `${P.repo} plan/pipeline.md @ ${P.commit.slice(0, 7)}`, fields: M.fields || null, counts, rows,
    // no row has yet been checked against DGT's CAOP (codes came by route B, not from CAOP itself), so the footer keeps saying so
    verified_against_caop: false }
}

function reader (P, regions) {
  const out = {}
  for (const r of regions) {
    const rel = `${r.id}/candidates.json`
    if (!P.has(rel)) { out[r.id] = null; continue }
    const C = P.json(rel)
    const str = v => typeof v === 'string' && v.trim() ? v : null
    const all = (C.candidates || []).filter(c => !/person|individual|people/i.test(String(c.kind || '')))   // organisations only; never a private person
    const gaps = all.filter(c => c.kind === 'gap').map(c => ({ name: text(c.name, 160), why: text(str(c.why) ?? str(c.why_it_matters), 300) }))
    const list = all.filter(c => c.kind !== 'gap')
      .map(c => ({
        name: text(c.name, 160), kind: text(c.kind, 60), town: text(c.town, 80),
        home: text(str(c.home_url) ?? str(c.home_url_as_held), 300), host: text(str(c.host), 120),
        reuse: text(str(c.reuse), 60), status: text(str(c.status) ?? str(c.reader_status) ?? str(c.already_read), 200),
        why: text(str(c.why) ?? str(c.why_it_matters), 300)
      }))
    out[r.id] = { ref: P.ref(rel), scout: text(C.scout, 80), generated: text(C.generated, 40), phase: text(C.phase, 60), coverage_note: text(C.coverage_note, 600), candidates: list, gaps }
  }
  return out
}

function rights (P) {
  const rulings = {}, robots = {}
  for (const r of csv(P.text('p18-stage3-rulings.csv'))) if (r.host) rulings[r.host.trim()] = { ruling: text(r.ruling, 60), reason: text(r.reason, 400), terms_url_read: text(r.terms_url_read, 300), date_read: text(r.date_read, 20) }
  for (const r of csv(P.text('p18-batch1-robots.csv'))) if (r.host) robots[r.host.trim()] = { robots_http: text(r.robots_http, 10), result: text(r.stage_1_result, 120), terms: text(r.startups_record_of_terms, 300) }
  const prose = P.list('').filter(p => p.endsWith('.md')).map(p => P.ref(p))
  // cl-6.rights d77e0f4 (sources-that-stay-1.md and its addenda) governs use; it is prose, so it is named, never parsed
  return { rulings_ref: P.ref('p18-stage3-rulings.csv'), robots_ref: P.ref('p18-batch1-robots.csv'), governing_ref: P.ref('sources-that-stay-1.md'), rulings, robots, prose }
}

function editor (P, regions, R) {
  const idx = P.json('index.json'), swr = P.json('sources-we-read.json'), names = P.json('towns.json').towns || {}
  const regionOf = name => (regions.find(r => r.aliases.includes(name)) || {}).id || null
  const readKey = new Map((swr.sources_we_read.official_class_B || []).map(s => [`${s.town}|${s.host}`, s]))
  const notKey = new Map((swr.sources_we_do_not_read.official || []).map(s => [`${s.town}|${s.host}`, s]))
  const towns = [], sources = []
  for (const id of Object.keys(idx.towns)) {
    const T = idx.towns[id], name = text(names[id]?.name, 80)
    need(name, 'town label ' + id)
    const has = P.has(`${id}/sources.json`)
    const S = has ? P.json(`${id}/sources.json`).sources : []
    const Q = has && P.has(`${id}/searches.json`) ? P.json(`${id}/searches.json`).searches : []
    const items = []
    if (has) for (const f of P.list(`${id}/weeks`)) if (f.endsWith('/items.json')) for (const x of P.json(f).items || []) items.push(x)
    const ids = []
    for (const s of S) {
      need(HOST.test(s.host), 'host ' + s.host)
      const k = `${id}|${s.host}`, r = readKey.get(k), n = notKey.get(k)
      need(!!r !== !!n, `source ${k} is on neither or both sides of the Editor's split`)
      const mine = items.filter(x => x.source === s.host).sort((a, b) => String(b.date).localeCompare(String(a.date)))
      const kinds = {}, topics = {}
      for (const x of mine) { kinds[x.date_kind] = (kinds[x.date_kind] || 0) + 1; for (const t of x.topics || []) if (TOPICS.includes(t)) topics[t] = (topics[t] || 0) + 1 }
      // our source id is the Editor's own stable id (sources-we-read.json, from Editor 209aa2f)
      const sid = (r || n).id
      need(/^[a-z0-9][a-z0-9-]{0,100}$/.test(sid || ''), `source ${k} has no usable Editor id`)
      ids.push(sid)
      sources.push({
        id: sid, town: id, region: regionOf(T.region), name: text(s.name, 120), type: text(s.type, 40), host: s.host, home: url(s.home),
        editor_id: sid, side: r ? 'read' : 'not', route: r ? text(r.route, 80) : null, note: r ? text(r.note, 300) : null, why: n ? text(n.why, 400) : null,
        rights_editor: text((r || n).rights, 300), status: text(s.status, 40), reason: text(s.reason, 300), method: text(s.method, 60),
        feeds: (s.feeds || []).map(url), sitemaps: (s.sitemaps || []).map(url),
        robots: { disallow_count: int(s.robots?.disallow_count), disallows_all: s.robots ? !!s.robots.disallows_all : null, blocks_all_for: (s.robots?.blocks_all_for || []).map(x => text(x, 40)) },
        terms: text(s.terms, 600), items_2026: int(s.items_2026), probed_at: ISOT.test(s.probed_at || '') ? s.probed_at : null, counted_as: text(s.counted_as, 30),
        ruling: R.rulings[s.host] || null, robots_register: R.robots[s.host] || null,
        requests: Q.filter(q => q.source === s.host).map(q => ({
          purpose: text(q.purpose, 40), at: ISOT.test(q.at || '') ? q.at : null, status: int(q.status), bytes: int(q.bytes),
          sha256: SHA.test(q.sha256 || '') ? q.sha256 : null, result: text(q.result, 60), url: url(q.url), final_url: url(q.final_url)
        })),
        extracted: {
          items: mine.length, tech: mine.filter(x => x.tech).length, kinds, topics,
          first: mine.length ? String(mine[mine.length - 1].date).slice(0, 10) : null, last: mine.length ? String(mine[0].date).slice(0, 10) : null,
          // three samples, as the Editor wrote them, without title or URL
          samples: mine.slice(0, 3).filter(x => ITEM.test(x.id || '') && DAY.test(String(x.date).slice(0, 10)))
            .map(x => ({ id: x.id, date: String(x.date).slice(0, 10), date_kind: text(x.date_kind, 30), source_type: text(x.source_type, 40), topics: (x.topics || []).filter(t => TOPICS.includes(t)), tech: !!x.tech }))
        },
        files: { sources: P.ref(`${id}/sources.json`), searches: P.ref(`${id}/searches.json`), weeks: P.ref(`${id}/weeks/`) }
      })
    }
    towns.push({
      id, name, region: regionOf(T.region), region_as_written: text(T.region, 60),
      code_dicofre: /^\d{4}$/.test(String(names[id]?.code_dicofre || '')) ? String(names[id].code_dicofre) : null, osm_relation: Number.isInteger(names[id]?.osm_relation) ? names[id].osm_relation : null, has_files: has, has_weeks: items.length > 0,
      official_pass: text(T.official_pass ?? (has ? 'tried (batch 1)' : 'not tried'), 120),
      sources_tried: int(T.sources), usable: int(T.usable), items: int(T.items), tech: int(T.tech), weeks_with_items: int(T.weeks_with_items),
      coverage_from: text(T.coverage_from, 20), state_by_week: T.state_by_week || {}, sources: ids, files: P.ref(has ? `${id}/` : 'index.json')
    })
  }
  const A = swr.sources_we_read.open_class_A || [], closed = o => /^(CLOSED|PENDING)/.test(o.status || '')
  return {
    ref: P.ref(''), generated: text(idx.generated, 40), current_week: text(idx.current_week, 12), state_legend: idx.state_legend || {},
    split_generated: text(swr.generated, 40), rights_check: text(swr.rights_check, 600),
    open_read: A.filter(o => !closed(o)).map(o => ({ name: text(o.name, 80), host: text(o.host, 120), rights: text(o.rights, 160), what: text(o.what, 160) })),
    open_not: [...A.filter(closed).map(o => ({ name: text(o.name, 80), host: text(o.host, 120), why: text(o.status, 500) })),
      ...(swr.sources_we_do_not_read.open || []).map(o => ({ name: text(o.name, 80), host: text(o.host, 120), why: text(o.why, 300) }))],
    towns, sources
  }
}

// cl-6.vault's public registry (optional, absent today). Only entries marked read_only and redistributable are shown; a public read key
// only when read_only_confirmed is also set. Joined to sources by source_ids, the Editor's read-side ids at our pinned Editor commit.
function vaults (P) {
  if (!P) return { status: 'no registry', ref: null, entries: [] }
  const V = P.json(P.pin.file)
  need(Array.isArray(V.vaults), 'vault registry needs an array "vaults"')
  const entries = V.vaults.filter(v => v.read_only === true && v.redistributable === true).map(v => {
    const conf = v.read_only_confirmed && typeof v.read_only_confirmed === 'object' && v.read_only_confirmed.at && v.read_only_confirmed.ref
      ? { at: text(v.read_only_confirmed.at, 30), ref: text(v.read_only_confirmed.ref, 200) } : null
    return {
      id: text(v.id, 80), name: text(v.name, 120), purpose: text(v.purpose, 300), owner_agent: text(v.owner_agent, 80),
      source_ids: (v.source_ids || []).map(x => text(x, 120)), source_count: int(v.source_count), size_bytes: int(v.size_bytes),
      last_checked: text(v.last_checked, 30), health: text(v.health, 40), read_only: true, redistributable: true, read_only_confirmed: conf,
      vault_read_key: conf && typeof v.public_read_key === 'string' && v.public_read_key ? text(v.public_read_key, 200) : null
    }
  })
  return { status: 'pinned', ref: P.ref(P.pin.file), entries }
}

export function prep (pins, regions, built) {
  const R = rights(pins.rights), V = vaults(pins.vaults)
  const model = {
    built,
    regions: regions.map(r => ({ id: r.id, name: r.name })),
    collection: collection(pins.collection, regions),
    reader: reader(pins.reader, regions),
    rights: { rulings_ref: R.rulings_ref, robots_ref: R.robots_ref, governing_ref: R.governing_ref, prose: R.prose, hosts_ruled: Object.keys(R.rulings).length },
    editor: editor(pins.editor, regions, R),
    vaults: V,
    map: { status: 'pending' }
  }
  // per-source join by the Editor's own read-side id only; an id not on the read side at our pinned Editor commit is dropped
  // groups in DICOFRE order where codes exist, else in row order; each with its scout (provenance) and capital
  const gs = []
  for (const r of model.collection.rows) {
    let g = gs.find(x => x.id === r.group)
    if (!g) gs.push(g = { id: r.group, name: r.group === 'acores' ? 'Açores' : r.group === 'madeira' ? 'Madeira' : r.district, kind: ['acores', 'madeira'].includes(r.group) ? 'autonomous region' : 'district', scouts: [], area: r.region, first: r.code_dicofre || `zz${r.row}`, capital: null, count: 0 })
    g.count++; if (r.scout && !g.scouts.includes(r.scout)) g.scouts.push(r.scout)
    if (r.district_capital) g.capital = r.name
    if ((r.code_dicofre || 'zz') < g.first) g.first = r.code_dicofre
  }
  model.groups = gs.sort((a, b) => a.first.localeCompare(b.first)).map(({ first, ...g }) => g)
  need(model.groups.length === 20, `${model.groups.length} groups, not 20`)
  for (const t of model.editor.towns) { const r = t.code_dicofre && model.collection.rows.find(x => x.code_dicofre === t.code_dicofre && x.osm_relation === t.osm_relation); t.group = r ? r.group : null; t.municipality = r ? r.page : null }
  need(new Set(model.editor.sources.map(s => s.id)).size === model.editor.sources.length, 'Editor ids are not unique')
  for (const s of model.editor.sources) s.vaults = s.side === 'read' && s.editor_id ? V.entries.filter(v => v.source_ids.includes(s.editor_id)).map(v => v.id) : []
  return model
}
