# Share-link expiry

A link's lifetime is the index's: Forever, 1 week, 1 month or 6 months, chosen when the link is made in the shared Share dialog (Lasts) and extended there (`POST /share/:code/extend`). An expired link grants nothing: the index refuses it, so `GET /api/share/:code` answers 404 and an open room drops the visitor when their grant lapses. A link made with `POST /api/documents/:id/share` (the MCP server's `share_document`) lasts as its `expiry` says, Forever when it names none.

The document is [one-explorer.md](../../../../liveworkspace/docs/specs/004-index/one-explorer.md); the calls and types are in [one-explorer-contracts.md](../../../../liveworkspace/docs/specs/004-index/one-explorer-contracts.md) "Sharing and access". The Explorer that shows it is the shared package, [`@liveworkspace/explorer`](../../../../packages/explorer/README.md).

## How a pass shows its time left

A pass with an expiry shows its time left beside **Valid** ("7d left", "16h left"), with a clock, ticking down. It is
quiet, in the same plain style as Forever, while the pass has time ahead of it, and turns amber, the warning colour,
only once it is close to running out: in the last tenth of its life or its last day, whichever is shorter (a 1-week
pass in its last 17 hours; a month's or 6 months' on its last day). Its life is the lifetime it was issued for, which
Extend starts again (`passEndingSoon`, `packages/explorer/src/dialogs/share/pass-time.ts`; Work Tracker 1816). Its hover
card says what happens when it runs out: the link stops working and moves to Expired, where it can be extended.
