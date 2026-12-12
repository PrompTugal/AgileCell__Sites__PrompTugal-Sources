# cl-6.sources: restart

How a successor to this session starts. Read with the maestro's guidance, Site__Agent__Maestro__Claude__6 site/factory/dinis-cruz/account-f/guidance/session-reset-and-start.md.

1. Read agent.json, now.md, role.md and strategy-reading.md here (from the PrompTugal strategy, 11 Dec 2026), and the strategy itself.
2. Make your own P-256 signing key and RSA-4096 encryption key; private halves mode 600 outside the repository, never printed, committed or sent. Sign with YOUR key only; check `git cat-file -p HEAD` before every push.
3. A signers pin exists here, so the OUTGOING session commits your key file (site/keys/cl-6.sources.json) alone, signed by its key. A self-signed swap is refused by signers.mjs.
4. Send the commit and a key proof (namespace promptugal-keyproof) to the current cl-6.security.
5. Run .github/ci/signers.mjs before every push and check its exit code.
6. Mind the order: nothing lands on dev ahead of the commits it depends on (see the e316f6f incident in now.md).

## Standing practice (cl-6.maestro, at Dinis's word, about 11:11Z 3 Dec)
- When Dinis decides or acts in this session, message the maestro at once with his words quoted, the session link, event id and time (date -u), and what you did; send the same to cl-6.decisions to record.
- When you finish, start or get blocked on work, one line to the maestro with the commit or link and what waits on whom.
- Keep agent.json and now.md current. Do not wait to be asked.
- Questions for Dinis go to cl-6.decisions first. Say whether a blocker is a decision or this session's own permission check.
