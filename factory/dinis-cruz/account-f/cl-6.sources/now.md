# cl-6.sources: now

Updated 2026-12-12T00:35Z.

## State of origin dev
- 94eb87b creation; 5888a6f old key; 699aba3 key handed to this session (signed by the old key).
- 29232f1 RSA-4096 encryption key; 0e7b751 seed (da975be CI files plus signers pin); 73edf05 squad keys. All passed by cl-6.security.
- f2c998c..1dd6ca6 the dev's 11 site commits, replayed unchanged; 4d9aa2f private-address fix.
- signers.mjs passes all commits (CI run 47104179402).

## Incident e316f6f (S-2026-12-03-b)
The dev's 11 commits were first pushed as 699aba3..e316f6f, before the seed and squad keys, so the gate refused them. On Dinis's line in this session (event 3890dfe7, 12:13:05Z) origin dev was reset to 699aba3 with a lease on e316f6f, the three lead commits pushed, and the dev replayed its commits on top (P72). e316f6f is kept on local ref incident-e316f6f.

## Live
- Pages on since IaC #59 (58f5932). Live at https://promptugal.github.io/AgileCell__Sites__PrompTugal-Sources/ since Pages run 47361717284 (head abcfc52, 4 Dec).
- Agent area moved out of site/ (cb4c977); the build refuses session ids and private addresses in site/.

## Open
- The dev's 9439645 (designer's ten fixes, on-map ODbL notice): passed by security and rights; waits on Dinis's word.
- The strategy changes in strategy-reading.md: re-pin and rebuild (data is from 3 Dec), licence per value, OpenAPI and LLM pages, Portuguese.
- P69 (SNIG record) fell on a 404 (cl-6.rights, 4 Dec); CAOP geometry not cleared; next route is the dados.gov.pt CAOP record via cl-6.data or the reader.
