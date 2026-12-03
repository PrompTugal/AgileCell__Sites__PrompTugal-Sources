// Download the files a release manifest names, checking each one's size and SHA-256 before anything is published.
// node .github/ci/release-fetch.mjs <manifest> <out-dir>. PrompTugal cell seed (cl-6.infra, 1 Dec 2026): https URLs only,
// no vault read keys (this repository is public; cl-6.security, Agent__Security 624a308).
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { basename, join } from 'node:path';
const [manifestPath, out] = process.argv.slice(2);
const fail = (msg) => { console.error(`FAILED: ${msg}`); process.exit(1); };
const m = JSON.parse(readFileSync(manifestPath, 'utf8'));
if (typeof m.title !== 'string' || !m.title || !Array.isArray(m.files) || !m.files.length) fail(`${manifestPath} needs a title and at least one file`);
mkdirSync(out, { recursive: true });
for (const f of m.files) {
  const name = basename(f.name || '');
  if (!/^[A-Za-z0-9._-]+$/.test(name) || name !== f.name) fail(`file name "${f.name}" must be a plain file name`);
  if ('vault' in f) fail(`${name}: vault sources are not allowed here; give an https url`);
  if (!/^https:\/\/[^\s]+$/.test(f.url || '')) fail(`${name}: needs an https url`);
  if (!/^[0-9a-f]{64}$/.test(f.sha256 || '')) fail(`${name}: sha256 must be 64 hex characters`);
  if (!Number.isInteger(f.size) || f.size <= 0) fail(`${name}: size must be the file's size in bytes`);
  const r = await fetch(f.url, { redirect: 'follow' });
  if (!r.ok) fail(`${name}: ${f.url} answered ${r.status}`);
  if (!r.url.startsWith('https://')) fail(`${name}: redirected away from https`);
  const buf = Buffer.from(await r.arrayBuffer());
  if (buf.length !== f.size) fail(`${name}: size ${buf.length}, manifest says ${f.size}`);
  const sha = createHash('sha256').update(buf).digest('hex');
  if (sha !== f.sha256) fail(`${name}: sha256 ${sha}, manifest says ${f.sha256}`);
  writeFileSync(join(out, name), buf);
  console.log(`OK ${name} (${buf.length} bytes, sha256 ${sha.slice(0, 12)}...)`);
}
// Title and notes for the release, written to files so no shell or code ever splices them.
writeFileSync(join(out, '..', 'release-title.txt'), m.title);
writeFileSync(join(out, '..', 'release-notes.txt'), typeof m.notes === 'string' ? m.notes : '');
