# SPECTATE — view-only following of another person's app (contract 1.2.0, `SFSPEC1`)

Owner: backend = **Admin zip** (tables + Edge Functions, User-plan Phase 197). Client = **User zip** (Phases 198-206). Feature key `spectate`.

## 1. Rules (binding)
1. The **sharer** shows a QR; the **spectator** scans it. The spectator only reads. No call lets a spectator write training data.
2. The sharer picks the history per invite (1 day to 6 months). Everything new after the start day follows.
3. **Never sent: progress photos, any note, login or gym details, tokens, keys, device settings.** Everything else in section 5 is visible, body stats included.
4. At most **5** live links per sharer (server enforced). The app follows at most 5 people (client).
5. A link has no end date. The sharer removes it or the spectator leaves.

## 2. Server
The **build-configured core Supabase project** (the one plan sharing and free backup use), never a gym's functions URL, so two phones of the same build always meet. Not configured = the feature is hidden. No accounts, `supabase-js` or Realtime.
Wire: `POST <functions>/<name>`, JSON, headers and error shape `{code,message}` as `plan-share.md` section 4; `verify_jwt = false`; CORS from `ALLOWED_ORIGINS`, preflight cached (`Access-Control-Max-Age: 86400`).

## 3. Links, keys, invite
**One link = one spectator = one encrypted feed** with its own data key and start day. A removed person's key opens nothing that is published later.
| Value | Size | Made by | Server holds |
|---|---|---|---|
| `link_id` | 16 random bytes, 32 lowercase hex | sharer | as is |
| `data_key` | 32 random bytes | sharer | never |
| `invite_secret` | 16 random bytes | sharer | never |
| `invite_id` | `hex(SHA-256("sfspec/invite/v1" ‖ invite_secret))[0..32]` | both | SHA-256 of it |
| owner token | 32 random bytes, one per sharer, never in a QR | sharer | SHA-256 |
| spectator token | 32 random bytes, one per link | server at claim | SHA-256 |

QR text: `<app-base>/spectate/join#SFSPEC1.<base64url, no padding, of link_id(16) ‖ data_key(32) ‖ invite_secret(16)>` (86 characters after the dot). The fragment never reaches a server. Invite: **single use, 10 minutes**. Tokens on the wire are base64url.
Sharer keys, tokens and link list, and the spectator's tokens and keys, live on the device only: not in backups, sync or exports. A new phone means inviting again.

## 4. Functions
| Function | Request | Response | Rules |
|---|---|---|---|
| `spec_invite` | `{owner, link_id, invite_id}` | `{expiresAt}` | `limit_reached` when joined + unexpired invited links = 5 |
| `spec_claim` | `{link_id, invite_id, who}` | `{token}` | atomic, single use; `not_found` if used or expired. `who` = spectator's name, encrypted (section 6, key `who`), <= 512 bytes |
| `spec_publish` | `{owner, links:[{link_id, put:[{key,ct}], drop:[key]}]}` | `{links:[{link_id, state:'ok'\|'ended'\|'too_large'}]}` | joined links only; request <= 1 MB (split if larger) |
| `spec_list` | `{owner}` | `{links:[{link_id, state:'invited'\|'joined'\|'ended', who?, joinedAt?, expiresAt?, seenAt?}]}` | owner only |
| `spec_remove` | `{owner, link_id?}` | `{ok:true}` | no `link_id` = stop all. Deletes parts at once |
| `spec_poll` | `{link_id, token, have:{key:hash}}` | `{state:'active', parts:[{key,hash,ct}], more}` or `{state:'ended'}` | only parts whose hash differs; response <= 1 MB, `more:true` = call again |
| `spec_leave` | `{link_id, token}` | `{ok:true}` | deletes parts and token use at once |

`ct` = standard base64 of the stored bytes; `hash` = hex SHA-256 of the stored bytes (server computes it).
Errors: `bad_request` 400, `unauthorized` 401, `not_found` 404, `limit_reached` 409, `too_large` 413, `rate_limited` 429 + `Retry-After`, `relay_full` 503.
A removed or left link keeps a tombstone (`link_id` + token hash, no data) so that `spec_poll` answers `{state:'ended'}` for good. **The spectator's app deletes its copy only on `state:'ended'`**, never on an error, a 404 or a missing part.

