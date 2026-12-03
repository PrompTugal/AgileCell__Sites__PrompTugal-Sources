# Building the sources site

    node tools/build.mjs

Node 20 or later, no dependencies. The build reads its inputs by git from GitHub, each at the commit named in `tools/pins.json`, and writes `site/`:

- `site/index.html`, `site/region/<id>.html`, `site/town/<id>.html`, `site/source/<id>.html`, `site/style.css`
- `site/data/model.json`: the one model every page is made from
- `site/build/inputs.json`: every input file read, with its repository, commit and sha256

To move the site forward, change a commit in `tools/pins.json` and build again. A first build fetches what it needs into `.cache/` (ignored by git); later builds are local and take about a second.

Before writing, the build checks each pinned commit carries a good SSH signature by the key pinned for it in `tools/pins.json` and an `Agent:` trailer for that agent. After writing, `tools/validate.mjs` fails the build on any breach of cl-6.security's conditions: no script, no embedded or third-party resource, every absolute link `rel="noopener noreferrer nofollow"`, request-log fields exactly url, final_url, status, at, bytes, sha256, purpose, result, no title, content, header, cookie, IP, token or key fields, no secret-like text, every file under 2 MB, no symlinks, and a map only with a ruled source and its attribution.

The coverage map comes from the cleared OSM-derived outlines (Datasphere Locations, pinned in `tools/pins.json` by commit and sha256). `tools/geo.mjs` simplifies them with shared borders kept shared and writes them to their own ODbL file, `site/data/boundaries.odbl.json`, with our ODbL notice (link, source, changes) in `site/data/LICENSE-ODbL.txt`; they are never merged into `model.json`. Outlines get their `code_dicofre` by route B (`tools/wofjoin.mjs`): Who's On First parish label points, fetched into a temporary directory and deleted within the build, vote into the full outlines; one code per outline and every code once, else that outline stays unjoined (over 5% failing stops the build). The route is one switch, `pins.wof_codes.enabled`. Outlines join status rows by `code_dicofre` only; until collection rows carry codes they are drawn dotted as "status join pending".

Rules the build keeps: no headline, item link or held block from any source; nothing filled in that the inputs do not give; repository files named as text (repository, path, commit); the municipality list and status exactly as cl-6.collection gives them; the build stops unless there are exactly 308 outlines and 308 rows.
