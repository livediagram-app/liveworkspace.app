# AI Editing blueprint

Derived from [AI Editing](../ai-editing.md). Implementation detail only; the spec decides.

## Domain and naming

| Spec term                                                  | Identifier                                                                 |
| ---------------------------------------------------------- | -------------------------------------------------------------------------- |
| AI Editing                                                 | `knowledgeSettings.aiEditing: AiEditing` (`@liveknowledge/document`)       |
| Suggest Edits Only / Edit Unverified Pages / Edit Any Page | `'suggest'` / `'unverified'` / `'any'` (`AI_EDITING_LEVELS`)               |
| the default                                                | `DEFAULT_AI_EDITING = 'suggest'`                                           |
| Remove Verification When AI Edits                          | `knowledgeSettings.aiEditUnverifies?: true`                                |
| what a token may do here                                   | `aiWriteReach(level, scopes)` (`@liveknowledge/document`)                  |
| the level's and the switch's words                         | `AI_EDITING_NAMES`, `aiEditingWords(settings)` (`@liveknowledge/document`) |
| the History event                                          | `setting_changed` (`@liveworkspace/index-client`), `setting: 'AI Editing'` |
| the MCP tool / the CLI command                             | `set_ai_editing` (`mcpSetAiEditing`) / `ai-editing` (`aiEditingSet`)       |

## Data and persistence

- Both fields ride `knowledgeSettings` (the document row's `knowledge_settings` JSON, as the Review Period and the
  labels). No schema step: the column exists. `storedKnowledgeSettings` writes `aiEditing` only when it is not the
  default and `aiEditUnverifies` only when true, so a knowledgebase that never chose keeps no row.
- `parseKnowledgeSettings` reads an unknown level as the default and anything but `true` as off. A copy, version,
  snapshot, export, Drive file and an Offline knowledgebase carry the value as they carry the period.
- The room strips `knowledgeSettings` from every socket's metadata (room-api-only-fields.ts), so only the api writes it.

## Interfaces and contracts

- `PUT /api/documents/<id>/knowledge-settings` takes any of `{ reviewEvery?, aiEditing?, aiEditUnverifies? }`, at least
  one. `aiEditing` not a level: 400 `invalid_ai_editing`; `aiEditUnverifies` not a boolean: 400
  `invalid_ai_edit_unverifies`. Either AI field (Work Tracker 1657), in this order: a workbench session, 403
  `needs_a_person`; a token whose person is not an Editor (`grant.personRole !== 'edit'`), 403
  `ai_editing_needs_editor` naming the role; an Editor's token without `write` (`grant.scopes` lacks it), 403
  `ai_editing_needs_write`. The review period alone from a Participant or Viewer: 403 as before. Answers
  `{ knowledgeSettings }`, relays `document-meta` to open editors.
- A change of either AI field writes the row and, in the same batch, one outbox key of kind `setting_changed`
  (`settingChangeStatement`, `@liveworkspace/index-app`) carrying `{ key, setting: 'AI Editing', to, from, actorId,
agent? }` (words from `aiEditingWords`, the agent from `itemAgentOf`); the drain sends it as a `setting_changed`
  app event. A write that changes nothing writes neither.
- `POST /api/documents` keeps `knowledgeSettings.aiEditing` and `aiEditUnverifies` from a person or a token that is
  not read-only (`carriedKnowledgeSettings`), and carries the settings when either the period or the level is valid;
  a workbench session's are dropped. A level other than the default writes a `setting_changed` key (from Suggest
  Edits Only).
- MCP `set_ai_editing { documentId, aiEditing, aiEditUnverifies? }` is one `PUT knowledge-settings`; its answer is
  `{ documentId, ai_editing, ai_edit_unverifies, was, changed, ai_editing_allows, next }` (`aiEditingAnswer`), the
  allows sentence from `aiEditingFieldsOf` with an Editor's scopes (only an Editor's full token gets this far). `create_document` takes `aiEditing` and `aiEditUnverifies` and sends
  them as `knowledgeSettings`. The CLI's `ai-editing` and `document create --ai-editing` send the same.
