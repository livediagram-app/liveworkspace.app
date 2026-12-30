# Links in written text: blueprint

Derived from [Links in written text](../linked-text.md). Paths start at the repo root.

## The reader

`packages/model-core/src/web-links.ts` (`@liveworkspace/model-core/web-links`), pure:

- `linkedTextParts(text)` returns `{ text, href? }[]`, the parts in order; joined they are the text, but for a Markdown
  link's brackets and address. One pass left to right, by character code, with no regular expression:
  - at `[`, `markdownLink`: the words run to `]` on one line with no `[` in them, so each `[` is read no further than the
    next; then `(`, an address of at most `WEB_ADDRESS_MAX` characters and `)`. `misleads` refuses words that are
    another site's address (hosts compared without `www.`);
  - at `http://`, `https://` or `www.` where the character before is not a letter, digit or `_` (nor, for `www.`, one of
    `@/.:-`), `addressEnd`: on to a space, a hidden or reordering character, one of `<>"` or a backtick, or a closing
    bracket the address did not open. Characters in `TRAILING` come off the end; an ellipsis there means a cut
    address, left as text. The scan carries on from where the address stopped, so no character is read twice.
- `webAddress(written)` is the one gate: `URL` must read it, as http or https, with a host and no user name or password.
  It returns `URL.href`, or null.

## The component

`packages/ui/src/linked-text/LinkedText.tsx` (`@liveworkspace/ui/linked-text`): `text`, `linkClassName` (the brand pair;
`text-inherit` on a coloured bubble), `rel`, and `plain`, which draws the words between links. Each link stops `click`,
`dblclick`, `pointerdown`, `contextmenu` and Enter's `keydown` from bubbling, and prevents none of their defaults.

- `MentionText` (`packages/workbench/src/components/primitives`) passes `plain` to draw mention chips: every app's
  `comment-thread-parts.tsx` (liveplanner's `CommentRow.tsx`) and `CommentBubbles.tsx` have links through it.
- Drawn directly by liveplanner's `CardFeed` and `BentoHero`, liveknowledge's `PageThreadCard` and insights `CommentRow`,
  and the Explorer's `InboxReaderBody` and `HistoryEntry`. liveplanner's forms `LinkedText` wraps it in a paragraph.
- `asKept` (`packages/explorer/src/kept-text.ts`) ends words of `COLLAB_TEXT_MAX` characters, or one fewer, in an ellipsis:
  the index cuts there and keeps no mark of it.

## Tests

- `web-links.test.ts`: every rule above, and a CPU budget over 100,000-character worst cases.
- `LinkedText.test.tsx` and `MentionText.links.test.tsx`: the link's attributes, look, presses and mentions.
- One test for each place that draws a comment, among them `ThreadTile.links.test.tsx` (replies, an assistant's comment,
  the plain preview), each app's `CommentThreadPopover.test.tsx` and `inbox-reading.test.tsx`.
