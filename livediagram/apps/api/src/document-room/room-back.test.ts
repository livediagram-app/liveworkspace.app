import { itemBackSuite } from '@liveworkspace/automations/testing/item-back-suite';
import { box, DOC, roomWorld } from './automations/test-automation-world';
import { MAINTENANCE_EVERY_MS } from './room-content-state';

// Its comments and actions return to its owner's Inbox once it is back, with no edit (Work Tracker 2093).
itemBackSuite({
  item: 'a diagram',
  itemId: DOC,
  world: roomWorld,
  box,
  upkeepMs: MAINTENANCE_EVERY_MS,
});
