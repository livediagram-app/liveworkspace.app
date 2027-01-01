# AI keys: blueprint

Derived from [ai-keys.md](../ai-keys.md). The spec decides; this file adds engineering precision and the threat model.
Paths are relative to the repository root.

Scope, by file:

| File                                                      | Role                                                                                           |
| --------------------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| `liveworkspace/apps/accounts/migrations/0025_ai_keys.sql` | The `ai_key` table                                                                             |
| `liveworkspace/apps/accounts/src/ai-keys/seal.ts`         | `sealAiKey`, `openAiKey`, `aiKeySecrets`, `AiKeySealError`: HKDF per record, AES-GCM, versions |
| `liveworkspace/apps/accounts/src/ai-keys/store.ts`        | The rows: read, save, model, remove, the team and account deletes, the reseal sweep            |
| `liveworkspace/apps/accounts/src/ai-keys/routes.ts`       | The account API's `ai-key` routes on both doors                                                |
| `liveworkspace/apps/accounts/src/ai-keys/internal.ts`     | `POST /internal/ai-key`: the binding-only door                                                 |
| `liveworkspace/apps/accounts/src/ai-keys/notify.ts`       | The audit event, the change email and `aiKeyLeavingStep`                                       |
| `packages/ai`                                             | `@liveworkspace/ai`: providers, models, `callModel`, `checkProviderKey`, `providerFetch`       |
| `packages/auth-client/src/ai-key.ts`                      | `aiKeyFor`: an app's server asking over its binding                                            |
| `packages/settings-ui/src/account-panels/ai/`             | The Settings panel's AI category                                                               |
| `packages/ai/src/own-key.ts`                              | `ownKeyOf`: the accounts answer read into a caller, built-in AI, or a refusal                  |
| `packages/ai/src/keyed-runner.ts`                         | `keyedRunner`: a Workers AI shaped `run` that calls the provider on a key instead              |
| `packages/settings-ui/src/ai-source/`                     | `AiSource`, `useAiSource`, `aiSourceOf` and the `ai-key-changed` event                         |

## Domain and naming

| Term          | Identifier                                      | Meaning                                                                                                                       |
| ------------- | ----------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| Owner         | `account:<user id>`, `team:<team id>`           | Whose key a row is. `team:<space id>` for every space, `team:my_<user id>` for a My Work. `account:` rows are only ever moved |
| Master secret | `AI_KEY_SECRET` = `<version>:<secret>`          | A bare secret is version 1; the secret is any string, `openssl rand -hex 32`                                                  |
| Previous      | `AI_KEY_SECRET_PREVIOUS`                        | The secret before the current one, while a rotation runs                                                                      |
| Envelope      | `<version>.<salt>.<iv>.<ciphertext>`, base64url | What `ai_key.sealed` holds                                                                                                    |
| Hint          | the key's last 4 characters, `''` under 12      | `ai_key.hint`                                                                                                                 |
| Source        | `team`                                          | The one source the internal door answers                                                                                      |

## Data and persistence

```sql
CREATE TABLE ai_key (
  owner_kind  TEXT NOT NULL CHECK (owner_kind IN ('account', 'team')),
  owner_id    TEXT NOT NULL,
  provider    TEXT NOT NULL CHECK (provider IN ('anthropic', 'openai')),
  model       TEXT NOT NULL CHECK (length(model) BETWEEN 1 AND 100),
  sealed      TEXT NOT NULL CHECK (length(sealed) <= 2048),
  key_version INTEGER NOT NULL CHECK (key_version >= 1),
  hint        TEXT NOT NULL CHECK (length(hint) <= 4),
  set_by      TEXT NOT NULL,
  set_at      INTEGER NOT NULL,
  PRIMARY KEY (owner_kind, owner_id)
) WITHOUT ROWID;
CREATE INDEX ai_key_version ON ai_key (key_version);
```

```sql
-- 0033_ai_team_use.sql: a member's choice in a team's work (ai-keys.md "Your choice in a team's work").
CREATE TABLE ai_team_use (
  user_id TEXT    NOT NULL,
  team_id TEXT    NOT NULL,
  source  TEXT    NOT NULL CHECK (source IN ('own', 'built-in')),
  set_at  INTEGER NOT NULL,
  PRIMARY KEY (user_id, team_id)
) WITHOUT ROWID;
CREATE INDEX ai_team_use_team ON ai_team_use (team_id);
```