## 5. What is sent
The machine-readable **allow-list is `fixtures/spectate_allowlist.json`**. A collection or field not in it is not sent. Keys named `note` or `notes` are dropped at any depth.
| Part key | Collections |
|---|---|
| `profile` | `profile`, `settings` |
| `plan` | `routines`, `customExercises`, `exerciseChoices`, `marks`, `goals`, `planState`, `dayLinks` |
| `sessions:YYYY-MM` | `sessions` (finished; cardio is inside) |
| `body:YYYY-MM` | `bodyStats`, `intake` |
| `live` | `sessions` (the workout in progress: 0 or 1 rows) |

Month = IST month (as `engines.md` 27.1). **Start day** `since` is fixed at invite time from the IST day: 1 day = that day; 1 week = 6 days before; 1, 3 or 6 months = the same date that many months before, clamped to the month's last day. Sessions (IST day of `startedAt`), body stats and intake before `since` are never sent. Plan and profile are always current. Deleted rows are left out. Badge peaks are not sent (they come from all history); confirmed sets are sent only for shared sessions. A followed gym routine is sent with `source:"gym"`.
The sharer's name is the one typed for sharing (<= 30 characters), not the account name by default.

## 6. Part encoding and encryption
Plaintext: `{"app":"shield-fitness","schema":1,"key":<part key>,"rows":<n>,"t":{<collection>:[objects]}}`, canonical JSON (UTF-8, no whitespace, object keys sorted at every level, rows sorted by their `id`, or by `muscle`, `slug`, `day`, `routineId` where that is the key; undefined fields omitted). `rows` = objects over all collections; a collection with none is omitted.
Compress and mark as `engines.md` 27.4: `0x01` + gzip, or `0x00` + raw. Encrypt: **AES-256-GCM** with `data_key`, 12 random bytes IV, AAD = `SFSPEC1|<link_id>|<part key>`, stored = `iv ‖ ciphertext+tag`. `who` is encrypted the same way with part key `who`, plaintext (with marker byte) `{"name":"..."}`.
Header checks on read: `app`, `key` = the requested key, `rows`; `schema` newer than the app = "update the app", change nothing.
Vectors: `fixtures/spectate_crypto.json`.

## 7. Client behaviour
**Sharer.** No joined link = nothing is published (while an invite is open the app may call `spec_list`). Publish on each saved set and change, debounced 2 s **[A]**, only parts whose canonical content changed for that link; offline = queued, latest content wins. An emptied month is published with `rows:0`, not dropped. When the session ends it moves to its month part and `live` is published empty.
**Spectator.** One local database per followed link, `sf-spec-<link_id>`; the person's own database, backup, sync, exports and numbers never read it. Poll only while that view is open and visible: every **10 s** while `live` has a session, else every **30 s** **[A]**; also on open and on return to foreground; back off on errors. Writes are refused in the data layer.
Numbers (PRs, streaks, totals) are worked out from the shared period only and can differ from the sharer's screen: say so once.

## 8. Limits (server configuration, tunable without a contract bump)
Free plan, checked 2026-12-27 on supabase.com: 500,000 Edge Function calls and 5 GB egress per month, 500 MB database. One hour of watching a live workout is about 360 polls.
Per link: 3 MB stored, 64 parts, 512 KB per part. Above that the sharer's app drops the oldest month parts (`drop`); the spectator keeps what it already has. All spectate data together: 200 MB, then `relay_full`. Per IP per 10 minutes **[A]**: `spec_poll` 900, `spec_publish` 600, others 60.

## 9. Fixtures
`spectate_allowlist.json` (the list), `spectate_filter.json` (input -> expected parts), `spectate_window.json` (start days), `spectate_crypto.json` (vectors). Phase 198 runs them; Phase 197 needs only the wire shapes above.
