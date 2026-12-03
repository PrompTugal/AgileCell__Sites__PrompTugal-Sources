// Writes the static pages from the model. Every value is escaped; no script on any page; no outbound link to a source
// (a source's addresses are shown as text), so a reader goes to a source only by choice.
const esc = v => v === null || v === undefined ? '' : String(v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]))
const or = (v, none = 'not given') => v === null || v === undefined || v === '' ? `<span class="none">${none}</span>` : esc(v)
const num = v => v === null || v === undefined ? '<span class="none">not given</span>' : esc(Number(v).toLocaleString('en-GB'))
const code = v => v ? `<code>${esc(v)}</code>` : '<span class="none">not given</span>'
const table = (head, rows, cls = '') => `<div class="tw"><table class="${cls}"><thead><tr>${head.map(h => `<th>${h}</th>`).join('')}</tr></thead><tbody>${rows.join('') || `<tr><td colspan="${head.length}" class="none">none</td></tr>`}</tbody></table></div>`
const STATUS = ['no candidates', 'candidates', 'read', 'ruled', 'in use']
const pill = s => `<span class="st st-${s.replace(/\s+/g, '-')}">${esc(s)}</span>`
const SIDE = { read: 'we read', not: 'we do not read' }

const REL = 'rel="noopener noreferrer nofollow"'
export const ATTRIB = 'Contains information from OpenStreetMap, © OpenStreetMap contributors, ODbL'
const CLS = { 'no candidates': 's-N', candidates: 's-C', read: 's-R', ruled: 's-U', 'in use': 's-I' }
const KEYTXT = { 'no candidates': 'No candidates', candidates: 'Candidates', read: 'Read', ruled: 'Ruled', 'in use': 'In use' }

function page (depth, title, body, M) {
  const up = '../'.repeat(depth), B = M.map
  const pins = M.inputs.map(i => `<li><code>${esc(i.repo)}</code> at <code>${esc(i.commit.slice(0, 12))}</code>, ${i.signed_by ? `signed by ${esc(i.signed_by)} (${esc(i.signers_pin)})` : esc(i.trust)}</li>`).join('')
  const geo = B.status === 'drawn' ? `<p>Boundaries: ${esc(B.source.name)} (${esc(B.source.repo)}, commit ${esc(B.source.commit.slice(0, 7))}), derived from OpenStreetMap, read ${esc(B.source.read)} UTC.
The map outlines are available under the ODbL: <a href="${up}data/boundaries.odbl.json">our outline file</a> and <a href="${up}data/LICENSE-ODbL.txt">the ODbL licence text</a> (also at <a href="https://opendatacommons.org/licenses/odbl/1-0/" ${REL}>opendatacommons.org</a>). © OpenStreetMap contributors, <a href="https://www.openstreetmap.org/copyright" ${REL}>openstreetmap.org/copyright</a>.
We changed them: simplified, clipped to the coastline, joined to our status rows.</p>` : ''
  return `<!doctype html>
<html lang="en-GB"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)} · PrompTugal sources</title><link rel="stylesheet" href="${up}style.css"></head>
<body><header class="top"><a class="home" href="${up}index.html">PrompTugal sources</a><nav>${M.regions.map(r => `<a href="${up}region/${r.id}.html">${esc(r.name)}</a>`).join('')}</nav></header>
<main>${body}</main>
<footer>${geo}
${M.collection.verified_against_caop ? '' : '<p><b>Names and districts await the CAOP check.</b> They are as cl-6.collection lists them.</p>'}
<p>Built ${esc(M.built)} from these inputs, each read at the named commit (<a href="${up}build/inputs.json">inputs.json</a>, <a href="${up}data/model.json">model.json</a>):</p><ul>${pins}</ul>
<p>No headline, item link or held material from any source is shown here. Repository files are named as text: repository, path, commit.</p></footer></body></html>
`
}

