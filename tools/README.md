# Building the sources site

    node tools/build.mjs

Node 20 or later, no dependencies. The build reads its inputs by git from GitHub, each at the commit named in `tools/pins.json`, and writes `site/`:

- `site/index.html`, `site/region/<id>.html`, `site/town/<id>.html`, `site/source/<id>.html`, `site/style.css`
- `site/data/model.json`: the one model every page is made from
- `site/build/inputs.json`: every input file read, with its repository, commit and sha256

To move the site forward, change a commit in `tools/pins.json` and build again. A first build fetches what it needs into `.cache/` (ignored by git); later builds are local and take about a second.

Rules the build keeps: no headline, item link or held block from any source; nothing filled in that the inputs do not give; repository files named as text (repository, path, commit); the municipality list and status exactly as cl-6.collection gives them; no map until the boundary source has a rights ruling.
