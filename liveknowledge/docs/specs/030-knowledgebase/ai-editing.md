# AI Editing

Owner, 2026-11-23 (Work Tracker 1394): "please set a knowledgebase setting where MCP / AI Can Suggest Edits (current
default), MCP / AI Can Update Pages (when not verified), MCP / AI Can Update Pages at any time. Add the option to the
knowledgebase context menu and make it open a modal to choose, make it look amazing. Make sure the MCP knows what the
setting is." Then: for the third level, an option shown only when it is chosen, off by default, that takes a page's
verification away when an agent rewrites it.

Owner, 2026-11-30 (Work Tracker 1542): "thats confusing, the KB setting should take precedence, perhaps we don't need
the setting per agent?" Then: build it. AI Editing is the one control: there is no per-agent Allow Writing.

Owner, 2026-12-09 (Work Tracker 1657): a person who asks their agent by voice to turn AI Editing on should not have to
open the settings themselves: "it's quite important that people can talk and ask it to be done." So an Editor's own
connection may change it, on that person's request, within that person's rights, and every change is in History.

Status: **built, not yet verified on a deployed Worker** ([blueprint](blueprints/ai-editing.md)). Details marked
"(decided)" were decided by the builder and stand until the owner overturns them.

## What it is

**AI Editing** is one setting of the knowledgebase, beside its Review Period: how far an agent (any write made with an
API token: the MCP server's tools, the CLI and the api called with a token, [Verification](verification.md) "Made by
a person or an agent") may change pages itself rather than suggest the change for a person to accept.

| Level                            | Stored       | One line in the UI                                                                        |
| -------------------------------- | ------------ | ----------------------------------------------------------------------------------------- |
| **Suggest Edits Only** (default) | `suggest`    | Agents suggest changes for a person to accept. No page changes until someone accepts it.  |
| **Edit Unverified Pages**        | `unverified` | Agents rewrite pages nobody has verified. Verified and Review Due pages take suggestions. |
| **Edit Any Page**                | `any`        | Agents rewrite any page, verified ones too. Every change is marked AI Edited.             |

Under **Edit Any Page** one option more, shown only while that level is chosen: **Remove Verification When AI Edits**
("A verified page an agent rewrites goes back to Not Verified, for a person to check and verify again."), off by
default. Off, an agent's rewrite keeps the tick as a person's save does ([Verification](verification.md) "States":
writing on a verified page does not clear the tick, and a large change adds "Changed since verified").

- **The default is Suggest Edits Only**, as the owner named it. A knowledgebase that never chose stores nothing.
- **This setting alone decides what agents may change** (owner 2026-11-30), bounded only by the role of the person a
  connection acts for ([Knowledgebase for agents](../024-agents/knowledgebase-for-agents.md) "Share roles"): an
  Editor's connection changes pages as far as the level allows; a Participant's suggests, makes and moves drafts,
  whatever the level; a Viewer's, and any read-only connection, only reads. Nothing is granted per agent: every
  Editor's connection to a knowledgebase reaches the same level.
- **Connections that only suggested before (decided):** an Editor's connection that was never allowed to write under
  the old per-agent grant now writes as far as the level allows, on a knowledgebase set to Edit Unverified Pages or
  Edit Any Page. That is the point of the change; a knowledgebase on Suggest Edits Only (the default) sees no
  difference. The old grants stay in the knowledgebase's room unread (`agent_grants`), so no stored data moves.

## What each level lets an agent do

| An Editor's agent's write                                          | Suggest Edits Only | Edit Unverified Pages | Edit Any Page |
| ------------------------------------------------------------------ | ------------------ | --------------------- | ------------- |
| `write_page`: a Never Verified page's writing                      | refused            | yes                   | yes           |
| `write_page`: a Verified or Review Due page's writing              | refused            | refused               | yes           |
| `write_page`: a cover alone, the Pages route, a changeset          | refused            | yes                   | yes           |
| A version restore by a token                                       | refused            | Never Verified only   | yes           |
| `suggest_edit`, `create_page`, `move_page`, comments, `report_gap` | by role            | by role               | by role       |
| `label_page`, `change_labels`, `write_page` with `labels` alone    | by role            | by role               | by role       |

A Participant's, a Viewer's or a read-only connection never writes a page at any level (`403`, in words naming who it
acts for, never a scope).

- **Refused** is 409 with a code naming the setting and a message saying to use `suggest_edit`:
  - `ai_editing_suggest_only`: "This knowledgebase's AI Editing setting is Suggest Edits Only, so agents do not
    change pages directly. Suggest the change instead with suggest_edit, for a person to accept."
  - `page_verified` and `page_review_due` under Edit Unverified Pages, as before, their messages now naming the
    setting: "This page is verified, and this knowledgebase's AI Editing setting is Edit Unverified Pages, so an agent
    does not rewrite it. Suggest the change instead with suggest_edit, for a person to accept." A page verified before
    verification was turned off keeps its own words ("A person verified this page before verification was turned
    off..."), with the setting named.
- **Moving and making pages stay by role (decided):** they change no page's writing. `create_page` makes a page that
  is never verified, `move_page` changes where a page stands, and both keep the role's rules (a Participant's
  connection moves a page whose subtree is all Never Verified, an Editor's any page: [Knowledgebase for agents](../024-agents/knowledgebase-for-agents.md#moving-pages-with-the-suggest-scope)).
- **Labelling pages stays by role (owner decision 2026-12-11, Work Tracker 1679):** a label is how a page is found,
  not what it says, so an agent makes labels and puts them on pages at every level, as a person does ([Knowledgebase
  for agents](../024-agents/knowledgebase-for-agents.md#labels-for-agents)).
- **Under Edit Any Page an agent's write is still an agent's:** it stamps the page AI Edited ("Made by a person or an
  agent"), counts as an applied change, and is held by a person's paragraph as any write is. It never Verifies, never
  accepts or dismisses a suggestion and never approves (`needs_a_person` stays).
- **Remove Verification When AI Edits**, on, under Edit Any Page: an agent's write of a Verified or Review Due page's
  writing (`write_page` with Markdown, or a version restore) clears its verification once the write is stored, as the
  rule step **Clear Verification** does ([Automations](../013-workspace/automations.md) "Steps of its own"):
  `verifiedAt` and `verifiedBy` go, the owner stays, and the page reads Never Verified ("Not Verified" in Page Health,
  "Verify once it's right.") on every open editor at once (the fields' `tab-meta` patch). A cover alone, a page never
  verified, a refused or held write, and a person's own save never clear it. Under a Review Period of Never the
  stored mark is cleared the same way, so the page is not shown Verified when a period is set again. The page's
  History keeps the agent's version as every write does; no separate History row is written for the mark (the
  version history records writing, not trust).
- **A changeset** (the Pages-for-agents element route) and the Pages route's other changes are refused under Suggest
  Edits Only and otherwise keep their rules (decided): they never rewrote a page's writing by article, and the setting
  does not widen them.

## Who sets it

- **An Editor** of the whole knowledgebase ([Knowledgebases and pages](knowledgebases-and-pages.md#share-roles)): in
  person in the dialog, or through their own agent (Work Tracker 1657). A Participant is an Editor minus the
  knowledgebase's settings, and a Viewer only reads.
- **An Editor's agent, when its person asks** (an API token: the MCP's `set_ai_editing`, the CLI's `ai-editing`, the
  api called with the token). The token must act for an Editor of the whole knowledgebase and hold the `write` scope
  (an Editor's full token; [Knowledgebase for agents](../024-agents/knowledgebase-for-agents.md) "Share roles"). It
  sets exactly what its person could set in the dialog, never more: the setting is the knowledgebase's, not the
  agent's, so it widens what every Editor's connection may do there, as the person's own Save would. The tool's
  description says to call it only when the person asks for the change, never to get round a refusal on its own.
- **Refused, with the reason** (403, the code naming who the connection acts for, never a bare "forbidden"):
  - `ai_editing_needs_editor`: the connection acts for a Participant or a Viewer here. "AI Editing is changed by an
    Editor of this knowledgebase. This connection acts for a Participant here, so it cannot change it: ask an Editor."
    (Viewer likewise.)
  - `ai_editing_needs_write`: an Editor's read-only token. "This connection is read-only, so it cannot change AI
    Editing. Connect with a full token (the write scope) to change it, or change it in the app."
  - `needs_a_person`: a workbench session (an editor embedded elsewhere), as before: it is no agent connection.
  - A link confined to one page reaches no knowledgebase setting (404 or 403 as every whole-knowledgebase route).
- **No team-level lock (decided):** a team has no setting that holds AI Editing for its knowledgebases, so none is
  read. Should one come, the agent's change is refused under it with the lock's reason, as the dialog is.
- The api enforces all of it (`PUT knowledge-settings` with `aiEditing` or `aiEditUnverifies`); the menu row is absent
  for everyone but an Editor, so the UI never offers what the api would refuse.
- **A knowledgebase made by an agent** may be made at a level (`create_document`'s `aiEditing` and `aiEditUnverifies`,
  the CLI's `document create --ai-editing`): its maker is its owner, an Editor, so the same rule holds. A read-only
  token makes nothing; a workbench session's create keeps the default.
- **Audited.** Every change of AI Editing, in person or by an agent, and a create that chose a level, is an event in
  the knowledgebase's History (`setting_changed`, [History](../013-workspace/history.md)): "AI Editing Changed", by
  the agent for its person ("Claude for Thomas") when an agent made it, with the level it went to and the one it
  left ("To Edit Any Page, was Suggest Edits Only"). On a team's knowledgebase it is also a row of the team's Audit
  Log ([team-audit-log.md](../../../../liveworkspace/docs/specs/004-index/team-audit-log.md)). The api logs
  `[knowledge] ai editing` with the agent and its door beside the level.
- **At once:** the change is one write of the document's row, so the next `get_context` reads the new level, and the
  next `write_page` meets it: no cache stands between them. Every open editor hears it (`document-meta`).
- A knowledgebase kept Offline has no row: it has no server for an agent to reach. Take Offline keeps its level in
  this browser, and Sync Document carries it back, as the Review Period is.

## The dialog

- **The door:** **AI Editing** in the knowledgebase's menu, after AI Settings ([Knowledgebases and
  pages](knowledgebases-and-pages.md#the-knowledgebases-menu)), with a shield-and-tick icon.
- **The modal** is centred (never at the top), a steady height whatever is chosen, and on a phone a sheet from the
  bottom. The shared hero header ([Dialog hero header](../../../../liveworkspace/docs/specs/004-index/dialog-hero-header.md))
  with its own art: a sparkle, a shield with a tick, and a page rising off the band with a pencil writing on it;
  title **AI Editing**, line "How far agents connected over MCP, the CLI or the API may change pages."
- **Three choice cards**, stacked, each a small purpose-made illustration (a speech bubble with a pencil; a page with
  an empty tick ring and a pencil; a page with a filled tick and a pencil), the level's name, its line, and a radio
  mark. The chosen card wears the brand ring and wash. **Default** rides Suggest Edits Only's name as a quiet pill.
- **Remove Verification When AI Edits** is a switch inside the third card, unfolding under its line only while Edit
  Any Page is chosen; its state is kept while another level is chosen, so choosing Edit Any Page again shows it as
  it was.
- Under the cards one quiet line: "This applies to every connected agent. An agent never does more than its person
  may: a Participant's only suggests, and a Viewer's or a read-only one only reads." and the Help article link.
- **Save** and **Cancel** in the footer: nothing changes until Save, and Save is offered only once something differs.
  A failed save says so in the dialog and keeps the choice.
- **Keyboard and screen readers:** the cards are one radio group (native radios: the arrow keys move between them,
  Space chooses), each named by its level and described by its line; the switch is a `role="switch"` with its state.
  Escape and Cancel close without saving. On a touch screen each card is 56 px tall at least; the switch, Save and
  Cancel are the shared controls, at their own sizes.
- Light and dark alike; the chrome motion budget (the switch's unfold 200 ms, none with reduced motion).

## For agents

- **`get_context`** (and the CLI's `context`) carries `ai_editing` (`suggest`, `unverified` or `any`),
  `ai_edit_unverifies` (true only where Edit Any Page removes the tick) and `ai_editing_allows`: one sentence of what
  this connection may do here, the setting within its person's role ("AI Editing is Edit Unverified Pages: write_page
  rewrites a never-verified page; for a verified or review-due page, use suggest_edit."). Its `scopes` follow the
  role alone (an Editor's full connection holds `write`), so `ai_editing` and `ai_editing_allows` say how far it may
  change pages. The server's instructions and `write_page`'s description say the setting decides how far
  `write_page` reaches and that get_context names it.
- **Answers follow it** (owner 2026-12-07, Work Tracker 1625): `create_page` and `read_page` answer whether
  `write_page` takes the page now (the api's `aiWrite`), and their `next` names `write_page` where it does and
  `suggest_edit` where it does not. Under Edit Unverified Pages and Edit Any Page, a page an agent made or wrote is
  live at once and nothing waits for a person, so no answer tells the agent to say a change needs review; a page's
  verification status is named as such, never as a draft. Under Suggest Edits Only, `suggest_edit`'s answer says the
  suggestion waits for an Editor to accept it.
- **`set_ai_editing`** (MCP, `set_knowledge_ai_editing` on the one MCP) and the CLI's `liveknowledge ai-editing <doc>
<suggest|unverified|any> [--unverifies on|off]` set it, as "Who sets it" says, and answer the level, the switch,
  what it was and `ai_editing_allows` as `get_context` would now say it. `unverifies` is the dialog's switch: it is
  kept while another level is chosen, and is in effect only under `any`. The same level again changes nothing and
  writes no event.
- **The refusals point at it.** `write_page`'s `ai_editing_suggest_only`, `page_verified` and `page_review_due` end
  with "If the person asks you to let agents change pages here, set_ai_editing changes this setting (an Editor's
  connection)." (the CLI says `liveknowledge ai-editing`), so an agent asked to write the front page of a new
  knowledgebase can offer the change instead of sending its person to the settings.

## Telemetry

`UI·Opened·AiEditing` when the dialog opens; on Save, before the write, `UI·Changed·AiEditingSuggest`,
`AiEditingUnverified` or `AiEditingAny` for a new level, and `UI·Toggled·AiEditUnverifiesOn` or `AiEditUnverifiesOff`
for the switch.

## Share roles

| Action                             | Editor | Participant | Viewer |
| ---------------------------------- | ------ | ----------- | ------ |
| See AI Editing (the menu's dialog) | yes    | no          | no     |
| Change AI Editing                  | yes    | no          | no     |
| Their agent changes it (on asking) | yes¹   | no          | no     |

¹ With a token holding the `write` scope; a read-only token never changes it.

Agents read it through `get_context` whatever their role. Only an Editor's connection with `write` changes it.