// the coverage map, to cl-6.sources.designer's spec (design/sources-site-v1.md): one SVG, colours from CSS, joined outlines by code_dicofre only
function mapSvg (M, B, rows, up) {
  const byCode = new Map(rows.filter(r => r.code_dicofre).map(r => [r.code_dicofre, r]))
  const joined = B.features.map(f => f.code_dicofre && byCode.get(f.code_dicofre) || null), n = joined.filter(Boolean).length
  const townOf = r => M.editor.towns.find(t => t.code_dicofre && t.code_dicofre === r.code_dicofre)
  const paths = B.features.map((f, i) => {
    const r = joined[i]
    if (!r) return `<path class="u" d="${f.d}"/>`
    const label = `${r.name}, ${r.district}: ${KEYTXT[r.status]}`, t = townOf(r)
    return `<a href="${t ? `${up}town/${t.id}.html` : `#m-${esc(r.key)}`}" aria-label="${esc(label)}"><path class="${CLS[r.status]}" d="${f.d}"><title>${esc(label)}</title></path></a>`
  }).join('')
  const marks = B.features.map((f, i) => { const r = joined[i]; if (!r || !(r.district_capital || r.regional_seat)) return ''; const [x, y] = f.point
    return `<circle class="${r.district_capital ? 'cap' : 'seat'}" cx="${x}" cy="${y}" r="${2.5 * B.unit}"/>` }).join('')
  const [, , W, H] = B.viewBox.split(' ').map(Number), u = B.unit
  const frames = B.frames.map(([x, y, w, h]) => `<rect class="inset" x="${x}" y="${y}" width="${w}" height="${h}"/>`).join('')
  const svg = `<svg class="cmap" viewBox="${B.viewBox}" role="img" aria-label="Coverage map of the 308 municipalities">
<defs><pattern id="hatch" width="${4 * u}" height="${4 * u}" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect class="hb" width="${4 * u}" height="${4 * u}"/><line class="hl" x1="0" y1="0" x2="0" y2="${4 * u}"/></pattern></defs>
${frames}<g class="mun">${paths}</g><g class="marks">${marks}</g>
<text class="attrib" x="${W - 4 * u}" y="${H - 4 * u}" text-anchor="end">${esc(ATTRIB)}</text></svg>`
  const none = n === 0
  const key = STATUS.map(s => `<li${none ? ' class="off"' : ''}><svg viewBox="0 0 16 12" aria-hidden="true"><rect class="${CLS[s]}" x="0.5" y="0.5" width="15" height="11"/></svg>${KEYTXT[s]}${none ? ' (not on map yet)' : ''}</li>`).join('')
    + (n < B.features.length ? '<li><svg viewBox="0 0 16 12" aria-hidden="true"><rect class="u" x="0.5" y="0.5" width="15" height="11"/></svg>Status join pending</li>' : '')
    + `<li${marks ? '' : ' class="off"'}><svg viewBox="0 0 16 12" aria-hidden="true"><circle class="cap" cx="8" cy="6" r="3"/></svg>District capital${marks ? '' : ' (not on map yet)'}</li>`
    + `<li${marks ? '' : ' class="off"'}><svg viewBox="0 0 16 12" aria-hidden="true"><circle class="seat" cx="8" cy="6" r="3"/></svg>Regional seat${marks ? '' : ' (not on map yet)'}</li>`
  const caption = n < B.features.length ? `<p class="joincap">Status join pending: ${n} of ${B.features.length} municipalities joined. Statuses for all ${rows.length} are in the table below.</p>` : ''
  return `${caption}<figure class="map">${svg}</figure><ul class="key">${key}</ul>`
}

function coverage (M, rows, depth, B) {
  const C = M.collection, counts = Object.fromEntries(STATUS.map(s => [s, rows.filter(r => r.status === s).length]))
  const up = '../'.repeat(depth)
  const bar = STATUS.map(s => `<li>${pill(s)} <b>${counts[s]}</b></li>`).join('')
  const map = B ? mapSvg(M, B, rows, up) : ''
  const trs = rows.map(r => `<tr id="m-${esc(r.key)}"><td><a href="${up}region/${r.region}.html">${esc(M.regions.find(x => x.id === r.region).name)}</a></td><td>${esc(r.district)}</td><td>${esc(r.name)}${r.district_capital ? ' <span class="tag">district capital</span>' : ''}${r.regional_seat ? ' <span class="tag">regional seat</span>' : ''}</td><td>${pill(r.status)}</td><td>${or(r.last_change_utc)}</td><td>${or(r.note, '')}</td></tr>`)
  return `${map}<ul class="counts">${bar}</ul>
<details class="munis"${depth ? ' open' : ''}><summary>${rows.length} municipalities, status as cl-6.collection gives it</summary>
${table(['Region', 'District', 'Municipality', 'Status', 'Last change UTC', 'Note'], trs, 'mt')}</details>
<p class="ref">From ${esc(C.ref)}. Stages are described in ${esc(C.pipeline_ref)}.</p>`
}

