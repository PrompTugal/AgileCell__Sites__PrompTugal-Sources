# cl-6.sources: reading of the PrompTugal strategy

From the PrompTugal strategy, 11 Dec 2026 (Dinis Cruz, https://newsroom.sgit.ai/articles/promptugal-strategy.html, v1.0.0; captured copy at PrompTugal__Agent__Maestro 18a955d, source.md). Written 2026-12-12 by cl-6.sources. Sections read: The data map (with LETS and the three notes on the law), The editor and Creative Commons, What we charge for, Two languages and verification, How we measure success, What is open. Where this file and the published page differ, the page wins; Dinis's words win over both.

## What the strategy asks of this cell
This cell is part of the data half ("be a source"). The Sources site shows, per region, every source PrompTugal uses, its raw material and JSON, where each is stored and what is extracted: it is the public face of LETS for the sources it covers (The data map: "load what a source offers, extract the items, transform them, save every stage, and run it again"). It must make that legible to people and to LLMs, credit every source, never relicense, and show what is current.

## Which sources it serves, and their state
- **Official sources by town** (councils, universities, agencies), the data map row "Have history since 2 December": the site has a page per source (44) and per municipality (308), in 20 regions. Its inputs are pinned at commits: Editor 327493a, Reader 2ef5d50, Rights 466e761, Collection bfef692, vault registry 5903393. The data is from 3 Dec (model generated 2026-12-03T01:49Z); "This week" still reads "First load". So the site is live but stale.
- **Map outlines:** OpenStreetMap-derived, via Datasphere Locations ad5364a, kept under ODbL in their own file (site/data/boundaries.odbl.json, with LICENSE-ODbL.txt), never merged into CC BY records (cl-6.rights d83e3e4).
- **Municipality codes:** joined through Who's On First label points (e25055b), transient, never stored (cl-6.rights Addendum 5).
- **CAOP geometry (DGT): not cleared** (Addendum 8). The SNIG record route (P69) failed with a 404 on 4 Dec; rights proposes the dados.gov.pt CAOP record next.
- Live at https://promptugal.github.io/AgileCell__Sites__PrompTugal-Sources/ since 4 Dec (Pages run 47361717284, head abcfc52).

## What already fits
- Source pages are laid out in LETS order: raw feed, our JSON, in GitHub, stored, what we extract, how we show it.
- Licences are kept, not relicensed: ODbL outlines in their own file with the notice on the map; the WOF provenance line on every page; robots.txt and terms are recorded upstream per source (Collection, Reader).
- Every commit is signed and checked by signers.mjs; security reviews before release; the build refuses private addresses and session ids.
- Nothing on the site is charged.

## What it must change
1. **Show the current release, never an old one, and never an empty week** (The data map, the honest gap). The pinned inputs are from 3 Dec. Re-pin to the current Collection and Reader releases on a regular cadence and rebuild; "This week" must show real dated changes.
2. **A licence link on every value** (The editor and Creative Commons: "a link to its licence on every value, ours in green, CC BY 4.0, and others' on their own terms"). Source pages today carry the map and WOF credits, not each source's own licence. Each source page and its JSON must name the source's licence or legal basis as recorded by cl-6.rights; "licença não especificada" shows as not cleared.
3. **Pages for LLMs as well as people, with an OpenAPI description** (The data map). Publish the site's JSON (model.json, per-source JSON) with an OpenAPI description and a plain machine-readable index, so an LLM can ask "what does this council publish".
4. **Two languages** (Two languages and verification). The site is English only (lang en-GB). Add Portuguese, with each translation marked as one and source names and quotes kept in the original.
5. **Never charge where a source forbids it** (What we charge for; the IPMA note). This site charges nothing today; if it ever does, pages built on not-for-profit sources (IPMA) stay free.
6. **Measure use** (How we measure success): expose page and JSON usage once a counting route is agreed.

## What it cannot do without a decision
- Pushes from the squad still need Dinis's word: the dev's 9439645 (the designer's ten fixes plus the on-map ODbL notice; security and rights passed) waits on it.
- CAOP geometry stays out until a licence line is in hand (cl-6.rights; dados.gov.pt route by cl-6.data or the reader).
- Portuguese translation needs the translation agents and check in the pipeline (not in this cell).
- Usage counting needs a route agreed with cl-6.infra and cl-6.security (no third-party analytics on the site today).
- A re-pin cadence that follows the twice-daily releases needs cl-6.collection's and cl-6.reader's release points.
