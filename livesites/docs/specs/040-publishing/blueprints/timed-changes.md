# Timed changes blueprint

Derived from [Timed Changes](../timed-changes.md). The publish it goes through is [publish-api.md](publish-api.md)'s;
the rules, their runs and the builder are [Automations](../../013-workspace/blueprints/automations.md)'s.

## Naming

| Word       | Means here                                                                                 |
| ---------- | ------------------------------------------------------------------------------------------ |
| **copy**   | the site as it was last published, before anything was laid over it, kept beside its build |
| **part**   | one thing a rule has up (`TimedPart`): a field of a node, a section shown or not, a notice |
| **key**    | what two parts share when they cover the same thing (`partKey`): `section/node/field`      |
| **record** | what one rule has up (`TimedRecord`), a row that outlives the run that made it             |
| **keeper** | the room's `TimedChanges` (`env.TIMED`): puts up, takes down, tries again, tells the owner |
| **ask**    | a run's exact words, kept until a person says yes                                          |

## Files

```
packages/design/src/site/
  timed-parts.ts          TimedPart, layParts, readPart, partKey, pickPart, pickableParts, hoursPart
  notice.ts               the notice's HTML and CSS, one source for the build, Preview and the canvas
packages/design/src/automations/
  timed.ts                the three steps, words from outside, partsOfStep
  holiday-rules.ts        the rule the window writes, and reading it back; its words from its dates
packages/site-build/src/  `notice` in the build's input, drawn first in the page
packages/api-schema/src/publish.ts   TimedChange, TimedAsk, PublishedCopy; `mine` on a publish
apps/api/src/publish/
  kept-copy.ts            the copy, written and read
  timed/layer-publish.ts  the one publish a timed change makes
  timed/timed-changes.ts  the keeper
  timed/timed-record.ts   what the keeper works out of a rule and its record
  timed/rule-pictures.ts  the pictures a rule may show, let through and copied
  timed/tell-owner.ts     the owner's email
  timed/timed-store.ts    the records
  timed/rule-read.ts      what a rule says of its dates and parts, without a run
  timed/asks.ts           asking, and telling who may answer
  timed/timed-status.ts   one card a rule, for every place that shows it
  timed/timed-routes.ts   the doors
apps/api/src/site-room/automations/
  timed-steps.ts          the steps when a rule runs
  card-moves.ts           which card the site shows moved, and where to
apps/live/components/timed/        the cards, the windows, picking, the question on covered words
apps/live/components/site/preview/ PreviewDay, usePreviewDay: Preview's date
```

## The kept copy

`sites/<siteId>/<buildId>/_host/published.json`, `no-store`: the site, its connected content, the pictures that
draws, media state, captions, the badge and the shown sources (`KeptCopy`, `v: 1`). Under `_host/`, so the host
answers it as hidden, and deleted with its build's files. It holds the unlaid site, so a layer is never baked into the
next one. A build without one (made before this) is `NoCopy`.

## The publish

`layerPublish` takes its turn behind any publish under way (`inTurn`, one a site), reads the live build's copy, asks
for the parts **at its turn**, then `buildChecked` with `{ kept, parts }` and `sendLive`. It has no way to read the
draft. With none of the parts it is `about` on the published site, nothing is made live; where those parts are on the
saved site after all, they have only never been published, and the change waits as it does with no copy.

- A person's publish and a rule's Publish Site call `partsFor(mine)` and lay those over the new copy. Where the two
  together fail the checks, the publish goes without them and each change is tried again: a rule never stops a person.
- **Roll Back** with parts up, or to a version that had some, builds that version's copy with what is up now.
- **Pruning** counts timed builds and roll backs apart (`KEEP_TIMED_BUILDS`), and never takes the live build.

## The store

In the site's own Durable Object, steps of `publish-schema.ts`, so no D1 migration:

- `publish_timed (rule PRIMARY KEY, phase, seq, due, body)`: phases `waiting`, `raising`, `up`, `lowering`, `down`,
  `missed`; `seq` is the order they went up in; `due` when the room must next look.
- `publish_asks (id PRIMARY KEY, rule, state, at, body)`.
- `publish_builds.timed`: what a timed build did, for History.

## The keeper

- `at` joins the room's alarm. `restore` reads `MIN(due)` as the room wakes; `owe` asks for a look in a second, and
  does nothing for a site with no timed rule and no record.
- **Going up:** `holdsBack` before anything is spent, `pays` (two runs or none, `RunBefore.paid` tells the engine not to take
  one itself), then `put` → `raise`. A failure becomes `raising` with `due` 20 minutes on.
- **Coming down** is the record's `until` and nothing else: no rule, run, month or hour limit is asked.
- **A rule changed while it is up:** `look` compares `editedAt`; an edit is raised again with its new words while the old
  stay up, a rule off or gone is lowered.