const townRow = (t, up) => `<tr><td><a href="${up}town/${t.id}.html">${esc(t.name)}</a></td><td>${num(t.sources_tried)}</td><td>${num(t.usable)}</td><td>${num(t.items)}</td><td>${num(t.weeks_with_items)}</td><td>${or(t.official_pass)}</td></tr>`
const TOWNHEAD = ['Town', 'Official sources tried', 'Usable', 'Items read', 'Weeks with items', 'Official pass']

function index (M, B) {
  const E = M.editor, read = E.sources.filter(s => s.side === 'read').length
  const regs = M.regions.map(r => {
    const rows = M.collection.rows.filter(x => x.region === r.id)
    const c = STATUS.map(s => [s, rows.filter(x => x.status === s).length]).filter(([, n]) => n).map(([s, n]) => `${n} ${s}`).join(', ')
    return `<tr><td><a href="region/${r.id}.html">${esc(r.name)}</a></td><td>${rows.length}</td><td>${esc(c)}</td><td>${E.towns.filter(t => t.region === r.id).length}</td><td>${M.reader[r.id] ? M.reader[r.id].candidates.length : '<span class="none">none</span>'}</td></tr>`
  })
  const body = `<h1>Where our news comes from</h1>
<p class="lead">Every municipality of Portugal, how far we have got with finding sources for it, and every official source the Editor has tried: what we asked of it, what came back and what we took from it.</p>
<section><h2>Coverage</h2>${coverage(M, M.collection.rows, 0, B)}</section>
<section><h2>Regions</h2>${table(['Region', 'Municipalities', 'Status', 'Editor towns', 'Scout candidates'], regs)}</section>
<section><h2>Towns the Editor reads</h2><p>${E.towns.length} towns, ${E.sources.length} official sources tried: ${read} we read, ${E.sources.length - read} we do not read. Editor data generated ${or(E.generated)}.</p>
${table(TOWNHEAD, E.towns.map(t => townRow(t, '')))}</section>
<section><h2>Open sources</h2><h3>We read</h3>${table(['Source', 'Host', 'Rights', 'What'], E.open_read.map(o => `<tr><td>${esc(o.name)}</td><td><code>${esc(o.host)}</code></td><td>${or(o.rights)}</td><td>${or(o.what)}</td></tr>`))}
<h3>We do not read, or not yet</h3>${table(['Source', 'Host', 'Why'], E.open_not.map(o => `<tr><td>${esc(o.name)}</td><td><code>${esc(o.host)}</code></td><td>${or(o.why)}</td></tr>`))}
<p class="ref">The Editor's split, generated ${or(E.split_generated)}: ${esc(E.ref)}sources-we-read.json</p>${E.rights_check ? `<p class="ref">${esc(E.rights_check)}</p>` : ''}</section>
<section><h2>Rights register</h2><p>${M.rights.hosts_ruled} hosts carry a ruling in the register's table (${esc(M.rights.rulings_ref)}); a source page shows its host's ruling when there is one. Rulings written as prose are listed by path:</p><ul class="ref">${M.rights.prose.map(p => `<li>${esc(p)}</li>`).join('')}</ul></section>`
  return page(0, 'Sources', body, M)
}

