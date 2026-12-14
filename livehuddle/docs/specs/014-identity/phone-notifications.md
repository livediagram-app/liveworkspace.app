# Phone notifications

A signed-in person who turned phone notifications on (Settings > Account > Notifications > Phone) hears on their
phone about what the other apps send. The platform keeps the devices and sends
([push.md](../../../../liveworkspace/docs/specs/003-accounts/push.md)); the rules every app shares for who hears are
`createPusher` in `@liveworkspace/index-app`. The install that iPhone and iPad need first is
[Installable app](../016-platform/installable-app.md).

## livehuddle sends none

livehuddle has nothing a phone notification would be about:

- **No comment notifies.** livehuddle has no comments ([Not in livehuddle](../002-project-scope/not-in-livehuddle.md)
  "Nothing is sent about them"): the REST comment routes answer `410`, and a comment a tab save or a changeset still
  carries (an older editor, a crafted body) is stored and tells no one.
- **No assigned action or mention notifies.** `POST /api/teams/<id>/notify-action` and `/notify-mention` answer `410`
  `gone` to every caller (`routes/team-notify-routes.ts`).

So livehuddle holds no pusher. Should it ever send one, it builds the pusher from `createPusher`, with its links in
the editor's deep-link grammar (`lib/collab-deep-link.ts`).

## Code

- `apps/api/src/liveworkspace/push.ts`: `indexGrants`, the index's answer on whether a person may open a canvas
  with no team in hand, which the email notices (`email/notifications.ts`) ask.
- `apps/api/src/liveworkspace/push.test.ts`: a comment in a save, a changeset or a REST post tells no one.
