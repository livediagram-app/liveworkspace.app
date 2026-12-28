# Write It Up: blueprint

Derived from [Write It Up](../write-up.md).

## Files

| File                                                    | Holds                                                                                     |
| ------------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| `packages/index-client/src/write-up.ts`                 | `WriteUpTarget`, `WriteUpAsk`, `WriteUpAnswer`, `readWriteUpAsk`, `writeUpBody`, the caps |
| `packages/index-client/src/client.ts`                   | `IndexClient.writeUpTarget(itemId)`, `IndexClient.writeUp(itemId, ask)`                   |
| `liveworkspace/apps/index/src/write-up.ts`              | `handleWriteUp`: the GET and the POST                                                     |
| `liveworkspace/apps/index/src/knowledgebase-default.ts` | `defaultKnowledgebase(env, item, person, {own})`, shared with a call's summary            |

## Routes

- `GET /items/:id/write-up`: `account(ctx)` (401 without a person, 403 for a delegate or a guest); `loadItem(edit)` on the
  item (404, or 403 for a reader without Edit); a liveknowledge item answers `{knowledgebase: null}`; else
  `defaultKnowledgebase(..., {own: true})`.
- `POST /items/:id/write-up`: the same checks, a trashed item 404, `overRunLimit('write-up:<person>')`,
  `readWriteUpAsk` (400), the knowledgebase row a liveknowledge item and not the item itself (400), then
  `takeTargetedStep` with `{author, rule: {id: 'write-up', name: 'Write It Up'}, from: {title, url: itemLink}, chain:
{id: 'wu_<20 hex>', hops: 0, rules: []}, app, sourceId, ruleKey: '<app>:<id>:write-up'}` and a `kb_page` step. Not
  answered or no link: 422 `{error: 'write_up_refused', code, reason}` (`IndexError.detail` carries it). Else 201.

## Pressed again

- **The browser**: `newAskAttempts()` (`packages/index-client/src/attempt.ts`) holds one id for each
  `[item, knowledgebase, title, body]` until its page is made (`done`), for the page load. Any failure keeps it, a 422 too:
  `unavailable` is a knowledgebase too slow to say it wrote the page. `workbench/components/suggest/write-up.ts` sends it
  as `attempt`, and livehuddle's `WrapUpDialog` for a summary, keyed by the Space, the call, the knowledgebase and the words.
- **The index**: `readAttempt` (400 for one that does not read), then `attemptPageIds(person, attempt, ask)` in
  `attempts.ts` makes `ATTEMPT_NAMES_MAX` (4) page ids, each a SHA-256 of the person, the attempt, its place and what is
  asked, as [send-to.md](send-to.md) "One item an attempt" names an item. They go to the door as `newIds`, beside the
  step, so a rule's step can't carry them.
- **liveknowledge** (`cross-app-door.ts` `attemptPage`): for each id in turn, a page linked in the knowledgebase is the
  answer (its Owner set when the earlier try stopped before it); a row that is there but not linked (the page Trash) is
  passed over; an id nothing holds is the new page's `id`. Two tries at once: `create_page`'s 409 looks once more. Only
  for a grant at `edit`. No table and no migration: the page's id is the record. Cost: one read of the page, and one more
  of its row when there is none.

## Errors

`write_up_refused` joins `INDEX_ERRORS` and the detailed refusals (`DETAILED` in index-error.ts).

## Tests

| What                                                                            | Where                                                                         |
| ------------------------------------------------------------------------------- | ----------------------------------------------------------------------------- |
| One page an attempt, two at once, a trashed page, no access                     | `liveknowledge/apps/api/src/document-room/automations/cross-app-door.test.ts` |
| The ids of an attempt: per person, words, item and knowledgebase                | `liveworkspace/apps/index/src/write-up.test.ts`, `item-calls.test.ts`         |
| Default knowledgebase (team, own, none, not itself), access, the door, refusals | `liveworkspace/apps/index/src/write-up.test.ts`                               |
| The body's checks and cut                                                       | `packages/index-client/src/write-up.test.ts`                                  |
| A call's summary default unchanged                                              | `liveworkspace/apps/index/src/item-calls.test.ts`                             |