function region (M, r) {
  const rows = M.collection.rows.filter(x => x.region === r.id), towns = M.editor.towns.filter(t => t.region === r.id), C = M.reader[r.id]
  const cands = C ? table(['Candidate', 'Kind', 'Town', 'Address as held', 'Reuse', 'Status', 'Why'], C.candidates.map(c => `<tr><td>${esc(c.name)}</td><td>${or(c.kind)}</td><td>${or(c.town)}</td><td>${c.home ? `<code>${esc(c.home)}</code>` : or(c.host ? c.host : null)}</td><td>${or(c.reuse)}</td><td>${or(c.status)}</td><td>${or(c.why)}</td></tr>`))
    + `<p class="ref">Scout ${or(C.scout)}, ${or(C.phase)}, generated ${or(C.generated)}: ${esc(C.ref)}</p>${C.coverage_note ? `<p class="ref">${esc(C.coverage_note)}</p>` : ''}${C.gaps.length ? `<h3>Gaps the scout names</h3><ul>${C.gaps.map(g => `<li>${esc(g.name)}${g.why ? `: ${esc(g.why)}` : ''}</li>`).join('')}</ul>` : ''}` : '<p class="none">No candidates file from this region\'s scout at the pinned commit.</p>'
  const body = `<p class="crumb"><a href="../index.html">All regions</a></p><h1>${esc(r.name)}</h1>
<section><h2>Coverage</h2>${coverage(M, rows, 1)}</section>
<section><h2>Towns the Editor reads</h2>${towns.length ? table(TOWNHEAD, towns.map(t => townRow(t, '../'))) : '<p class="none">None yet in this region.</p>'}</section>
<section><h2>Scout candidates</h2><p>Sources a scout has named for this region. A candidate is not read until its terms allow it and cl-6.rights rules.</p>${cands}</section>`
  return page(1, r.name, body, M)
}

function town (M, t) {
  const S = M.editor.sources.filter(s => s.town === t.id), r = M.regions.find(x => x.id === t.region)
  const list = side => table(['Source', 'Type', 'Host', 'Status', 'Items in 2026', side === 'read' ? 'Route' : 'Why'], S.filter(s => s.side === side).map(s => `<tr><td><a href="../source/${s.id}.html">${esc(s.name)}</a></td><td>${or(s.type)}</td><td><code>${esc(s.host)}</code></td><td>${or(s.status)}</td><td>${num(s.items_2026)}</td><td>${or(side === 'read' ? s.route : s.why)}</td></tr>`))
  const weeks = Object.entries(t.state_by_week).sort(([a], [b]) => a.localeCompare(b))
  const legend = M.editor.state_legend
  const strip = weeks.length ? `<ol class="weeks">${weeks.map(([w, s]) => `<li class="w-${esc(s)}" title="${esc(w)}: ${esc(legend[s] || s)}"><span>${esc(w.slice(-3))}</span></li>`).join('')}</ol><ul class="legend">${Object.entries(legend).map(([k, v]) => `<li class="w-${esc(k)}"><span></span>${esc(v)}</li>`).join('')}</ul>` : '<p class="none">No weeks yet.</p>'
  const body = `<p class="crumb"><a href="../index.html">All regions</a> / ${r ? `<a href="../region/${r.id}.html">${esc(r.name)}</a>` : esc(t.region_as_written)}</p><h1>${esc(t.name)}</h1>
<ul class="facts"><li>Official sources tried <b>${num(t.sources_tried)}</b></li><li>Usable <b>${num(t.usable)}</b></li><li>Items read <b>${num(t.items)}</b></li><li>Weeks with items <b>${num(t.weeks_with_items)}</b></li><li>Coverage from <b>${or(t.coverage_from)}</b></li><li>Official pass <b>${or(t.official_pass)}</b></li></ul>
<section><h2>Weeks</h2>${strip}</section>
<section><h2>Sources we read</h2>${list('read')}</section>
<section><h2>Sources we do not read</h2>${list('not')}</section>
<p class="ref">Files: ${esc(t.files)}</p>`
  return page(1, t.name, body, M)
}

