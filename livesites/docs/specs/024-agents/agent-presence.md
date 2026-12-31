# Agent presence

**Status: built.** The comment endpoints and their listing, comment token ids, agent presence in the api, the room
and the editor, and the CLI's `comment`, `presence`, `wait` and `watch`.

An agent acts as the person whose token it holds. People see its work and its comments as that person's, and its
presence as that person's agent, and comments are how people and agents talk on the canvas when nobody is chatting.

## Attribution

- An agent's changesets and comments carry the name and colour of the token's owner, and its presence the owner's
  colour and the name "{owner}'s Agent". In the editor, though, an agent's change is named as
  the agent, as its presence is: its reveal's name tag and its toast read "Webber's Agent changed 3 elements", so a
  change Webber's agent made through Webber's own token never reads as Webber's own on his screen.
- The token id is recorded on every changeset and comment for the audit trail (logs, `changeset ls`, revoking a
  token), and never shown as a name.

## Presence

- An agent at work appears in the tab's presence stack as an avatar of its own, named "{owner}'s Agent" ("Webber's
  Agent"), in its owner's colour and wearing the agent mark instead of initials, with an optional status line
  ("adding payment service"). Everyone on the site sees it, its owner included: when the owner also has the tab
  open, the stack shows the owner and their agent side by side.
- The status line shows in the avatar's hover card, its row in the Collaborators modal and its accessible name, never
  as text in the tab pill. Without one, the hover card and the row say "Working on this tab". The hover card and the
  row carry an "Agent" badge before the agent's level.
- An agent shows on one tab only: the last it read, changed or set presence on. Reading or changing another tab
  moves it there.
- It stays for a few minutes after it last read or changed the tab (`AGENT_PRESENCE_ACTIVITY_TTL_MS`), then leaves.
- Two tokens of one owner on one tab show as one avatar, with the status set last.
- A personal site's stack, otherwise hidden, shows while its owner's agent is present.
- The Collaborators modal lists an agent under its tab with its status line, offers no Follow, and leaves it out of
  the people count.
- The room recognises the owner's own sessions by a per-design tag derived from the owner id, held inside the room
  and never sent to a socket, so no owner id reaches the room.
- **Every changeset** applied or reverted with a token refreshes that token's presence on that tab for
  `AGENT_PRESENCE_ACTIVITY_TTL_MS`. A dry run or a refused changeset refreshes nothing.
- **Every read** of a tab with a token (`GET /api/sites/:id/tabs/:tabId`, any view, as the MCP and the CLI read a
  tab) refreshes it the same way, at most once per agent, design and tab every `AGENT_PRESENCE_STAMP_MS`: a read
  inside that window, on the tab the agent already shows on, writes nothing. A session's read refreshes nothing.
- An agent may set presence explicitly: `PUT /api/sites/:id/tabs/:tabId/presence` with `status` (up to 80
  characters), `focus` (up to 20 element ids, sent to everyone in the room; the editor draws nothing for it, as a site has no drawn elements) and `ttl` (up to
  `AGENT_PRESENCE_MAX_TTL_MS`). `DELETE` on the same path clears it. The agent holds no socket.
- The room keeps agent presence entries beside people's and expires them on their ttl. An agent's presence never
  holds an element, and never counts in a session's head count.
- A session a tab-scoped share link confines to one tab is sent only the agents on that tab: an agent's status line and focus say what is happening on a tab it cannot read ([Tab-scoped share links](../013-workspace/tab-scoped-share-links.md); `tabScope` in `@liveworkspace/api-kit/room-roster`).

## Comments

- An agent comments through the comment endpoints; the comment's author is the token's owner.
- **No comment is stored without a name.** A name that is missing or only spaces is no name. A comment added
  through these endpoints is by the writer's profile name, else **Anonymous**; one posted in the live room is by
  the name on their cursor, else Anonymous; one that first arrives with a tab's save is by the saver's profile
  name, else the name it was posted under, else Anonymous.
