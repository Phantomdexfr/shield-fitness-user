# M20 server handoff (for an Admin app session: User Phase 197)

Give the Admin session this file plus `docs/MILESTONE_20_PLAN.md` and the `contract/` folder **after Phase 196**.
`contract/spectate.md` (written in 196) is the wire spec and wins over this summary.

Build in the core project, in the same style as the plan-share relay (`contract/plan-share.md` sections 4 and 5):
- Tables for feeds, invites, spectator tokens and encrypted parts. RLS on, **no policies**: only service-role functions.
- Anonymous functions for: create feed, invite, claim invite, put part, list changes, get part, list spectators, remove,
  leave, delete feed.
- Store only hashes of tokens. Never log tokens, keys or payloads.
- Enforce: 5 spectators per feed, single-use expiring invites, size cap per feed, rate limits per IP.
- No auto-expiry of an active link (owner rule). Purge expired invites and deleted feeds. Confirm the keep-alive runs.
- Add the Admin session's own phase entry, tests and owner deploy steps.