- `GET .../context` (`KnowledgeAgentContextResponse`) gains `aiEditing` and `aiEditUnverifies`.
- MCP `get_context` and CLI `context` add `ai_editing`, `ai_edit_unverifies`, `ai_editing_allows`.

## Behaviour and state

- `agentWriteRefusal(document, tabId, kind)` (routes/agent-write-gate.ts) replaces `agentRewriteRefusal`:
  - level `suggest`: 409 `ai_editing_suggest_only` for every kind.
  - kind `rewrite` (article write, version restore) on a page whose state is not `never-verified` (worked out with
    `trustState`): under `unverified`, 409 `page_verified` / `page_review_due` with the setting named; under `any`,
    allowed.
  - kind `other` (a cover alone, the Pages route's page changes, a changeset submit or revert): allowed above
    `suggest`.
- After a successful `rewrite` by a token under `any` with `aiEditUnverifies` on, on a page holding `verifiedAt`:
  `clearAiEditedVerification` (knowledge/ai-edit-unverify.ts) saves the fields without `verifiedAt` and `verifiedBy`
  through `savePageFields` (the `tab-meta` relay and the Page Verified triggers' bookkeeping follow). Busy or gone is
  logged, not failed: the write already stood.

## Security and trust

- Only an Editor's connection with `write` sets either field (in person, or its token); a workbench session never.
  The level is the knowledgebase's, so an agent sets no more than its person could in the dialog.
- Every change is in History and, for a team's knowledgebase, its Audit Log, naming the agent and its person.
- No team lock exists to read (decided, ai-editing.md "Who sets it").

## Presentation and UX

- Editor: `knowledgeSettingsStore` holds `aiEditing` and `aiEditUnverifies` per document (`aiEditingOf`), taken from
  the document read, the room's `document-meta` and a save here.
- `components/ai-editing/`: `AiEditingDialog.tsx` (the modal, Save and Cancel, failure callout), `AiEditingChoices.tsx`
  (the radio cards and the switch), `ai-editing-art.tsx` (the hero art and the three card illustrations),
  `ai-editing-open.ts` (the open flag), `ai-editing-words.ts` (the copy). Opened from `useKnowledgebaseMenu` row `aiEditing`, drawn
  by the views' host once opened (dynamic import).
- The panel is a fixed height (`h-[min(42rem,...)]`, a phone sheet `85dvh`), its body scrolls; the switch unfolds with grid rows.

## Accessibility

- One `role="radiogroup"` of native radios labelled by the dialog's title; each radio described by its line. The switch
  is a button with `role="switch"` and `aria-checked`. Focus rings on every control; each card's label is 56 px
  (`pointer-coarse:min-h-14`) under a coarse pointer, the switch and buttons the shared `Switch` and `Button`; reduced
  motion drops the unfold.

## Observability

- `[knowledge] ai editing` on a change (`documentId`, `aiEditing`, `aiEditUnverifies`, `was`, and `agent` and `via`
  for an agent's); `[knowledge] ai editing refused` with `code` on each refusal of the PUT; `[pages-agent] refused`
  with `code` and `level` on each refusal; `[knowledge] ai edit unverified` when a write clears a mark.

## Testing

- api: level x page state x token scope (routes/knowledge-ai-editing.test.ts); unverify on and off on a verified
  page; role tests for the PUT (Editor, Participant, Viewer, an Editor's token).
- document: parse and store round trips; `aiWriteReach`.
- MCP: `get_context` carries the three fields; `set_ai_editing` sends each level and the switch, and says a refusal
  in the api's words; `create_document` sends the level (ai-editing-tool.test.ts, create-tool.test.ts).
- CLI: `ai-editing` for each level and `--unverifies`; `document create --ai-editing`.
- index, index-app and explorer: the `setting_changed` key, its push, its event and its History and Audit Log words.
- editor: the dialog's cards, switch, Save, Cancel and failure (AiEditingDialog.test.tsx); the menu row per role.

## Defaults ledger

See DEFAULTS.md rows "AI Editing".