function source (M, s) {
  const t = M.editor.towns.find(x => x.id === s.town)
  const reqs = s.requests.map(q => `<tr><td>${or(q.purpose)}</td><td><code>${esc(q.url)}</code></td><td>${q.final_url && q.final_url !== q.url ? `<code>${esc(q.final_url)}</code>` : ''}</td><td>${or(q.at)}</td><td>${or(q.status)}</td><td>${num(q.bytes)}</td><td>${q.sha256 ? `<code class="sha">${esc(q.sha256)}</code>` : '<span class="none">none</span>'}</td><td>${or(q.result)}</td></tr>`)
  const R = s.ruling, X = s.extracted
  const rob = s.robots.disallows_all ? 'disallows all' : s.robots.disallow_count === null ? null : `${s.robots.disallow_count} disallow lines${s.robots.blocks_all_for.length ? ', blocks all for ' + s.robots.blocks_all_for.join(', ') : ''}`
  const body = `<p class="crumb"><a href="../index.html">All regions</a> / <a href="../town/${s.town}.html">${esc(t.name)}</a></p>
<h1>${esc(s.name)}</h1><p class="sub"><span class="side side-${s.side}">${SIDE[s.side]}</span> ${or(s.type)} · <code>${esc(s.host)}</code> · status ${or(s.status)} · probed ${or(s.probed_at)}</p>
${s.side === 'read' ? `<p>Route: ${or(s.route)}${s.note ? `. ${esc(s.note)}` : ''}</p>` : `<p>Why not: ${or(s.why)}</p>`}${s.reason ? `<p>Reason given: ${esc(s.reason)}</p>` : ''}
<section><h2>Rights</h2><dl><dt>Editor's rights note</dt><dd>${or(s.rights_editor)}</dd><dt>Terms as read</dt><dd>${or(s.terms)}</dd>
<dt>Register ruling</dt><dd>${R ? `<b>${esc(R.ruling)}</b>: ${or(R.reason)}; terms read ${or(R.date_read)} at ${R.terms_url_read ? `<code>${esc(R.terms_url_read)}</code>` : or(null)}` : '<span class="none">no ruling for this host in the register table</span>'}</dd>
${s.robots_register ? `<dt>Register robots check</dt><dd>HTTP ${or(s.robots_register.robots_http)}, ${or(s.robots_register.result)}</dd>` : ''}</dl></section>
<section><h2>Stored copies</h2>${(() => { const V = M.vaults, list = s.vaults.map(id => V.entries.find(v => v.id === id))
  if (!list.length) return `<p class="none">No vault listed${V.status === 'no registry' ? ' (the vault registry is not published yet)' : ''}.</p>`
  return `<ul>${list.map(v => `<li>${esc(v.name)} (<code>${esc(v.id)}</code>), read-only, redistributable${v.vault_read_key ? `; public read key <code>${esc(v.vault_read_key)}</code>` : ''}; health ${or(v.health)}, checked ${or(v.last_checked)}</li>`).join('')}</ul><p class="ref">From ${esc(V.ref)}</p>` })()}</section>
<section><h2>1. What we asked of it</h2><ul class="addr"><li>Home page: ${s.home ? `<code>${esc(s.home)}</code>` : or(null)}</li>${s.feeds.map(f => `<li>Feed: <code>${esc(f)}</code></li>`).join('')}${s.sitemaps.map(f => `<li>Sitemap: <code>${esc(f)}</code></li>`).join('')}<li>robots.txt: ${or(rob)}</li><li>Method: ${or(s.method)}</li></ul>
<details${s.requests.length <= 12 ? ' open' : ''}><summary>${s.requests.length} requests logged</summary>${table(['Purpose', 'URL', 'Final URL', 'When (UTC)', 'HTTP', 'Bytes', 'sha256 of the body', 'Result'], reqs, 'log')}</details>
<p class="ref">The bodies themselves are not public; only their sha256 is. Log: ${esc(s.files.searches)}</p></section>
<section><h2>2. The JSON made from it</h2><p class="ref">${esc(s.files.sources)} (this source's entry) and ${esc(s.files.weeks)} (a folder per ISO week, items.json inside).</p>
${X.samples.length ? `<p>Sample items as the Editor wrote them, without title or link:</p><pre>${esc(JSON.stringify(X.samples, null, 2))}</pre>` : '<p class="none">No items from this source.</p>'}</section>
<section><h2>3. What we extract</h2><ul class="facts"><li>Items <b>${num(X.items)}</b></li><li>Tech <b>${num(X.tech)}</b></li><li>First <b>${or(X.first, 'none')}</b></li><li>Last <b>${or(X.last, 'none')}</b></li></ul>
${Object.keys(X.kinds).length ? `<p>Dates from: ${Object.entries(X.kinds).map(([k, n]) => `${esc(k)} ${n}`).join(', ')}.</p>` : ''}${Object.keys(X.topics).length ? `<p>Topics: ${Object.entries(X.topics).sort((a, b) => b[1] - a[1]).map(([k, n]) => `${esc(k)} ${n}`).join(', ')}.</p>` : ''}</section>`
  return page(1, s.name, body, M)
}

export function render (M, B) {
  const files = { 'index.html': index(M, B) }
  for (const r of M.regions) files[`region/${r.id}.html`] = region(M, r)
  for (const t of M.editor.towns) files[`town/${t.id}.html`] = town(M, t)
  for (const s of M.editor.sources) files[`source/${s.id}.html`] = source(M, s)
  return files
}
