// Which of the ledger's `piece-play` acts a replay may still apply (docs/specs/009-elements/gathering-pieces.md "The
// wire"; blueprint "The room and the ledger"). Balloons and a Team Garden keep only their last few acts' ids, so an
// act missing from them is not always new: it may have been counted and its id dropped since. The room's order tells,
// never the acts' times. A LEAF module: imports only other leaves.

import { PLAY_IDS_MAX, type PiecePlay, type PlayAct } from './piece-play';

export type LedgerAct = { act: PlayAct; seq: number };

/** The acts only one of may land in a while: a burst and a watering. */
const isSpaced = (act: PlayAct): boolean => act.do === 'celebrate' || act.do === 'garden-water';

/** `acts` (in the room's order) without those `play` has already counted or passed over. */
export function uncountedActs(play: PiecePlay, acts: readonly LedgerAct[]): readonly LedgerAct[] {
  if (play.piece !== 'balloons' && play.piece !== 'garden') return acts;
  const { ids } = play;
  const max = PLAY_IDS_MAX[play.piece];
  // A full list has dropped ids: whatever came before the oldest it keeps was counted.
  let dropped = -Infinity;
  // A burst or a watering before the last one counted was settled when that one landed: counted, or too soon.
  let settled = -Infinity;
  for (const { act, seq } of acts) {
    if (!('id' in act) || !ids.includes(act.id)) continue;
    if (ids.length >= max && act.id === ids[0]) dropped = seq;
    if (isSpaced(act)) settled = Math.max(settled, seq);
  }
  return acts.filter(
    ({ act, seq }) => !('id' in act) || (seq >= dropped && !(isSpaced(act) && seq < settled)),
  );
}
