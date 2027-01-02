// A document's Automations as its room holds them (docs/specs/013-workspace/automations.md; blueprint automations.md
// "The engine in the room"; liveworkspace/docs/specs/018-automations/blueprints/item-engine.md "Wiring an app"): the
// platform's room wiring (@liveworkspace/automations/room room-wiring.ts: the engine, the comment triggers' watch,
// where the document stands, the public doors, what a wake restores, the alarm's run and a purge), bound here to
// liveknowledge' kinds, its tab links and its stored tab bodies. The kit the engine runs with is document-kit.ts.
import {
  collabIndexRowsFromElements,
  elementsWithoutWaiting,
  type CollabIndexRows,
  type Element,
} from '@liveknowledge/document';
import { KINDS, REVIEW_DUE_EVENT } from '@liveknowledge/document/automations';
import {
  newRoomCollabWatch,
  newRoomEngine,
  newRoomStanding,
  roomDoors,
  tabElements,
  type CollabWatch,
  type ItemDoorRoom,
  type ItemEngine,
  type ItemStandingKeeper,
} from '@liveworkspace/automations/room';
import { indexAppClient } from '../../index-service';
import type { DocumentRoom } from '../document-room';
import { ensureSchema } from '../document-room-content';
import { documentKit } from './document-kit';

/** The room's engine. */
export const newDocumentAutomations = (room: DocumentRoom): ItemEngine =>
  newRoomEngine(room, { kinds: KINDS, kit: () => documentKit(room) });

/** A stored page's threads and actions as the rules hear them: what only its draft has waits for Save
 *  (docs/specs/030-knowledgebase/editing.md "Who hears of a comment or an action, and when"). */
export function collabRowsOf(data: string): CollabIndexRows {
  const elements = tabElements(data) as Element[];
  // The body is read again only when it may hold a draft.
  return collabIndexRowsFromElements(
    data.includes('"draft":')
      ? elementsWithoutWaiting({ ...(JSON.parse(data) as object), elements })
      : elements,
  );
}

/** The comment and action triggers' watch over each tab's threads. */
export const newCollabWatch = (room: DocumentRoom): CollabWatch =>
  newRoomCollabWatch(room, {
    rows: collabRowsOf,
  });

/** Where the document stands at the index. */
export const newStanding = (room: DocumentRoom): ItemStandingKeeper =>
  newRoomStanding(room, {
    itemWord: KINDS.itemWord,
    asks: { id: () => room.documentId, env: () => room.roomEnv, index: indexAppClient },
  });

/** Call `owe` (the review check, knowledge-work.ts) when a rule that is on comes to hear Review Due, so its first
 *  look marks the pages already due (review-events.ts) a minute after the rule is saved, not when the next review
 *  comes due; and when the last such rule goes, so the look after it forgets where it stood. Once per change: a sync
 *  that changes nothing owes nothing. */
export function watchReviewRules(engine: ItemEngine, owe: () => void): void {
  let heard = false;
  const synced = engine.store.onSchedule;
  engine.store.onSchedule = () => {
    synced();
    const hears = engine.kinds.has(REVIEW_DUE_EVENT);
    if (hears !== heard) owe();
    heard = hears;
  };
}

/** The room as the public doors need it (an Incoming Webhook call, a rule email's unsubscribe). */
export const automationDoors = (room: DocumentRoom): ItemDoorRoom =>
  roomDoors(room, { started: () => room.storedSchema(), ensure: () => ensureSchema(room) });
