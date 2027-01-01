# AI keys

Owner, 2026-11-21: "We can add an AI Key, but I want to be able to use this across all apps not just
liveworkspace", and "Be very security minded, this is very sensitive information to a customer". A space's admins can
bring an AI provider's key for the space, and every app's server uses it for the work in that space. The keys live in
the accounts Worker, beside teams and tokens; no app keeps a copy.

Owner, 2026-12-30: keys belong to spaces only, and there are no personal keys. Told that anyone added to a space
spends on its key, and that each space needs its own: "that's okay. Just make sure that that's indicated when you add
a key."

A customer's AI key is the most sensitive thing the platform holds: it spends the customer's money at a third party,
and it is a credential we cannot revoke ourselves. Every rule below follows from that. The threat model and the
engineering detail are in [the blueprint](blueprints/ai-keys.md).

## What a key is

- **One kind of key: a space's.** One per space, set by the space's admins, used by every joined member's model calls
  on the space's work, in every app. No one, admin or not, ever sees it again once saved.
- **A person's [own space](own-space.md) is a space like any other here.** Its key is held under its space id,
  `my_<account id>`, and adding people to it changes nothing about the key: the same one carries on, and the people in it
  use it. An account not converted yet has its key under the same id, and is that space's only sure admin
  ([Sharing My Work](accounts.md#sharing-my-work)). "My Work" below is that one.
- Each holds a **provider** (`anthropic`, Anthropic's Claude, or `openai`), a **model** (one of the provider's,
  `@liveworkspace/ai` `MODEL_PROVIDERS`), the key itself, **sealed** (below), a **hint** (its last four characters,
  for "Key Ending 4f2a"; a value under 12 characters has no hint), **who set it** and **when**.
- Built-in AI is never a key. A space with no key uses the AI included with liveworkspace, on its allowances and AI
  credits, or nothing where the app offers none.
- **No AI** is a person's own choice to have no AI at all ([No AI](#no-ai)); a space's admins and an organisation's
  have the same switch for their work.
- A liveknowledge knowledgebase's own key is apart: it belongs to that one item, not to a person or a space.

## Which key is used where

One rule for every app, wherever a model is called for a person. The space is the **stored item's**, worked out by the
app's server on every call, never the caller's own and never an id the request's body names
([Which space](#which-space-the-items-never-the-callers)):

1. **No AI**, before anything: the person's own ([No AI](#no-ai)), then the space's or its organisation's
   ([No AI for a team or an organisation](#no-ai-for-a-team-or-an-organisation)). Nothing runs.
2. **The item's own key**, where an app keeps one (a liveknowledge knowledgebase's own key, kept in its room).
3. **The space's key**, when the person is a joined member of the item's space now (its owner, for a My Work not converted yet) and the
   space has a key.
4. **Built-in AI**, where the app has it; otherwise the feature says it needs a key.

| The work                                                            | Which AI answers                     |
| ------------------------------------------------------------------- | ------------------------------------ |
| An item in a space the person is in, their own included             | That space's key, else built-in AI   |
| An item opened by a share link, in a space the person is not in     | Built-in AI                          |
| An item in a team an organisation's admin runs but has not joined   | Built-in AI                          |
| A knowledgebase with its own key                                    | Its own key                          |
| Nothing stored yet: Describe a Plan, Ask from Search, the extension | Built-in AI                          |
| An item kept in this browser only, or a guest's                     | Built-in AI                          |
| An API token, a workbench session, an assistant                     | Built-in AI                          |
| Work no person's request is behind (an Automation's run)            | The item's own key, else built-in AI |

Accounts answers steps 1 and 3 in one call (below); the app decides 2 and 4. Work no person's request is behind gets
no space key: accounts answers a key only for the person a request proves. This is deliberate: storing a person's
credential to use it later would put the key one stolen row away.

### Which space: the item's, never the caller's

- **The space of the stored item**: its team, or `my_<owner's account id>` when it has none (`itemSpaceId`,
  `@liveworkspace/api-schema/my-work`). A guest's item is in no space.
- **From the server's own record.** The index's signed grant on the item, or the item's own stored owner and team, says
  which. An item moved to another space uses that space's key from the next grant (a grant lasts ten minutes at most,
  as for every other access).
- **Never a default.** An item whose space the server cannot work out has none: no key is asked for. It never falls
  back to the caller's own space.
- **A team the page names is only ever a reason to refuse.** Where the page says the item is in a team and the index
  cannot confirm the item, the call is refused in words, so a team's key and its No AI are never passed over because
  the index was down.

### When people join and leave

- **Joining** a space with a key lets that person use it in every app at once, billed to the key's owner. Whoever adds
  the key is told so before they save it, and whoever adds the first other person to a space with a key is told again
  ([What adding a key says](#what-adding-a-key-says)).
- **Leaving or being removed** ends the person's use of the space's key at once: membership is read on every call,
  never from a token's claim.
- **The key goes with the person who added it.** When they leave, are removed, stop running the space as its
  organisation's admin, or close their account, their key is deleted: their provider bills it, and once out of the
  space they could no longer remove it. The space's remaining admins are emailed, once
  ([Changes are deliberate](#changes-are-deliberate)). The space's work then uses built-in AI until an admin adds
  another. A key another admin added stays.
- The same holds in a person's own space, should an admin remove them from it. In a My Work not converted yet the owner
  never leaves, so there it applies only to a key another of its admins added.

### Personal keys, as they were

An account could hold a key of its own until 2026-12-31, stored as an `account` row. Such a row is never handed out as
a key. The 15-minute cron moves each to its owner's own space ([Moving a personal key](#moving-a-personal-key)), where it
works without being typed again. It no longer covers their other spaces, which that space's row in Settings says.

## Settings

**AI** is one of the account's categories in the Settings panel, in every app and on liveworkspace.app
([site.md](../010-site/site.md#settings)), listed under Account after Accessibility. It is drawn in place over the
host's door, as API Tokens are, for a signed-in account only (a guest, a workbench and a self-hosted editor show
none). One page, its steps in place.

From the top:

- **In Use Now, in `<the person's own space, by name>`** (My Work until it has one): one card naming what answers there this moment, with a mark in its tone (the source
  line's: built-in AI's sparkle, the provider's key, No AI's slash), its name (**Built-In AI**, **`<Space>`'s Key**,
  **No AI**), a second line (built-in AI's allowance; "Anthropic · Claude Fable 5.2 · No daily limits"; "No app shows
  you an AI feature.") and a status pill: **Working**, **Checking**, **Not Working** (a saved key whose last check
  failed, the card then titled **`<Space>`'s Key Needs Attention** with the failure's words), **Couldn't Check** (the
  company could not be reached) or **Off**. It changes the moment anything below does.
- **AI for You**: two cards, each a radio (`role="radio"` in a `radiogroup`, arrow keys move, Space or Enter picks), the
  one in use badged **In Use**:
  - **Use AI**: "Each space's own key answers in that space. Where a space has none, the AI included with your account
    does.", and built-in AI's allowance.
  - **No AI**: "Hide every AI feature in every app. Nothing runs AI for you. Turn it back on any time." Picked, it is
    saved at once and opens on what that means.
- **Keys by Space**, under "A key belongs to one space. Everyone in the space uses it, in every app.": the person's own first,
  then each other space the person has joined, one row each and the same row for all: the space's name, **You're an
  Admin** or **You're a Member**, and **In this space**: what answers the person there now, by [Which key is used
  where](#which-key-is-used-where). Then:
  - **The space's key**: its provider and model, and for its admins "Key ending 9c1e · Added 18 Nov 2026" and
    **Manage**; with none, admins get **Add a Key**. Both open the one key screen in place: the steps, or the saved
    key's card. A member sees "This space's OpenAI key answers everyone in it. Only its admins can change it.", or
    "No key. Ask one of this space's admins to add one."
  - **Their own space's row** also says "This key covers `<Space>` only. Each of your other spaces needs its own.", which is how
    someone whose personal key moved here is told.
  - **AI in This Space**, its admins' switch ([No AI for a team or an organisation](#no-ai-for-a-team-or-an-organisation));
    a member reads whether it is off. A My Work not converted yet has none: No AI above is its owner's. With it off, its admins still see
    the key with **Manage**, under "The key isn't used while AI is off here. You can still replace or remove it."
- **What's an AI Key?**: four short answers while the person runs no space with a key, open to read, never in a dialog:
  **What is it?**, **When would I want one?**, **What does it cost?** and **Who can use it?**, the companies' pricing
  and data pages linked.

### What adding a key says

In place, never in a tooltip, above **Check and Save** and again when a key is replaced:

- **Who can use it**: "Everyone in this space, and anyone who joins later, can use this key in every app."
- **Who pays**: "Anthropic bills the key's owner for everything the key runs."
- For their own space while they are alone in it: "Only you are in `<Space>` now. Anyone you add later can use this key too, in every
  app."

The same is said before the **first other person** is added to a space that has a key: where people are invited, where
the join link is made, and in the warning shown before the first person is added to somebody's own space: "This space has an Anthropic key.
Everyone you add, and anyone who joins later, can use it in every app. Anthropic bills the key's owner for what they
use."

### The key screen

One screen for every space, opened in its row:

- **Set up step by step** while no key is saved: five numbered steps, one open at a time, each finished one folded to a
  line with **Change**:
  1. **Choose a company**: Anthropic (Claude) or OpenAI as two option cards, each with what its keys start with and
     its models by name, the name as text, no company logo. "Not sure? Both work in every app. Pick the company you
     already have an account with." **Continue**.
  2. **Get a key**: where to go and what to press, in three short numbered lines for the picked company (open its
     console and sign in; API Keys, Create Key, name it "liveworkspace"; copy it straight away, it starts `sk-ant-` or
     `sk-`), a callout on what it costs ("Anthropic bills you for what Claude answers. The account needs credit or
     billing set up… A key with no credit is refused when you check it."), **Open the Anthropic Console** (a new tab)
     and **I Have My Key**. "How to get an Anthropic key" links to the help centre's section too (`KeyHelpLinks`).
  3. **Paste it**: the masked field for the key (its placeholder the provider's prefix, `sk-ant-…`), in no form and
     never a password field, so no browser offers to save it, with **Paste** beside it where the browser can read the
     clipboard, and the **Model** (the provider's list, its most capable first chosen; "Most capable first. Change it
     any time."), then [who can use it and who pays](#what-adding-a-key-says), then **Check and Save**. "One free
     request to Anthropic proves the key before anything is saved." and "Encrypted when saved. After that only its last
     four characters show, to its admins."
  4. **Check it**: **Checking…** while the provider is asked ("Anthropic is reading Claude Fable 5.2's details with
     your key. This costs nothing and takes a few seconds."). A refusal reopens step 3 with what happened and how to
     fix it, in words ([Refusals in words](#refusals-in-words)), the field cleared.
  5. **Done**: "The key works", "Design now uses Anthropic · Claude Fable 5.2 for everyone in it. No daily limits, and
     no AI credits spent.", who was emailed, and **Done**, which folds the steps away to the saved key.
- **A key pasted for the other company** is caught in the page before anything is sent: a key starting `sk-ant-`
  with OpenAI picked, or starting `sk-` but not `sk-ant-` with Anthropic picked, says "This looks like an OpenAI key.
  It starts sk- but not sk-ant-. Switch to OpenAI, or paste your Anthropic key." with **Switch to OpenAI**.
- **Once saved**, the key's facts in a two-column list: **Company**, **Key** ("•••• 4f2a", read out "Key ending 4f2a",
  and "Added 3 Nov 2026"), **Health** and **Model** (a select, saved as it is picked: "Saved as you pick it. The next AI
  answer uses it."), then **Replace Key** and **Remove Key**, who can use it and who pays, and "Each change is emailed to
  this space's admins."
  - **Health** says whether the saved key works now: checked once as the screen opens it, and again with **Check
    Now** ([Checking a saved key](#checking-a-saved-key)). **Working · checked just now** (or "· checked 3 minutes
    ago"), **Checking…**, or what failed in a pill (**Not accepted**, **No credit left**, **Model unavailable**,
    **Couldn't check**, **Can't be read**). A failure also opens a callout at the top that says what happened and how to
    fix it, with the fix (**Add Credit in the Console**, which opens the company's billing page, **Replace Key**) and
    **Check Again**; AI features that use it say so and don't run, and never switch to built-in AI by themselves.
  - **Replace Key** opens step 3 in place, under "Your current key keeps working until the new one is checked and
    saved. If the new one is refused, nothing changes.", with **Cancel**.
  - **Remove Key** asks in place: "Remove this space's Anthropic key?", "Every app stops using it at once. AI then
    answers from:" and the space with **Built-in AI**, "We'll email this space's admins that it was removed. If you
    won't use it again, revoke it with Anthropic too: liveworkspace can't revoke it for you.", **Remove Now** or
    **Keep**.
- **The typed key** is held only in its field's own state, read once when sent and cleared in the same turn, whatever
  the answer. It is never kept anywhere else in the page, in a browser store, a log, telemetry or an error message.
  **Paste** reads the clipboard straight into that field's state and nowhere else.
- **Loading** keeps the page's shape as quiet placeholders. **Settings couldn't be read**: the error note with **Try
  Again**.
- Without the master secret on the server, a note at the top says "AI keys can't be kept here just now. Built-in AI
  still works.", no key can be added, and a save is refused (`503 ai_keys_unavailable`).
- **Touch and phone**: every card, radio and button is at least 44px tall to the touch, the key facts' two columns
  stack, and the steps' buttons fill the width; nothing is drawn smaller for the phone. Light and dark both, with the
  product's slate and brand tokens.

### Refusals in words

Each refusal says what happened and how to fix it, never the provider's own words:

| Code                    | Says                                                                                                                                                   |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `key_rejected`          | "Anthropic didn't accept that key. It may be mistyped, revoked, or from another company. Copy it again from the Anthropic Console. Nothing was saved." |
| `key_no_credit`         | "That key works, but its account has no credit left. Add credit or set up billing in the Anthropic Console, then check again. Nothing was saved."      |
| `key_model_unavailable` | "That key can't use Claude Fable 5.2. Pick another model, or check the key's access in the Anthropic Console. Nothing was saved."                      |
| `key_check_failed`      | "Couldn't reach Anthropic to check the key. Nothing was saved. Try again in a moment."                                                                 |
| `rate_limited`          | "Too many tries just now. Wait a minute and try again."                                                                                                |

A saved key's Health says the same kinds about the key as it is now: "The Anthropic account for this key has no credit
left.", "Anthropic no longer accepts this key. It may have been revoked or expired. Replace it with a new one.", "This
key can't use Claude Fable 5.2 any more. Pick another model.", "Couldn't reach Anthropic just now. Your key may still
work.", and "This key can't be read any more. Save it again." for one that will not open.

## The account API

Over both doors, the session on liveworkspace.app (writes from the site's own origin) and an account's bearer
through an app's router ([Every account setting in every app](accounts.md#every-account-setting-in-every-app)). A
guest's bearer is refused (`401 signed_out`), and an API token (`lwt_…`) or an agent's credential is no bearer, so
no tool, script or agent can read the state or change a key.

| Route                                                           | Does                                                                                                                                                |
| --------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| `GET /api/account/ai-key`                                       | `{ available, off, key, myWork, teams, providers }`; never a key                                                                                    |
| `GET /api/account/ai-off`                                       | `{ off }`: whether the person has No AI on, for every app's page as it loads                                                                        |
| `PUT /api/account/ai-off` `{ off }`                             | turns No AI on (`true`) or off (`false`); answers the `GET /api/account/ai-key` state; `400 invalid_off` for no boolean                             |
| `PUT /api/account/teams/:id/ai-key` `{ provider, model?, key }` | checks, seals and saves the space's key, replacing any; its admins only (`403 admin_only`; not a joined member: `404 not_found`); answers the `GET` |
| `PATCH /api/account/teams/:id/ai-key` `{ model }`               | changes the model of the saved key; answers the `GET`                                                                                               |
| `DELETE /api/account/teams/:id/ai-key`                          | removes it; answers the `GET`                                                                                                                       |
| `POST /api/account/teams/:id/ai-key/check`                      | checks the saved key with its provider now ([Checking a saved key](#checking-a-saved-key)); its admins only; answers `{ health }`                   |

`:id` is any space's: a team's id, or `my_<account id>` for a My Work not converted yet, shared or not. An unshared one answers its
owner alone; to anyone else it is `404 not_found`, as any space they are not in.

In the answer, `off` is the person's No AI. `myWork` is their own space, `{ id, shared, key }`, with `{ name, canManage, noAi }`
once it is an ordinary one. `teams` is each other space
they have joined, someone else's shared My Work included, `{ id, name, canManage, key, noAi, organisationNoAi }`,
`canManage` for its admins. A `key` is null or `{ provider, model, hint, setAt }`, its `hint` empty for a member who is
not an admin. The top-level `key` is always null: a page loaded before personal keys went reads it as none.

`available` is false, and every write answers `503 ai_keys_unavailable`, while this deployment has no `AI_KEY_SECRET`:
it fails closed, and keeps no key it could not seal.

Refusals: `400 invalid_provider`, `400 invalid_model`, `400 invalid_key` (empty, over 512 characters, or holding
whitespace or control characters), `422 key_rejected` (the provider refused it), `422 key_no_credit`,
`422 key_model_unavailable` (the key cannot use that model), `502 key_check_failed` (the provider could not be
reached or answered otherwise: nothing is saved, try again), `404 no_key` (a `PATCH` with none saved), `429
rate_limited`.

### Saving checks the key

Before a key is sealed, one cheap call proves it: `GET /v1/models/<model>` on the provider's own API host, with the
key as that provider expects it, given up after 8 seconds. It reads the model's record and spends nothing. A typo is
therefore never sealed, and the model is one the key can use. The host is fixed per provider in `@liveworkspace/ai`
(`api.anthropic.com`, `api.openai.com`, over HTTPS); nothing a caller sends can name another address, so the check
cannot be pointed at an internal service.

### Checking a saved key

`POST /api/account/teams/:id/ai-key/check` (its admins only) opens the saved key and makes the same cheap call
saving makes ([Saving checks the key](#saving-checks-the-key)): nothing is spent, nothing is saved, and the key goes
only to its own provider's fixed host, as every call on it does. It answers `{ health: { state, checkedAt } }`,
`state` one of `working`, `rejected`, `no-credit`, `model-unavailable`, `unreachable` (the provider could not be
reached or answered otherwise) and `unreadable` (the key does not open). `404 no_key` with none saved, `503
ai_keys_unavailable` without the master secret, `429 rate_limited` past 10 checks a minute per account
(`AI_KEY_WRITE_LIMITER`, `check:<account>`, counted apart from saves). Logged as `[ai-keys] checked { kind, provider,
state }`, never the key. Nothing is kept: Settings asks again each time it opens.

### Changes are deliberate

- Setting, replacing or removing a key needs a signed-in person: the session, or an account's bearer whose session
  (`sid`) is still live, so a change never outlives Sign out (an access token alone lives out its 15 minutes). Never a
  guest, an API token or an agent: the internal door below only reads. An app's server that is sent a person's bearer
  could use it here for those 15 minutes, as for every bearer setting; the change email is the person's warning.
- Only a space's admin; in a My Work not converted yet, its owner and anyone they made an admin of it.
- Each change of a key goes to the space's audit log as `team_ai_key_changed` ([Team events for the audit
  log](accounts.md#team-events-for-the-audit-log)), its detail `{ change: 'set' | 'replaced' | 'model' | 'removed',
provider }`, in the same batch as the change. An unshared My Work has no audit log.
- Each change of a key (set, replaced, removed; not a model change) is emailed, after the answer, to each of
  the space's joined admins with a verified address, and an unshared My Work's to its owner. **A Space's AI Key Was
  Changed**: the space, what changed, the provider, who did it and when (in the
  reader's own time zone, named), and "If this wasn't you, remove the key in
  Settings and revoke it with the provider". No email holds any part of a key, its hint included. These are account
  messages: they cannot be turned off.
- A key that goes because the person who added it left, was removed or closed their account is emailed the same way,
  once, to the admins who remain: the space, the company, who had added it, and that AI there is built-in AI until an
  admin adds another key (`aiKeyLeavingStep`).
- Writes are limited to 10 a minute per account and 10 a minute per network range across accounts
  (`AI_KEY_WRITE_LIMITER`), since each save calls a provider: saving is no way to test a list of stolen keys. A body
  over 4 KB is refused unread (`413 too_large`).

## How an app's server gets the key

`POST /internal/ai-key` on the accounts Worker, through the app's `ACCOUNTS` service binding only
(`aiKeyFor` in `@liveworkspace/auth-client`):

- **Reachable only over a service binding.** The path is outside every route the accounts Worker has on the zone
  (`/api/auth/*`, `/api/account/*`, the discovery documents), so no request from the internet reaches it, and outside
  every prefix an app's router forwards there. A request that carries a visitor's address anyway (`CF-Connecting-IP`,
  which Cloudflare sets on every request from the internet, or a router's `X-Liveworkspace-Proxy` or
  `X-Liveworkspace-Client-IP`) is refused with a plain `404`, as is any method but `POST`. `aiKeyFor` never falls back
  to a public route: with no binding it answers that there is no key service.
- **The caller proves the app.** Its client credentials (`Authorization: Basic`), checked as every internal call's are.
- **The caller proves the person.** The body's `token` is the person's own access token, the one the app's API was
  sent; accounts introspects it itself, and it must be live, an account's (never a guest's), and minted for this very
  client. So an app can only get the key of the person whose request it is serving. There is no way to ask for a key
  by account or team id alone.
- **A space's key only for a member.** `teamId` names the item's space, a team's id or `my_<account id>`; accounts
  reads the person's membership itself, now. Someone's own My Work not converted yet needs no membership row. Anyone else who is not a
  joined member is answered `{ source: null }`, so the included AI answers.
- **No space, no key.** A request with no `teamId` is answered `{ source: null }`: accounts never guesses a space, and
  never answers a personal key.
- **A key only to an app that calls a model.** `want: 'key'` is answered only to the apps listed in
  `AI_KEY_READERS` (every product: livediagram, liveplanner, livedocuments, livedesign, livehuddle,
  liveknowledge, livesites and livepeople, since [Every AI feature honours the choice](#every-ai-feature-honours-the-choice); an app that
  adopts the key is added in the same change), else `403 not_a_key_reader`. livepeople sends
  a person's records only when someone presses for a draft
  ([AI Help](../../../../livepeople/docs/specs/014-ai/ai-help.md)). Every registered app may ask `which`.
- **No AI first.** A person with No AI on is answered `403 ai_off` for either `want`, before the master secret is
  checked, so it holds on a deployment that keeps no keys too; `aiKeyFor` reads it as `off`.
- **`want`**: `key` answers `{ source: 'team', provider, model, key }` (`team` for any space, the person's own included); `which` answers the same without
  `key` (for a settings view saying which applies); none applies: `{ source: null }`. A key that will not open
  answers `409 ai_key_unreadable` `{ source }`, so the app says so rather than quietly using another.
- **Limited** to 120 calls a minute per account for each of `key` and `which`, counted apart (`AI_KEY_LIMITER`),
  `429 rate_limited`, so a page reading which key applies never uses up the calls a model needs.
- **An answer saying `source: 'account'`** comes only from an accounts Worker older than space keys. `aiKeyFor` reads it as
  no key (`none`), so a personal key is never used while one Worker is deployed before another.
- **Not cached.** Every answer is `no-store`. The app holds the plain key in the one request's memory and drops it
  when the call ends: never in KV, a Durable Object's storage, a module global, a log or telemetry. A key removed or
  replaced stops being answered at once, so it stops working at the next call.

Unset `AI_KEY_SECRET`, the door answers `503 ai_keys_unavailable`, which `aiKeyFor` reads as no key (`none`): a
deployment that keeps no keys has none to apply, and Settings already says "Built-in AI still works". An app that cannot get an answer (accounts down,
slow, rate limited) for a signed-in person refuses the call in words ("This space's AI settings couldn't be reached just
now"), never sending the person's words to built-in AI on a guess; an app with no accounts to ask (self-hosted) has
no shared keys.

## No AI

Owner, 2026-12-12: "I want a work item that allows a user to not use any AI. We should offer this on the Choose your
AI welcome screen under your own key. When a user sets this setting on their account, they never see the AI features
like Describe, Ask AI etc in any App. They can then turn the setting off again to get it back". No AI is the person's own choice to have no AI at all, whatever key a space has.

- **Where it is set.** Settings › AI's AI for You ([Settings](#settings)), and the welcome's Your AI step, where
  it is an option beside built-in AI and a key, with its own item in the picture ([onboarding.md](onboarding.md)).
- **Where it is kept.** On the account, as `noAi: true` in its `all` settings row (`NO_AI_KEY`,
  `@liveworkspace/settings`), the store every app already reads, so it needs no table or column of its own. Turning
  it off takes the key out. Only `PUT /api/account/ai-off` writes it: any other settings write that names it is
  refused (`400 reserved_setting_key`, `RESERVED_ALL_KEYS`), and no editor holds it among its preferences, so no tool,
  agent or stale page turns AI back on. Reset All Settings keeps it, as it keeps the usage events choice
  (`RESET_KEEPS`). Closing the account deletes it with its settings.
- **Every app hides every AI feature.** One flag in the page, `useAiEnabled()` (`@liveworkspace/settings-ui/ai-enabled`),
  drives every AI entry point in every app: Ask AI in the footer's Tools and in Search, Describe a Plan, Describe a
  Form, Describe a Rule and the Automations AI actions, Describe a Page, the AI text tools, Draw with AI, the photo
  reader, the model AI, liveknowledge's Ask, Draft a Page, Describe to Set Up, Describe the Structure and its courses' Draft for Me, and their
  menu items, buttons, shortcuts and AI-only empty states. Each app's spec names its own. An editor starts the flag
  for a signed-in person as it opens (`useAiSourceScope`), and liveworkspace.app's Explorer Search does for its Ask AI
  mode.
- **Turning it off brings everything back at once.** The flag reads `GET /api/account/ai-off` as the page starts,
  again each time Settings › AI or the welcome changes something on the page (`liveworkspace:ai-key-changed`), and
  again when the page comes back into view (a focus or a return to the tab, at most once in two seconds), so a change
  made in one app applies in every other open app as soon as it is looked at, with no reload. The last answer is kept
  in the browser (`liveworkspace:ai-off`, a boolean), so a reload with No AI on never flashes the AI features. A
  guest, a signed-out page and a self-hosted editor have no account choice: AI is on.
- **Refused, not just hidden.** No model runs for a person with No AI on, on a key or on built-in AI, whichever way
  they ask. A request in person: the internal door answers `403 ai_off` ([How an app's server gets the
  key](#how-an-apps-server-gets-the-key)). An API token, a workbench session, an assistant over MCP or the CLI: the
  app's server asks `POST /api/account/internal/ai-off { owner }` (`aiOffFor`) with its client credentials for the
  account it has verified; accounts that cannot answer refuse in words, as for a key. Picking built-in AI in Ask's
  Answer With still asks (`builtInUnlessOff`), and a knowledgebase's own key does not skip it. Every AI route
  answers `403 { error: 'ai_off', message }`, "AI is turned off for your account. Turn it back on in Settings ›
  AI.", with nothing run or spent.
- **Theirs alone.** One person's No AI hides AI only for them, never for the people they share an item with or for
  their team; their teammates' AI answers and drafts in a shared item stay. Work no person's request is behind (an
  Automation's AI steps, liveknowledge's conflict check) is the item's, and runs as before; a No AI person is not
  offered AI actions when building a rule.

### No AI for a team or an organisation

Owner, 2026-12-13: a team's admins, and an organisation's admins for all of its teams, can turn AI off in that work,
beside each person's own No AI. A company that keeps AI off its shared work sets it once.

- **Where it is set.** A team's admins: Settings › AI, on the team's row under Keys by Space, the **AI in This
  Space** switch (on by default). An organisation's admins: the organisation page's menu, **AI in Teams**, a
  dialog with one switch, **AI in This Organisation's Teams**, covering every team in it, now and as teams join. With
  the organisation's switch off, each of its teams' rows says "Its organisation turned AI off" and its own switch
  can't be turned on.
- **Where it is kept.** `team.noAi` and `organisation.noAi` (0 or 1, 0 by default), written only by
  `PUT /api/account/teams/:id/ai-off { off }` (the team's admins: `403 admin_only`; not a joined member `404 not_found`) and `PUT /api/account/organisations/:id/ai-off { off }` (its admins). A team's change goes to the team's audit log as `team_ai_off_changed` (`{ off }`); an organisation's to the
  organisation's audit log (organisations.md "AI in Teams").
- **What it covers.** Only the team's work: an item in the team, for every member and guest in it. AI in it is off
  while the team's switch or its organisation's is off. A person's own space has the switch as any space does; a My Work not converted yet has none, shared or not: No AI is its owner's own choice. A
  person's No AI still turns AI off everywhere for them.
- **Hidden and refused, as a person's.** An editor opening a team's item reads the flag for that team
  (`GET /api/account/ai-off?team=<id>`, `{ off, by }`, `by` one of `'account' | 'team' | 'organisation'`, null when on),
  and every AI entry point hides as it does for a person's No AI. The key door answers a request with that `teamId`
  `403 { error: 'ai_off', by }`, so no model runs on a key or built-in AI; `POST /api/account/internal/ai-off` takes
  `teamId` beside `owner` for an API token, workbench session, MCP or CLI. Every AI run with a person's request
  behind it (an Automation's AI drafting) asks with that person and the `teamId`; a run with none
  (liveknowledge's conflict check, `teamAiOffFor`) asks with the `teamId` alone, and an answer that does not come
  counts as off. The refusal names who turned it off: "AI is turned off in this team's work by its admins." or "… by its
  organisation's admins."
- **What a member sees.** Settings › AI's team row: "AI is off in this team's work. Only its admins can change it."
  (or "Its organisation turned AI off in its teams.").

## Sealing

- **AES-256-GCM**, under a key derived for each record with **HKDF-SHA-256** from the master secret
  (`AI_KEY_SECRET`), a fresh random salt per record, and the record's owner and provider, so no two records share a
  key and a key derived for one record opens no other.
- **Bound to its row.** The owner (`account:<id>` or `team:<id>`), the provider and the key version are the
  ciphertext's additional data: a sealed key copied to another account's or team's row, or relabelled to the other
  provider, does not open.
- **A key version on each record**, so the master secret can be rotated. `AI_KEY_SECRET` is `<version>:<secret>`
  (a bare secret is version 1), and `AI_KEY_SECRET_PREVIOUS` holds the one before while a rotation runs. A secret
  under 32 characters is refused (every route fails closed), and a previous secret with the current version is
  ignored; each is said once in the log, never with the secret.

### Rotating the master secret

1. `wrangler secret put AI_KEY_SECRET_PREVIOUS` with the current value of `AI_KEY_SECRET`, as it is (with its
   version). Nothing changes: every record still opens under the current secret.
2. `wrangler secret put AI_KEY_SECRET` with `<n+1>:<openssl rand -hex 32>`. New keys are sealed under it; a record of
   version n opens under the previous secret.
3. The 15-minute cron re-seals every record of the previous version under the current one, 50 a run, and logs how
   many of any older version are left (`[ai-keys] resealed`). A record that will not open under either is left, and counted.
4. Once the log says none are left, `wrangler secret delete AI_KEY_SECRET_PREVIOUS`.

Losing the secret makes every stored key unreadable: each person and team saves theirs again. Nothing else breaks.

## Moving a personal key

Every 15 minutes, in the cron that re-seals keys, each `account` row left from when a person could hold a key of their
own is opened and sealed again as their own space's, `my_<account id>` (`moveAccountKeys`), with its provider, model, hint and date. A sealed
key names its owner, so only the Worker can move it, never a migration.

- Saving the new row and removing the old one are one batch, and both happen only if the old row is still the one that was
  read. Run twice, or at once, it changes nothing the second time.
- That space already has a key: that one is kept and the old row is deleted.
- One that will not open stays where it is, unused, and is counted. Nothing hands it out: no door reads an `account` row.
- Logged as `[ai-keys] moved { moved, dropped, unreadable }`, never a key.

## Deletion and export

- **Closing an account** deletes its own space's key, whoever added it, where that space ends with the account (one with
  others in it goes on, and so does a key somebody else added there), in the same steps as its settings ([Closing an
  account](accounts.md#closing-an-account) step 2), and every other space's key the account added.
- **Deleting a team** (and the last member leaving, and a team closing with the account that ran it alone) deletes the
  team's key in the same batch.
- **Leaving or being removed** from a space ends the person's use of its key at once (above). A key the person added
  goes with them, in the same batch, written to the audit log as removed, and the remaining admins are emailed
  ([When people join and leave](#when-people-join-and-leave)). So does one an organisation's admin added to a team they
  never joined, when they stop being its admin. A key another admin added stays.
- **While the provider is asked about a new key**, the team may be deleted, its admin removed or made a member, or the
  account closed: the write checks again that the person may set it, and a key that may no longer be set is not kept,
  logged or emailed about.
- **Download Your Data** never includes a key, sealed or not, nor its hint ([data-export.md](data-export.md)).

## Never readable

No route, internal or public, returns a key to a browser. No log line, telemetry event, error message or email holds
one: a provider's own error body is never passed on (each failure is one of a few kinds, told in fixed words), the
sealed form is never logged, and the request bodies that carry a key are never logged. Tests search every answer,
log line, error and email the code paths make for a planted key.

## In the apps

### Every AI feature honours the choice

Owner, 2026-11-22: every AI touchpoint tells the person whether it uses built-in AI or a key, and takes them to
Settings on the AI category. So every model call an app makes for a
person follows [Which key is used where](#which-key-is-used-where), and says which AI it runs on.

- **Who has a key to use.** A request a signed-in person makes in person (their account's access token, sent as the
  bearer). An API token, a workbench session, a guest and a link visitor have no key: their calls run on built-in
  AI. So does work no person's request is behind (an Automation's AI steps, liveknowledge's conflict check), as
  above.
- **One door.** The app's server asks accounts `want: 'key'` (`aiKeyFor`) with the person's token and the item's
  space (none before an item exists, as for Describe a Plan, so built-in AI), then hands `@liveworkspace/ai`'s `ownKeyOf` the answer:
  a key makes the call on the provider's own API through `callModel` (its address checked where it leaves,
  `providerFetch`), anything else runs on built-in AI. Accounts could not answer: the call is refused in words, as
  above. A key that is set but does not open: refused, `ai_key_unreadable`.
- **Built-in AI's allowances are built-in AI's.** Daily caps and counts (Describe a Plan's and Describe a Form's
  drafts a day, an item's AI asks a day, livediagram's photo reader's daily budget) are spent only by a call on
  built-in AI. A call on a key counts toward none of them; the per-network rate limits that keep a server up still
  apply. With Pro on, where AI credits pay, the credits are the limit and these caps only abuse ceilings
  ([subscription.md](../019-subscription/subscription.md) "Credits first, ceilings behind").
- **Room to think.** A call on a key may write at least `KEYED_MIN_TOKENS` (4,000 tokens), whatever smaller ceiling the
  feature sets for built-in AI: the providers' models think first, and the thinking counts against the ceiling. The
  key's owner pays for what is written, not for the ceiling.
- **A key that fails says so.** A call on a key the provider refuses (`bad-key`, `no-credit`,
  `model-unavailable`), whose model can't read the picture it was sent (`no-pictures`: "The chosen model cannot read
  pictures. Choose another in Settings.") or that will not open is answered `ai_key_failed` with `aiKey: { source, provider, kind }`
  and the kind's fixed words, never the provider's. It never falls back to built-in AI. Other failures on a key (busy,
  rate limited, declined) are said in the same fixed words and change nothing on the line.

### The source line (AiSource)

One shared component, `AiSource` (`@liveworkspace/settings-ui/ai-source`), drawn under the field of every AI feature:
Describe a Plan, Describe a Form, Describe a Rule, the AI steps, livediagram's photo reader, livedocuments' Describe a
Page, liveplanner's Add from Photo and liveknowledge's Ask, Describe to Set Up and Describe the Structure.

- **Built-in AI**: a small sparkle mark, "Built-in AI", and the feature's own allowance as its quiet second line
  ("Plans and forms share 20 drafts a day").
- **This Space's Key** (or **This Knowledgebase's Key**): a mark in the provider's tone, the provider and model
  ("Anthropic · Claude Sonnet 5.5"), never any part of the key, its hint included. "No daily limits" as the second line.
- **Key Needs Attention**: a warning mark and the failure's fixed words ("Claude did not accept the API key"), with
  **Fix Key**. It shows after a call answered `ai_key_failed`, until the next answer or a change of key. The words are
  drawn once, on the line: the dialog's own refusal callout stays out of sight then, still read out as an alert.
- **Its action**, a quiet text button with a pointer cursor and a tooltip: **Setup Key** on built-in AI,
  **Change** on a key. It opens the Settings panel on the AI category over the open dialog, which stays open
  underneath with what was typed. Escape closes Settings first.
- **Who gets the action.** Anyone who can use the feature sees the line. The action is only for someone who can
  change what applies: the space's admins (a member sees "Only this space's admins can change it."); for a
  knowledgebase's own key, its Editors (opening its AI Settings). A guest sees no line: the features are for signed-in
  people.
- **Closing Settings re-reads it, with no reload.** Settings › AI announces each change it makes
  (`liveworkspace:ai-key-changed`, carrying no key), and every mounted line reads `GET /api/account/ai-key` again; the
  next request follows the new answer by itself, since the server asks accounts on every call.
- **Which line applies** is worked out in the page from the same `GET /api/account/ai-key` Settings reads: the item's
  space's key for someone in it, else built-in AI. With no item (Describe a Plan) it is built-in AI. liveknowledge reads its own `GET ai` instead, which knows the knowledgebase's key; it can't say who runs a space, so on built-in AI anyone signed in may open Settings from it, and on a space's key only a My Work's owner.
- **Telemetry.** `UI Opened AiSourceSettings` when the action opens Settings, and `UI Added AiSourceKey` when a line
  that opened Settings turns from built-in AI to a key. Neither carries a provider, model or key.

### Each app

- **liveknowledge**: Ask, Draft a Page and Describe to Set Up follow the order above (its own knowledgebase key, the
  key of the space it is in, built-in AI); its background conflict check uses the knowledgebase's key or
  built-in AI only. AI Settings and Ask's Answer With say which is in use and link to the shared setting
  ([search-and-ask.md](../../../../liveknowledge/docs/specs/030-knowledgebase/search-and-ask.md#which-key-answers)).
- **liveplanner**: Describe a Plan, Describe a Form and Describe a Rule
  ([describe-a-plan.md](../../../../liveplanner/docs/specs/026-plan/describe-a-plan.md#which-ai-drafts-it)), and Add
  from Photo, whose read sends a photo on Ask's rules and day
  ([card-from-photo.md](../../../../liveplanner/docs/specs/026-plan/card-from-photo.md#which-ai-reads-it); built-in AI
  reads it as [ask.md "Built-in AI reads pictures"](../020-ask/ask.md#built-in-ai-reads-pictures) says).
- **Every app's Automations**: Describe a Rule runs on the item's space's key; the AI steps run on built-in AI
  ([automations.md](../018-automations/automations.md#ai)).
- **Every app but liveknowledge**: Ask AI in the footer's Tools ([ask.md](../020-ask/ask.md)), whose source line is the
  AI pill in its field: which AI the next question runs on, and Answer With to switch between built-in AI and the key.
- **livedocuments**: Describe a Page, on Ask's rules and day
  ([describe-a-page.md](../../../../livedocuments/docs/specs/007-editor/describe-a-page.md#which-ai-makes-it)).
- **livediagram**: the photo reader, which sends the diagram so its space's key applies ([note-reader.md](../../../../livediagram/docs/specs/021-event-storming/note-reader.md#which-ai-reads-the-notes)), Send to Knowledge Base's summary ([send-to-knowledge.md](../004-index/send-to-knowledge.md#the-summary)), and Draw with AI, on Ask's rules and day ([ai-drawing.md](../../../../livediagram/docs/specs/024-agents/ai-drawing.md#which-ai-draws-it-and-what-it-costs)).
  Its way in is [Build with AI](../../../../livediagram/docs/specs/019-marketing/build-with-ai.md#a-spaces-own-ai-key).

## What it costs

One extra service-binding call per model call, on the app's server, never on a page load: the client check (kept per
isolate for five minutes), the token's introspection, one rate-limit count, one read of the person's No AI, one
indexed read of the space's key row with the membership in the same query, one read of a team's No AI (none for a My
Work), and one HKDF and AES-GCM open. With no space, the No AI read alone. Settings reads the category's state in one call per open
of it: their own space's key and their spaces with their keys, one query each.