Nothing reads or writes `ai_team_use` since personal keys went (2026-12-31): the empty table waits for a tidy-up
migration. It was written only by `setAiTeamUseStatement` (an upsert that writes only while the person is a joined
member of the undeleted team); deleted with the member (`removeMember`'s batch, `leaveAllTeams`), the team
(`deleteTeamRows`, `deleteTeamAiUseStatement`) and the account (`deleteAccountAiKey`).

No foreign key: the row of an account's own space is deleted explicitly with its settings (`deleteAccountAiKey`), unless that space goes on
without it, a team's in
`deleteTeamRows`' batch (`deleteTeamAiKeyStatement`). `set_by` is an account id kept as text; the read names it with
`"user".name`, "Deleted account" for none.

## Sealing (`seal.ts`)

- `aiKeySecrets(env)`: `{ current: { version, secret }, previous?: { version, secret } }`, or null without
  `AI_KEY_SECRET`. A value `^(\d{1,4}):(.+)$` is that version; anything else is version 1. A previous of the same
  version as the current is ignored.
- `sealAiKey(secrets, owner, provider, apiKey)`: salt 16 random bytes; HKDF-SHA-256 over the secret's UTF-8 bytes,
  `info` = `liveworkspace ai key|v<version>|<owner>|<provider>`, to an AES-256-GCM key (not extractable); IV 12
  random bytes; additional data = the same string as `info`. Answers `{ sealed, version }`.
- `openAiKey(secrets, owner, provider, sealed)`: the envelope's version picks the secret (current or previous); any
  other version, a wrong secret, another owner or provider, a changed or cut envelope: one `AiKeySealError` ("The
  stored key could not be read."), whatever WebCrypto said. Its message holds no key, secret or envelope.
- `MAX_AI_KEY_CHARS` 512; a key with whitespace or a control character (`/[\s\u0000-\u001f\u007f]/`) is refused
  before sealing (`invalid_key`).

## Behaviour and state

### The routes (`routes.ts`)

`aiKeyRoutes(request, env, actor, parts, waitUntil)` answers `['ai-key']`, `['ai-off']` and `['teams', id, 'ai-key']` on both doors
(`handleSignedIn`, `handleBearer`, after their account checks; the session's writes already passed the same-origin
check). Null for any other path.

- `GET ai-key`: `readSpaceKey` of the person's own space (primary key; its id from `own_space`, else `my_<account id>`), whether it is shared, and `readSpaceKeys` (the
  person's other joined, undeleted spaces left joined to their `ai_key` rows, one query, at most 50).
- `PUT`: secrets (else `503`), the write limiter (`write:<user id>`, else `429`), body checks, the provider check
  (`checkProviderKey`, 8 s, through `providerFetch`), then `saveAiKeyStatement` (an upsert that writes only
  while `mayHoldKey` holds: the person may still manage the undeleted space, or it is their own My Work, not converted yet) and, with a team
  row, the audit event in the same batch, written only if the key was. Unsaved: `404 not_found` or `403 admin_only`, no email.
  Then the email, after the answer (`waitUntil`).
- `PATCH { model }`: `isProviderModel(stored provider, model)` else `400 invalid_model`; no provider call; a team's
  audit event `model`.
- `DELETE`: the row goes (`404 no_key` with none), the audit event and the email.
- `POST teams/:id/ai-key/check`: secrets (else `503`), the space's admins only, the write
  limiter on `check:<user id>` (else `429`), the stored row (else `404 no_key`), `openAiKey` (an `AiKeySealError` is
  `unreadable`), then `checkProviderKey` through `providerFetch`. `{ health: { state, checkedAt } }`; nothing written.
- `GET ai-off`: `readAiOff` (`ai-off.ts`), one read of the `all` settings row by its primary key
  (`json_extract(prefs, '$.noAi')`). `PUT ai-off { off }`: `writeAiOff`, `writeSettings(…, reserved = true)` with
  `{ noAi: true }` or `{ noAi: null }`; no secret and no write limiter (no provider is called); answers the `GET
ai-key` state, which carries `off` (a third read, in the same `Promise.all`). `isAiKeyPath` names it, so the bearer
  door's live-session check covers its write. `[ai-keys] no-ai { off }` is logged.
- No other settings write may name `noAi`: `checkPatch` refuses `RESERVED_ALL_KEYS` with `400 reserved_setting_key`
  unless `writeSettings` is called with `reserved`.

A provider's failure kinds map to: `bad-key` `422 key_rejected`; `no-credit` `422 key_no_credit`;
`model-unavailable` `422 key_model_unavailable`; every other kind (rate-limited, overloaded, other, a timeout)
`502 key_check_failed`.

### The internal door (`internal.ts`)

`index.ts` routes `POST /internal/ai-key` (exactly) to `handleAiKeyInternal` before its 404; any other method there is
the plain 404. In order, each refusal before any database read:

1. `fromBinding(request)`: no `CF-Connecting-IP`, `X-Liveworkspace-Proxy` or `X-Liveworkspace-Client-IP` header,
   else `404` (the same `Not found` as an unknown path, so a probe learns nothing).
2. `aiKeySecrets(env)`, else `503 ai_keys_unavailable`.
3. `verifiedClient` (the internal door's own client check, kept per isolate for five minutes), else `401
invalid_client`.
4. `vouchedPerson(request, auth, clientId, body.token)`: introspection, live, `client_id` this client's; then
   `USER_ID.test(sub)`, else `401 invalid_token`.
5. `AI_KEY_LIMITER` on `use:<user id>`, else `429`.
6. `teamId`, when sent, must be a string of 1 to 100 characters, else `400 invalid_team`; `want` `key` or `which`,
   else `400 invalid_want`.
7. `readAiOff` and `readApplyingKey` together: No AI on answers `403 { error: 'ai_off' }`. Only then
   `aiKeySecrets(env)`, else `503 ai_keys_unavailable`, so No AI holds where no keys are kept.
8. The read (`readApplyingKey`), one query: the space's row, if the person is a joined member of that undeleted team
   (`EXISTS` on `team_member` and `team`), or the space is `my_<their own id>` and not converted yet. With no `teamId` nothing is read and the
   answer is `{ source: null }`. An `account` row is never read. No AI is not looked for in a My Work not converted yet (it has no switch),
   so no request makes more reads than before space keys.
9. `want: 'key'`: open it; `AiKeySealError` answers `409 ai_key_unreadable` `{ source }`, logged as
   `[ai-keys] unreadable { source, version }`.

### No AI for a caller with no access token (`account-api/internal.ts`)

`POST /api/account/internal/ai-off { owner }`, with the app's client credentials like every internal call: `owner` an
account id (`USER_ID`, else `400 invalid_owner`), answered `{ off }` from `readAiOff`. For an API token, a workbench
session or an assistant, whose app has verified the account but holds no access token for the door above.
`@liveworkspace/auth-client`'s `aiOffFor` calls it (5 s, never throws: `off`, `on` or `unavailable`), and
`personAiKey` asks it for such a caller, answering `{ status: 'off' }`, `{ status: 'unavailable' }` (refused in words)
or null (built-in AI, as before).

### The reseal sweep (`store.ts` `resealAiKeys`)

In the 15-minute cron, with `previous` set only: up to 50 rows whose `key_version` is the previous secret's version,
oldest first (a row of any older version opens under neither, and taking it would stall the sweep behind it); each opened and sealed again under the current secret, written back only if its `sealed` is still the
one read (a key replaced meanwhile is left as it is). Logs `{ resealed, unreadable, left }`.

## Security and trust: the threat model

| Threat                                                             | What stops it                                                                                                                                                                                |
| ------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Someone on the internet calls the internal door                    | Not on any zone route; `CF-Connecting-IP` refused; client credentials; the person's own token                                                                                                |
| A router forwards a crafted public request to it                   | Routers forward only `/api/auth` and `/api/account` targets to accounts; a forwarded request carries the visitor's headers and the proxy's, refused                                          |
| An app (or a compromised app's secret) asks for anyone's key       | Needs a live access token minted for that same client, for that person: only a person signed in to that app now, while their token lasts (15 min)                                            |
| An app asks for a space's key for a non-member                     | Membership read in accounts on each call; the token's team claim is never trusted                                                                                                            |
| A stolen access token, used on the account API                     | Reads only the hint and state; a change needs the token's session live (no use after Sign out), emails the owner (or admins), lands in the audit log for a team, and needs a working key     |
| A stolen API token or an agent                                     | Not a bearer: refused on every key route; the internal door takes only an access token minted for the calling client                                                                         |
| The database is read (a backup, a D1 query log, an export)         | Keys are sealed under a secret D1 never holds; the hint is four characters; no route or export reads `sealed` out                                                                            |
| A sealed key is moved to another row                               | Owner, provider and version are AES-GCM additional data and HKDF info: it does not open                                                                                                      |
| The master secret leaks                                            | Rotation (spec "Rotating the master secret") re-seals every row; a leak of D1 and the secret together is a breach of every key, so both stay apart                                           |
| A key ends up in logs, telemetry, errors or emails                 | Bodies with keys are never logged; provider bodies are never passed on (`ModelCallError` kinds); emails name the provider only; tests plant a key                                            |
| Server-side request forgery through the key check                  | The provider's host is fixed in `@liveworkspace/ai`; `providerFetch` refuses any other URL; no caller-supplied URL exists                                                                    |
| A key is used outside its space                                    | The app's server names the stored item's space from the index's grant or the item's own row, never the request's body; accounts answers only a joined member of that space; no space, no key |
| Someone in a space spends on a key its owner didn't expect them to | Said in place before a key is saved, and before the first other person is added                                                                                                              |
| A moved personal key lands in the wrong space                      | `moveAccountKeys` names the space from the row's own owner id, reseals under it, and writes only while the row is unchanged; an `account` row is never answered                              |
| A key outlives its removal                                         | No cache anywhere: every call reads the row; apps hold the plain key in one request's memory only                                                                                            |
| Someone floods the doors                                           | `AI_KEY_LIMITER` 120 a minute per account for `key` and for `which` apart; `AI_KEY_WRITE_LIMITER` 10 a minute per account and per network range; a write body over 4 KB is refused unread    |
| Saving used to test stolen keys                                    | The write limit per network range across accounts, besides the one per account                                                                                                               |
| An app that calls no model reads a key                             | `AI_KEY_READERS`: only liveknowledge is answered `want: 'key'`; every other client `403 not_a_key_reader`                                                                                    |
| Accounts can't answer, and the words go to built-in AI             | The app refuses the call for a signed-in asker (`shared-unavailable`), never guessing built-in AI                                                                                            |
| A former admin's key keeps billing them                            | A key goes with whoever added it, when they leave, are removed or close the account; audited, and the remaining admins emailed once                                                          |
| The browser saves the key as a password                            | No `<form>` and no password field: masked text (`-webkit-text-security`), sent by the button or Enter                                                                                        |
| A weak or misrotated master secret                                 | Under 32 characters refused (fail closed); a previous secret of the current version ignored; each said once in the log, never the secret                                                     |
| Someone changes a team's key without being its admin               | `getMembership` role check inside the route; the audit log and the admins' email                                                                                                             |
| A guest or a closed account keeps a key                            | Guests have no key routes; closing deletes every key they added, and their own space's where it ends with them; a deleted team's key goes in the same batch                                  |

What is accepted, after the security review (2026-11-21):

- The binding-only guarantee rests on Cloudflare setting `CF-Connecting-IP` on every request from the internet (a
  client cannot strip or forge it): a public path that normalises onto `/internal/ai-key` carries it and is refused.
  A named `WorkerEntrypoint` method for the door would make it structural; it needs every reader's binding changed,
  so it waits for the second app that reads keys.
- An app's server sent a person's bearer could change their key (or, for an admin, the team's) on the bearer door
  for that token's 15 minutes, as it could any bearer setting; the change is emailed and, for a team, audited.
- Firefox shows the key as typed (it has no `-webkit-text-security`); it is still never saved, kept or sent back.

And: an app's server that holds its client secret and a person's live access token can read the
key of each space that person is in, for as long as the token lasts. That is what the feature
is: the app calls the model for that person.

## Performance and limits

Measured locally against the test D1 (node, `ai-keys/internal.test.ts` "costs"): the door's own work, with the client
check and introspection stubbed, under 5 ms a call; HKDF plus AES-GCM open under 1 ms. In production the
introspection is Better Auth's own (a JWT check), the same as every vouched internal call.

| Limit                    | Value                                           |
| ------------------------ | ----------------------------------------------- |
| `AI_KEY_LIMITER`         | 120 / 60 s per account, `key` and `which` apart |
| `AI_KEY_WRITE_LIMITER`   | 10 / 60 s per account, and per network range    |
| `MAX_AI_KEY_CHARS`       | 512                                             |
| `KEY_CHECK_TIMEOUT_MS`   | 8,000                                           |
| `RESEAL_BATCH`           | 50 a cron run                                   |
| `AI_KEY_CALL_TIMEOUT_MS` | 5,000 (`aiKeyFor`)                              |

## Observability

Log lines name the owner kind, the provider, the outcome and counts; never the key, the hint, the envelope or a request
body. `[ai-keys] saved|removed|model { kind, provider }`, `[ai-keys] check failed { provider, kind }`,
`[ai-keys] unreadable { source, version }`, `[ai-keys] resealed { resealed, unreadable, left }`. No telemetry event.

## Testing

- `seal.test.ts`: round trip; another owner, provider or version does not open; a changed envelope; the previous
  secret; no secret; the key in no error.
- `store.test.ts`, `routes.test.ts`: set, replace, model, remove; team admin and member; guests and API tokens
  refused; fail closed; the audit event and the email (no key, no hint in either); account close and team delete.
- `routes.test.ts` "No AI": read, set and cleared; refusals; no settings write sets it; the door refuses `key` and
  `which` for the person alone, with and without the secret. `account-api.test.ts`: the internal `ai-off` read.
  `settings-ui` `ai-enabled.test.tsx`: hide and return on the page, on focus, the kept answer, a guest. Each app has a
  test that its AI entry points hide and return.
- `internal-door.test.ts`: every refusal in order; another space's item, a moved item, a link to someone's My Work, a
  removed member, a guest, no space; a removed key stops at once; the
  planted key in no log line; the costs.
- `@liveworkspace/ai`: 100% coverage.

## Constants and configuration

`AI_KEY_SECRET`, `AI_KEY_SECRET_PREVIOUS` (secrets, accounts, production and staging); `AI_KEY_LIMITER` (namespace
1111, staging 2111) and `AI_KEY_WRITE_LIMITER` (1112, 2112) in `wrangler.toml`.

## The apps' model calls

Spec: [ai-keys.md "In the apps"](../ai-keys.md#in-the-apps).

- **The route's order.** Read the request (its body, its gate) first, then ask accounts (`aiKeyFor`, `want: 'key'`),
  then read `ownKeyOf(answer)`: `key` runs the call through `keyedRunner` (or `callModel` directly), `built-in` spends
  the feature's allowance and runs on the `AI` binding as before, `refused` answers in words with nothing spent.
  Accounts is asked only for a signed-in person's own bearer (never an API token, a workbench session or a guest),
  and never on a page load.
- **`keyedRunner`** takes the Workers AI request the drafts already build (`messages`, `response_format`,
  `max_tokens`), puts the system message and the schema's instruction in the provider-neutral `ModelRequest`, and
  answers `{ response: text }`, so `readAiReply` and every reader stay as they are. A failure throws the
  `ModelCallError`; the bounded `ask` turns a key's (`bad-key`, `no-credit`, `model-unavailable`,
  `no-pictures`) into `{ ok: false, keyFailure }`, which the route answers as `ai_key_failed`.
- **Images.** `ModelMessage.content` may be a list of parts (`text`, `image` with a media type and base64 data), for
  livediagram's photo reader; Claude gets `image` blocks with a base64 source, OpenAI `input_image` with a data URL,
  built-in AI `image_url` with a data URL, on its picture model. A 400 whose message says the model takes no images
  (`refusesPictures`, `picture-refusal.ts`, a fixed list of the providers' phrases) is the kind `no-pictures`; a
  picture the provider could not open is not.
- **No AI.** `ownKeyOf({ status: 'off' })` is `{ status: 'refused', reason: 'off', words: AI_OFF_WORDS }`; each
  route answers it `403 AI_OFF` (`ai_off`). A route that lets the person pick built-in AI asks accounts anyway and
  reads the answer through `builtInUnlessOff`, which keeps only the off refusal. One accounts call per AI request, as
  for a key; never on a page load.
- **No AI in the page** (`@liveworkspace/settings-ui/ai-enabled`). A module value with its listeners, read through
  `useSyncExternalStore` (`useAiEnabled`, `aiEnabledNow`, `<AiOnly>`); `watchAiEnabled(request)` reads `GET ai-off`
  as it starts, on `liveworkspace:ai-key-changed`, and on `focus` or `visibilitychange` to visible (at most once in
  `REREAD_GAP_MS`, 2 s); a `401` turns AI on, any other failure keeps what is known. `setAiOff` keeps the answer in
  `localStorage` (`liveworkspace:ai-off`, `'1'` or absent) and notifies. `useAiSourceScope` starts it per editor,
  with `accountDoor()` for a signed-in person and null otherwise; `AiKeyPanel` and the welcome's Your AI step call
  `setAiOff` with each answer that carries `off`.
- **The space.** `itemSpaceId({ ownerId, teamId })` names the stored item's: its team, `my_<owner>` for an account's, null for a
  guest's. Item routes read it from the grant or row they already hold; Ask resolves the grant for the `itemId` it was
  sent (verified offline when the editor sent it, else kept until it lapses). `aiSpaceOf` refuses a request whose page named
  a team while no grant came back.
- **The page.** `useAiSource` reads `GET /api/account/ai-key` once per mount (no poll), and again on each
  `liveworkspace:ai-key-changed` window event, which `AiKeyPanel` dispatches after every change it makes, with no
  payload. `aiSourceOf(answer, spaceId)` is pure: the space's key for a space the person is in, else built-in AI.
