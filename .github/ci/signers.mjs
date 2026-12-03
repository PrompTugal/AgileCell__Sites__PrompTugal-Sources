// Who signed every commit of this cell. PrompTugal cell seed, by cl-6.infra@PrompTugal.dinis (1 Dec 2026), replacing
// SovereignWebsite__IaC seed/cell-template aae2660's signers.mjs after cl-6.security's findings (Agent__Security 624a308):
// no keys from outside this repository, no "Owner override:", no person's-commit path, every commit checked.
//
// Usage: node .github/ci/signers.mjs <head>        (checks every commit reachable from <head>, merges included)
// Rules, each read from the commit's FIRST PARENT, so a commit can never vouch for itself:
//   - keys: site/keys/<name>.json, {"agent": "<name>@PrompTugal.dinis", "session": "<url>", "ssh": "<OpenSSH public key>"},
//     the file name being the agent id before the @;
//   - pin: .github/ci/signers-pin.json, {"agents": ["<agent>", ...], "taggers": [...], "areas": {"<agent>": ["<dir>/"]}}.
//     Once present, only those agents' keys count; an agent named in "areas" may change only paths under its dirs
//     (so its key file is added by a pinned agent with no area, such as the lead); "taggers" is read by release.yml.
// A commit passes when it has exactly one Agent: trailer and one Claude-Session: trailer, is signed by that agent's key,
// and the session is the one published with that key. Two bootstrap cases only:
//   - the root commit, when it is the repository's creation commit (one parent-less commit changing README.md alone);
//   - before any pin exists, a commit that adds exactly one file, site/keys/<name>.json, for the agent in its own Agent:
//     trailer, signed by that key (an agent publishing its own key). cl-6.security checks these first commits by hand.
// Also refused: a file over 2 MB anywhere in the head's tree. Exit 1 on any refusal. Needs git and ssh-keygen.
import { execFileSync, spawnSync } from 'node:child_process';
import { writeFileSync, appendFileSync, mkdtempSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';

export const KEYS = 'site/keys', PIN = '.github/ci/signers-pin.json', MAX_BYTES = 2 * 1024 * 1024;
const AGENT = /^[a-z0-9]+(?:[.-][a-z0-9]+)*@PrompTugal\.dinis$/;
const SSH = /^(ssh-ed25519|ecdsa-sha2-nistp256) [A-Za-z0-9+/=]+$/;

export function check(cwd, head) {
  const git = (...a) => execFileSync('git', a, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
  const tryGit = (...a) => { try { return git(...a); } catch { return null; } };
  const lines = (s) => (s ? s.split('\n').map((x) => x.trim()).filter(Boolean) : []);
  const dir = mkdtempSync(join(tmpdir(), 'signers-'));
  const keysAt = (rev) => lines(tryGit('ls-tree', '--name-only', `${rev}:${KEYS}`) || '').filter((f) => /^[a-z0-9.-]+\.json$/.test(f)).flatMap((f) => {
    try { const k = JSON.parse(git('show', `${rev}:${KEYS}/${f}`)); return k && AGENT.test(k.agent) && `${k.agent.split('@')[0]}.json` === f && SSH.test(k.ssh || '') && typeof k.session === 'string' ? [k] : []; } catch { return []; }
  });
  const pinAt = (rev) => { const t = tryGit('show', `${rev}:${PIN}`); if (t === null) return null; try { const d = JSON.parse(t); return new Set((d.agents || []).filter((a) => AGENT.test(a))); } catch { return new Set(); } };
  // Optional areas: {"areas": {"<agent>": ["<dir>/", ...]}}: an agent listed there may change only paths under its own dirs.
  const areasAt = (rev) => { try { const a = JSON.parse(tryGit('show', `${rev}:${PIN}`) || '{}').areas; return a && typeof a === 'object' ? a : {}; } catch { return {}; } };
  let n = 0;
  const verify = (c, keys) => {
    const f = join(dir, `a${n++}`); writeFileSync(f, keys.map((k) => `${k.agent} namespaces="git" ${k.ssh}`).join('\n') + '\n');
    const v = spawnSync('git', ['-c', 'gpg.format=ssh', '-c', 'gpg.ssh.program=ssh-keygen', '-c', `gpg.ssh.allowedSignersFile=${f}`, 'verify-commit', c], { cwd, encoding: 'utf8' });
    return v.status === 0 ? ((`${v.stdout}\n${v.stderr}`.match(/Good "git" signature for (\S+)/) || [])[1] || null) : null;
  };
  const ok = [], refused = [];
  try {
    for (const c of lines(git('rev-list', head))) {
      const short = c.slice(0, 7), parents = git('log', '-1', '--format=%P', c).split(' ').filter(Boolean);
      const changed = lines(git('diff-tree', '--no-commit-id', '--name-status', '-r', '--root', ...(parents.length > 1 ? ['-m', '--first-parent'] : []), c));
      if (!parents.length) { if (changed.length === 1 && changed[0] === 'A\tREADME.md') { ok.push(`${short} the repository's creation commit`); continue; } refused.push(`${short}: a root commit that is not the repository's creation commit`); continue; }
      const agents = lines(git('log', '-1', '--format=%(trailers:key=Agent,valueonly)', c));
      const sessions = lines(git('log', '-1', '--format=%(trailers:key=Claude-Session,valueonly)', c));
      if (agents.length !== 1 || sessions.length !== 1) { refused.push(`${short}: needs exactly one Agent: and one Claude-Session: trailer`); continue; }
      const agent = agents[0], parent = parents[0], pin = pinAt(parent);
      let keys = keysAt(parent).filter((k) => !pin || pin.has(k.agent)), boot = false;
      if (!pin && changed.length === 1 && changed[0] === `A\t${KEYS}/${agent.split('@')[0]}.json`) {
        const own = keysAt(c).filter((k) => k.agent === agent); if (own.length) { keys = own; boot = true; }
      }
      const signer = verify(c, keys), key = keys.find((k) => k.agent === signer);
      if (!signer) { refused.push(`${short}: not signed by a key in ${KEYS}/ at its parent${pin ? ` of an agent in ${PIN}` : ''}`); continue; }
      if (signer !== agent) { refused.push(`${short}: signed by ${signer}, Agent: ${agent}`); continue; }
      if (key.session !== sessions[0]) { refused.push(`${short}: Claude-Session: is not the session published with ${agent}'s key`); continue; }
      const areas = areasAt(parent), area = Object.prototype.hasOwnProperty.call(areas, agent) ? areas[agent] : undefined;
      if (area !== undefined && !Array.isArray(area)) { refused.push(`${short}: ${agent}'s area in ${PIN} is not a list (refused, never unrestricted)`); continue; }
      if (Array.isArray(area)) {
        const dirs = area.filter((d) => typeof d === 'string' && /^[A-Za-z0-9._-]+(\/[A-Za-z0-9._-]+)*\/$/.test(d));
        const outside = changed.map((l) => l.split('\t').slice(1)).flat().filter((f) => !dirs.some((d) => f.startsWith(d)));
        if (outside.length) { refused.push(`${short}: ${agent} may change only ${dirs.join(', ') || 'nothing'}, but changed ${outside.slice(0, 3).join(', ')}`); continue; }
      }
      ok.push(`${short} ${agent}${boot ? ' (publishing its own key)' : ''}`);
    }
    for (const row of lines(git('ls-tree', '-r', '-l', head))) { const [meta, path] = row.split('\t'); const size = Number(meta.split(/\s+/)[3]); if (size > MAX_BYTES) refused.push(`${path}: ${size} bytes, over 2 MB (big files go in releases)`); }
  } finally { rmSync(dir, { recursive: true, force: true }); }
  return { ok, refused };
}

if (process.argv[1] && import.meta.url === `file://${process.argv[1]}`) {
  const head = process.argv[2] || 'HEAD';
  const r = check(process.cwd(), head);
  const s = [`### Signers: ${r.ok.length + r.refused.length} commit(s) checked to ${head}`, ...r.ok.map((x) => `- ${x}`), ...r.refused.map((x) => `- **refused:** ${x}`)].join('\n');
  console.log(s); if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, s + '\n');
  process.exit(r.refused.length ? 1 : 0);
}
