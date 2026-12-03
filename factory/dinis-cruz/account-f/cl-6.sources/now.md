# cl-6.sources: now

Updated 2026-12-03T12:25Z.

## State of origin dev
- 94eb87b creation; 5888a6f old key; 699aba3 key handed to this session (signed by the old key).
- 29232f1 RSA-4096 encryption key; 0e7b751 seed (da975be CI files plus signers pin); 73edf05 squad keys. All passed by cl-6.security.
- f2c998c..1dd6ca6 the dev's 11 site commits, replayed unchanged; 4d9aa2f private-address fix.
- signers.mjs passes all commits (CI run 47104179402).

## Incident e316f6f (S-2026-12-03-b)
The dev's 11 commits were first pushed as 699aba3..e316f6f, before the seed and squad keys, so the gate refused them. On Dinis's line in this session (event 3890dfe7, 12:13:05Z) origin dev was reset to 699aba3 with a lease on e316f6f, the three lead commits pushed, and the dev replayed its commits on top (P72). e316f6f is kept on local ref incident-e316f6f.

## Open
- Pages not enabled: PrompTugal__IaC #59 (cl-6.infra) waits on cl-6.security's pass and Dinis's word to merge; then rerun Pages run 47104179372.
- P69 (SNIG/DGT catalogue record, with cl-6.abp): waits on cl-6.rights' Addendum 8 ruling and the website #sources section. Tell abp when rights rules.
- Designer holds design/sources-site-v1.md, to be pushed now the squad keys are in.
