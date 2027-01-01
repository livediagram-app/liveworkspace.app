// What a room op means to `wait` and `watch` (docs/specs/015-api/blueprints/cli.md "The room stream", CLI33):
// @liveworkspace/cli-kit's, with the ops only this product's room has.

import { createRoomEvents } from '@liveworkspace/cli-kit/item/room-events';

export const EVENTS = createRoomEvents<'document'>({
  noun: 'document',
  elementOps: [],
  // An article's writing: its tab changed.
  tabOps: ['article'],
  ownEvents: null,
  ownComments: [],
  ownLines: null,
});
