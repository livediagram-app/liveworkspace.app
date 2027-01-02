# Enquiries blueprint

Derived from [Enquiries](../enquiries.md). The rules engine is the platform's
([item-engine.md](../../../../../liveworkspace/docs/specs/018-automations/blueprints/item-engine.md) "A run watched
by its item"); the public door is [publish-api.md](publish-api.md)'s.

## Files

```
packages/automations/src/room/item/watch.ts   RunWatch: what an app hears of each step of a run
packages/design/src/automations/
  enquiries.ts       contact_answered, answer_card, the two conditions, the values
  form-rules.ts      the form's rule: made, found, read as places, changed by a switch
packages/design/src/site/contact.ts   the form's fields; readOldSendTo, the old setting's one reader
packages/api-schema/src/enquiries.ts  the wire shapes, the limits and the reasons' words
apps/api/src/enquiries/
  enquiry-store.ts   the tables' reads and writes, on the room's SQLite (pure over `Sql`)
  enquiry-state.ts   an enquiry's state from its rules' and places' outcomes (pure)
  enquiry-keeper.ts  the room's `Enquiries` (`env.ENQUIRIES`): take, raise, watch, sweep, tell, send on
  form-moves.ts      meeting a form: its rule and its note, in one transaction
  enquiry-values.ts  what a run reads of an enquiry; the made-up one Test Rule uses
  answer-card.ts     one card through liveplanner's internal door, and its reach check
  enquiry-routes.ts  the doors
  enquiry-csv.ts     the download (pure)
  enquiry-schema.ts  the tables
  answers.ts         an answer's rows, who wrote and how it starts (pure)
  old-saves.ts       the old setting in a save an older editor sends, heard before it is dropped
  tell-owner.ts      the owner's daily email
apps/api/src/publish/site-contact.ts  the public door: checks, then keep
apps/live/components/enquiries/
  WhereAnswersGo.tsx   the form's settings; AddPlace.tsx, AnswerPlanPicker.tsx (the rule builder's too)
  EnquiriesWindow.tsx  the window; EnquiryDetail.tsx, SendOnDialog.tsx, use-enquiries.ts
  EnquiriesHost.tsx    draws it, and opens it from `?enquiries=all|unsent|unreplied`
  enquiries-store.ts   what is open, and each form's state, read once for the settings, Publish and the dashboard
apps/live/components/automations/enquiry-panels.tsx   the rule builder's own panels
```

## Tables

Step 26 of the site's schema (`site-room/site-schema.ts` V26), in the site's own SQLite:

- `enquiries (id PK, section, page, at, answers, state, reason, places, rules, tries, raised_at, retry_at, replied_at,
replied_by, delete_after)`. `answers`: JSON `[{ id, label, kind, value }]`, the label as it was. `state`: `new` (no
  result yet), `unsent`, `sent`. `places`: JSON by place key. `rules`: JSON by rule id. Indexes on `(at, id)`,
  `(state, raised_at)` and `delete_after`.
- `enquiry_forms (section PK, rule, at, moved, seen)`: a form that has had its rule. `moved`: it had a setting before.
  `seen`: the once-only notice was closed.
- `enquiry_notes (key PK, value)`: when the owner was last told, and whether an answer was turned away for room.

No triggers and no outbox keys: a kept answer is no edit of the site. `exportSiteCopy`, `exportSiteFile`, the snapshots
and `exportTables` name their tables, and none of these is among them. `purge` is `deleteAll`.

## Taking an answer

`POST /api/site-contact` keeps its order: network limit, body, registry, site limit, `enquiryKept(sendId)` (a retry of one
already kept is 201 before the spent token is looked at), the person check, `contact.json`, the labelled answers. Then
`takeEnquiry(siteId, { id, section, page, answers, old })` on the site's room, one `transactionSync`: meet the form,
`INSERT OR IGNORE` the row, note the count, queue the event. 201 kept; 413 over 96 KB; 503 `not_sent` at a full store, a
room with no schema or a failed write. Nothing is awaited between the row and its event. No old path is left: the form
has its rule in the transaction that keeps its first answer.

## A run

`contact_answered` is `personless`, `keepsGoing` and has `visitor: 'answer.email'`. Event
`{ id: 'enquiry:<id>[:<tries>]', data: { enquiry, form } }`. `kit.watch(rule, event)` gives the run its `RunWatch`:

- `begin(step)` before a place acts: null, `{ skip }` (reached already, or the enquiry is gone) or `{ except }` (the
  addresses reached already). It writes the place as `sending`, synchronously.
- `ended(step, outcome)`: `sent`, `failed`, `limit` (with when to try again) or `unsure`.
- `over(run, why)`: the rule's own end; `why` is `day`, `month` or absent.

A place's key is what it is, never where it stands: `email:owner`, `email:<person>`, `email:addresses`, `card:<plan>`,
`<step kind>:<target>`, `notify:<connection>`, numbered when a rule has two, and behind `later:` once a Wait is past. So a step moved in the builder keeps its
record. The message and card keys handed to other services are `<enquiry id>:<place key>`, hashed for liveplanner.

`before`: `later` when this rule has nothing left to do for the enquiry, `paid` when an earlier try spent its run,
`pause` when its author can't edit the site (asked of the index; not known is never a no).

A place still `sending` after 2 minutes was cut off: an email becomes `unsure`, anything else may be asked again, since
its key makes it once.

## The wake

`Enquiries.at`, in the alarm's due list, is the earliest of: a `new` row's next look (2 minutes old, and 10 after the
last sweep), a `limit`'s retry, the next owner's email, and the first `delete_after`. Null with none. `sweep(now)` runs
after the rules in the alarm, and arms again what it raises. Put away, only the deletion stands.

## Doors

`/api/sites/<id>/enquiries[/…]`, in `handleSiteSubresources`. All: signed in, an Editor of the whole site, never an API
token, else 403 `enquiries_need_editor`; `no-store`.

| Door                          | Does                                                                                                        |
| ----------------------------- | ----------------------------------------------------------------------------------------------------------- |
| `GET …/enquiries`             | `filter`, `form`, `q`, `before`: 50 rows, the counts and the next cursor                                    |
| `GET …/enquiries/forms`       | meets every saved form (and `?form=`), and says each one's rule, places, whether it sends and how many wait |
| `POST …/enquiries/forms/seen` | `{ form }`: the moved notice closed                                                                         |
| `GET …/enquiries/csv`         | every enquiry, as CSV                                                                                       |
| `POST …/enquiries/send`       | `{ ids? , form?, places? }`: up to 25 sent on, and how many are left                                        |
| `GET …/enquiries/<id>`        | one, whole                                                                                                  |
| `PUT …/enquiries/<id>`        | `{ replied }`                                                                                               |
| `DELETE …/enquiries/<id>`     | 204                                                                                                         |

## Send On

The places asked for (the form's rules' own, else the owner's email) are made into one rule with no conditions, run by
`runItemRule` with `{ hand: true }` over deps with no tier: nothing is spent, the day's runs are not counted, and no
failure counts toward a pause. It acts as the rule's author, or the caller once that author can't edit the site. A place
already reached takes a fresh key. Every place reached: Sent, whatever was left unticked.

## Logs

`[enquiries] kept | full | raised | swept | told | sent-on | deleted` with the site's id and counts. Never an answer, an
address or a name.

## Tests

`enquiry-store.test.ts`, `enquiry-state.test.ts`, `enquiry-keeper.test.ts` (a crash between keeping and sending, the
same answer raised twice, the month running out midway, a day's limit), `form-moves.test.ts` (old, new, published only,
already moved: counts compared), `enquiry-routes.test.ts` (every role at every door), `enquiry-csv.test.ts`,
`site-contact.test.ts`; `watch.test.ts` in packages/automations; `form-rules.test.ts` and `enquiries.test.ts` in
packages/design; the panel's and the window's own beside them.
