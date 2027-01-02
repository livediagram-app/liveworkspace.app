# Comment Mentions

Typing `@` in a comment tags a teammate by name (`@thomas-mcclean`). The
mention shows as a chip in the thread, puts the thread on the teammate's
[Inbox](../013-workspace/inbox.md), and, if their settings allow, emails them.

It is the comment-thread sibling of [Assigned actions](assigned-actions.md): the same
people can be named (the document's team), the same Inbox collects it,
and the same kind of best-effort, server-verified email carries it.

## Who can be mentioned

The **members of the team whose library holds the document**, joined and
invited, except yourself. That is exactly the Assign Action picker's rule
([Assigned actions](assigned-actions.md) §2), for the same reason: a mention should reach someone
who can open the document and read the thread, and a teammate on another team
almost certainly cannot.

"Team" here is whatever space the document is in, a person's own space (the one that was My Work) included: once it is an
ordinary space and somebody else is in it, everyone in it can mention everyone else, its person too
([Who is offered, and who is told](../../../../liveworkspace/docs/specs/003-accounts/own-space.md#who-is-offered-and-who-is-told)).

The editor reads them from `GET /api/teams/<teamId>/members` (the team as liveworkspace keeps it, for a caller
whose token names the team), the same list the Assign Action picker uses.

- In a space **nobody else is in**, or for a **guest**, there is nobody to mention.
  Typing `@` then shows one quiet row, "Mention teammates on a team document",
  and nothing is inserted.
- An **invited** member (no account yet) can be mentioned. They are keyed by
  their membership row, like an invited assignee, and get the email at their
  invite address. The Inbox finds it once they join and the lazy claim
  identifies them.

## Writing a mention

- Typing `@` at the start of the field or after a space opens a **suggestion
  list** above the caret-side of the composer: the teammates whose name or
  handle starts with what follows the `@`, up to six, each with their initials
  disc, name and handle. Invited members carry an "Invited" tag.
- **Arrow Up / Down** move the highlight, **Enter** or **Tab** picks, **Esc**
  closes the list and leaves the text as typed. Clicking a row picks it.
  While the list is open, Enter picks rather than sends.
- Picking replaces the `@query` with the member's **handle** plus a space.
- A **handle** is the member's display name in lower kebab case (`Thomas
McClean` becomes `thomas-mcclean`, accents folded, anything else dropped).
  Two members with the same handle get `-2`, `-3` in list order. A member with
  no usable name falls back to the local part of their email.
- On send, the comment keeps only the mentions whose `@handle` is still in the
  text: deleting the handle deletes the mention.
- The comment popover's composer supports it.

## The data

A comment gains an optional list, `mentions`, alongside its text:

```
CommentMention = { userId: string | null; memberId?: string; name: string; handle: string }
```

- `userId` is the teammate's account id, null for an invited member not yet
  identified; `memberId` is their team membership row id.
- At most **20** mentions per comment; `name` and `handle` at most 100
  characters. The text is unchanged: the handles live in it as typed.

**Trust.** Mentions arrive in the tab blob on autosave, in a room delta, or
in the view-role `POST /comments` body, so the server treats them like the
comment's author fields (`rewriteCommentAuthors`): on a **new** comment the
list is sanitised (shape, caps, string fields only; anything malformed is
dropped); on an **existing** comment it is locked to what was stored, so
nobody can retarget someone else's mention. A forged mention can at worst put
a thread on the named person's Inbox, and that page only ever lists
documents they can already open (the library scoping, [Inbox](../013-workspace/inbox.md) §4).

## Reading a mention

In every thread rendering (the Collaborate panel and the popover) an `@handle` that matches one of the comment's mentions
is drawn as a **chip**: semibold, in the accent, on a soft accent tint. An
`@word` that matches no mention is plain text. The export draws the text as
written.

A web address in a comment is a link beside the chips, by the one rule every app shares
([Links in written text](../../../../liveworkspace/docs/specs/022-interface-design/linked-text.md)). An `@handle` inside
an address is part of the address.

A Viewer reads each mention by its name and handle: another person's `userId` and `memberId` read hidden, so the chip
draws the same. Participants and Editors read the ids ([Share roles](../013-workspace/share-roles.md) "Ids a Viewer
sees", which holds everywhere a comment is read, live frames and copies included).

## The Inbox

The thread index (`collab_threads`) gains `mentioned_ids`: the distinct user
ids and member ids mentioned anywhere in the thread. The Inbox's
thread query includes a thread when the reader is **mentioned** in it, as
well as when they commented or own the document, still scoped to documents they
can open. The thread row carries `mentionsYou`, and its hint reads
**Mentioned you** (it wins over "On your document"). A resolved thread leaves the
page as every thread does.

## The email

A comment in a page's unsaved draft waits for Save ([Reading and editing a
page](../030-knowledgebase/editing.md#who-hears-of-a-comment-or-an-action-and-when)).

The api sends it when the comment is saved, from what it stored, so the editor asks for nothing: a comment
posted through the comment routes (on the canvas) at once, and a canvas comment that reaches
the document with a tab save (or an agent-free changeset) with that save. A save emails only about the comments it
adds that its writer wrote (`tellOfSave` in `apps/api/src/tell-of-save.ts`), never one already stored, and never
a peer's comment that reached the writer live first. An API token's comment emails nobody. Best-effort, in
`waitUntil`: the comment has already persisted, and a failure is swallowed.

The server decides everything that matters:

- The document has a team (`document.team_id`), and the author is a **joined** member of it as liveworkspace keeps the
  team now (`POST /api/account/internal/teams/members`). Otherwise nobody is emailed.
- Each mention resolves to a person of that team (joined or invited), by membership row first, then account,
  other than the author; anything else is skipped silently. At most 20 a comment.
- The author name comes from the author's profile (else their verified address), and the document name from the
  document, never the comment.
- Each recipient's **"Someone Mentions Me in a Comment"** setting
  (`notifyMentions`, default on, shared by every app) is honoured, read with their verified address in one
  request for everyone a save mentions; an invited member with no account has no settings and is emailed at
  their invite address.
- The email quotes the first 280 characters, cut at a word with an ellipsis.
- Each email is **claimed** before it goes, in the document's own `notify_claims` table: a hash of the author,
  document, recipient and the stored comment's id is sent at most once per 24 hours
  (`NOTIFY_EMAIL_DEDUPE_MS`), so a saved-again comment emails nobody twice, and one
  author's action-assigned and mention emails are capped at 60 an hour across all their documents
  (`NOTIFY_EMAILS_PER_SENDER_PER_HOUR`, `@liveworkspace/auth-client`), counted in the author's own per-person store
  (`@liveworkspace/index-app` `claimNotice`). A refused claim sends nothing, is released so the email may go once
  the hour allows, and logs `[notify-email] skipped`; a claim past the 24 hours is deleted by the next claim, so the
  table holds a day at most, and it goes with the document.

**One comment, one email for the document's owner.** A comment that mentions the document's owner sends them one email, the
mention, and not the owner's new-comment email ([Transactional email](../014-identity/transactional-email.md) #3) as
well. An email too many is the safe mistake, never none, so the new-comment email is held back only once the mention
email has gone:

- The mention emails go first, and answer whom they reached. The owner's new-comment email is then left out only when
  **every** new comment it would cover reached the owner as a mention.
- It still goes when the owner is not mentioned, when only some of a save's new comments mention them, and when their
  mention email did not go for any reason: `notifyMentions` off, the owner or the author not one of the document's team, a
  refused claim, the author over the hourly cap, or a send that failed. Its own switch (`notifyComments`) and its own
  limit of one in 15 minutes still apply.
- An API token's comment sends no mention email, so the new-comment email goes, saying **Generated by AI**.
- All three ways a comment arrives keep the rule: the comment routes, a tab save and a changeset. It is written once,
  in `@liveworkspace/api-core` (`comment-emails`, `createCommentEmails`), which livediagram uses too;
  `apps/api/src/email/comment-emails.ts` binds this app's emails to it.

The email reads **"{author} mentioned you in {document}"**, quotes the
comment, and has one button, **Open the document**. It is sent only when email is
configured (the `EMAIL` binding, [Transactional & lifecycle email](../014-identity/transactional-email.md)).

## Setting

Settings → Notifications has **Someone Mentions Me in a Comment** ("A teammate
@mentions you in a comment."), signed-in only, like the other email switches.

## Telemetry

Adding a comment with mentions emits `Comment · Mentioned` once (the count is
not sent), alongside the existing `Comment · Added`.

## Not in scope

- Mentioning people outside the document's team, or everyone (`@here`).
- In-app notifications beyond the Inbox.
- Changing a comment's mentions by editing it. A comment's author may edit its words through the comment endpoints
  ([Agent presence](../024-agents/agent-presence.md) "Edit and delete own": the API, the MCP and the CLI; the
  editor's thread shows the edit as **Edited** but offers no Edit of its own), and its mentions stay as sent: a new
  `@handle` in the edited words is plain text and emails nobody, and a mention whose handle the edit took out stops
  showing as a chip but still lists the thread in that person's Inbox.
