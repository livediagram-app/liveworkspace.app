// What a room op means to `wait` and `watch` (docs/specs/015-api/blueprints/cli.md "The room stream", CLI33):
// @liveworkspace/cli-kit's, with the ops only this product's room has.

import { componentEvents, createRoomEvents } from '@liveworkspace/cli-kit/item/room-events';

export const EVENTS = createRoomEvents<'design'>({
  noun: 'design',
  elementOps: [],
  // A photo page's layers or a model page's parts: its tab changed.
  tabOps: ['photo', 'model'],
  // A main of the component library: every tab showing it changed.
  ownEvents: (kind, op) => (kind === 'component' ? componentEvents(op) : null),
  ownComments: [],
  ownLines: null,
});
