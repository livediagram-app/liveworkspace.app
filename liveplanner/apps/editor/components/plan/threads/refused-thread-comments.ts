// Where a card comment the server refused waits for its words to go back (docs/specs/026-plan/items.md "Where it
// shows"; @liveworkspace/workbench/lib/refused-comments): the thread it answers, or the card and Comments field it
// would have started one on, so a panel closed or moved to another card meanwhile never loses it, nor shows it there.
export const threadFieldKey = (threadId: string): string => `card-thread|${threadId}`;
export const startFieldKey = (itemId: string, field: string): string =>
  `card-start|${itemId}|${field}`;