- **The Inbox** ([Inbox reading "AI comments"](../../../../liveworkspace/docs/specs/004-index/inbox-reading.md#ai-comments)).
  An agent's comment is also stamped `agent`, the assistant's name (`itemAgentOf`: the MCP's client name, else the
  token's name, else its door), public like `ai`. It makes no Inbox entry unless the body asks for one:
  `needsResponse: true` on an add or a reply, kept only on an agent's
  comment, lists the thread in the Inbox of the people it reaches as **Needs your response** until a person writes
  in it. A person's comment never carries either.
- The comment endpoints gain **reply**, **resolve** and **reopen** (today only add and delete exist), each relayed to
  the room as an `el-delta` like add. Agents and people use the same endpoints.
- A thread holds at most 500 comments. An add or a reply to a full thread answers 409 `thread_full` and writes,
  relays and emails nothing, so no caller is told a comment was posted that nobody stored.
- An editor that may comment but not edit resolves and reopens through these endpoints, as it adds; an editor that
  may edit keeps the room and its save.
- `GET /api/sites/:id/comments?status=open|resolved|all` lists threads across tabs with their element's ref and
  label, so an agent can read the conversation without reading the tab. It is not capped: it reads one tab at a
  time.
- A share link to one tab lists that tab's threads alone: an empty list when it has none, never a refusal, and the
  same answer whatever the other tabs hold. A tab the link does not cover answers 404, as one that does not exist.
- Agents cannot be mentioned. An agent that answers comments reads new ones as they arrive ([CLI](../015-api/cli.md)
  `wait --for comment`) or on its next read.
- **Generated by AI.** Every comment an API token writes (the MCP, the CLI, a script) is stamped `ai: true` by the
  comment endpoints, never taken from a request. It is public like the author's name, so it survives every redaction
  and reaches the room with the comment; the editor shows a **Generated by AI** mark above it and the owner's
  new-comment email says so. A whole-tab save keeps a stored comment's mark as stored and drops one a client puts on
  a new comment, as it does the token id.
- **Edit and delete own.** `PUT .../tabs/:tabId/comments/:commentId` with `{ text }` changes the text of the caller's
  own comment (its author id is the caller's) and stamps `editedAt`, relayed as a `comment-edit` delta. An API token
  edits and deletes only comments marked `ai`: a comment its person wrote by hand is refused 403, so an assistant
  never rewrites or removes a person's words, even its own person's.
  The new text takes up to 5,000 characters (`COMMENT_MAX_TEXT`, the room's own bound on a comment), not the add
  route's 2,000, so a long comment posted in the room can still be edited.
- **The MCP's thread tools** ([MCP server](../015-api/mcp-server.md) "Comment threads"): `list_threads` and
  `change_threads` work these endpoints by element ref, declared once for every product
  (`@liveworkspace/agent-verbs/mcp/thread-tools`). Bursts are bounded by the per-token write limiter every token
  write meets and the owner's new-comment email, which goes at most once per site per 15 minutes.

## What a token may do

What an agent may do follows its token ([Public API and API tokens](../015-api/public-api-and-tokens.md)), through
the same gates as its owner, on the index's grant: reading needs read access; comments and taking part need the
participation gate (`gateParticipate`), presence too; changesets need the edit gate (`gateEdit`). A **read-only**
token reads and writes nothing (`403 read_only_token` on every write, `apps/api/src/index.ts`), comments and presence
included. Tokens carry no share level ([Share roles](../013-workspace/share-roles.md#outside-the-levels)).

`gateParticipate` is the Participant check of [share roles](../013-workspace/share-roles.md): a token whose grant is
a Viewer's sets and clears no presence (403), however its own level reads, since a status line is
put in front of everyone in the room. A read-only token is refused every write at the choke point.

## Limits

| Constant                         | Value  | Why                                                                        |
| -------------------------------- | ------ | -------------------------------------------------------------------------- |
| `AGENT_PRESENCE_TTL_MS`          | 30000  | An explicit set's default: outlasts the gap between an agent's commands    |
| `AGENT_PRESENCE_MAX_TTL_MS`      | 120000 | An agent that sets presence and stops refreshing leaves within two minutes |
| `AGENT_PRESENCE_ACTIVITY_TTL_MS` | 180000 | An agent stays a few minutes after it last read or changed the tab         |
| `AGENT_PRESENCE_STAMP_MS`        | 30000  | A burst of reads costs one room write per agent and tab                    |

## Observability

Logs `[agent-presence] set`, `[agent-presence] cleared`, `[agent-presence] expired` with the site, tab and token
id. Telemetry: category `Agent`, action `Present`, type the front door, counted once when a `PUT` creates an entry.