- **Never overwritten:** a record that is `up` or `lowering` is replaced only once a publish without it is live. New
  words that fail over one that is `lowering` are not kept: the old ones come down first.
- **Written in its turn:** `layerPublish` runs `live` before it lets the next publish go, so no publish between the two
  misses a change or brings one back.
- **Put away:** in the Trash or archived nothing goes up. What is due down is still taken down (`lowerDue`), as an
  archived site stays live; in the Trash that finds the site not live and waits.

## The steps

| Kind          | Fields                                                           | At the end of its dates |
| ------------- | ---------------------------------------------------------------- | ----------------------- |
| `show_notice` | `words`, `link?`, `ask?`                                         | comes down              |
| `change_part` | `section`, `node`, `name?`, `text?`, `link?`, `picture?`, `ask?` | comes down              |
| `put_back`    | `change?` (another rule's id), `name?`                           | nothing                 |

`read` refuses code, `data:` pictures, values in a link, and a step that changes nothing. Every timed step of a run is
put up in one publish.

## Asking

`wordsFromOutside` is a list of what is **not** outside (`now` and its dates, `rule`, `item.name`, `item.url`, `site.address`),
so a value added later asks until someone decides otherwise. `stepAsks` is worked out as the rule is saved and again
as it runs. A yes calls `put` with the ask's own parts. If its publish fails the ask stays `waiting` while
the keeper tries again: going up marks it `live`, and a no calls `callOff`. Who is told: the owner and the team's joined people, by email
and by a push that holds none of the words.

## Doors

Under `/api/sites/<id>/publish/timed`, each an Editor's of the whole site, signed in:

| Door                | Does                                                 | Refuses                                          |
| ------------------- | ---------------------------------------------------- | ------------------------------------------------ |
| `GET copy`          | the published copy, for Preview's As It's Live       | 404 `not_published`                              |
| `POST <rule>/down`  | takes it down now                                    | 502 `publish_failed`; it is tried again          |
| `POST <rule>/up`    | puts a missed one up while its end is ahead; Try Now | 409                                              |
| `POST <rule>/right` | Looks Right: this year's words were checked          | 404                                              |
| `POST asks/<id>`    | `{ say: 'live' \| 'no' }`                            | 403 for an API token; 409 already live, or newer |

`POST /publish` takes `mine`, the keys whose own words show at once. The status carries `timed`, and `asks` for an
Editor alone.

## The editor

- `PickWindow.tsx` is the page alone to press (the builder's and a template's question's), and `AlsoChange.tsx` what else
  changes while a notice is up; `TimedWindow.tsx` draws with both.
- **From a template.** `openTimed` takes a template's `name` (the window's title and the new rule's name), its `start`
  and, for Summer Opening Hours, the `hours` its page's own become. The window then has Open in Builder, which takes on
  what is set so far. Its words follow the dates only while they are the ones the dates make (`closedWords`), so a
  sale's own stay. `TimedForm.section` is Show a Hidden Section, offered where the site has one.
- The Publish panel, the canvas and the dashboard all draw from the one status (`timed-store.ts`), so they agree.
- The windows, the picker and the question are lazy chunks; the canvas's marks (`timed-marks.ts`) are plain data.
- **Picking** is `pickPart` on the window's own page: the same answer under a pointer, Tab and the list.
- Preview lays the parts of each change whose dates hold the chosen day over the copy or the draft with `layParts`,
  the function the publish uses.

## Performance

- A publish with nothing up builds once, as before, and writes one more private file: the copy.
- A timed change is one build of the whole site, as a publish is. Unchanged pictures are found by fingerprint.
- A site with no timed change reads one indexed row as its room wakes, and is never woken for this.

## Tests

| File                                                    | Holds                                                                                |
| ------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| `packages/design/src/site/timed-parts.test.ts`          | laying, reading, picking and why not                                                 |
| `packages/design/src/automations/timed.test.ts`         | what the steps read, refuse, say and put up                                          |
| `packages/design/src/automations/holiday-rules.test.ts` | the window's rule there and back; words that go stale; words from outside always ask |
| `packages/site-build/src/notice.test.ts`                | the notice first in the page, escaped, in both schemes                               |
| `apps/api/src/publish/timed/timed-changes.test.ts`      | dates, zones, unfinished edits, putting back, failures, runs, Roll Back, the Trash   |
| `apps/api/src/publish/timed/asks.test.ts`               | asked, answered, replaced, dropped; the roles                                        |
| `apps/live/components/timed/*.test.ts(x)`               | each card's words and presses, the window, picking by pointer, keys and list         |
| `apps/live/components/site/preview/PreviewDay.test.tsx` | the date, the slider's keys, As It's Live                                            |
