// The moves between this browser and the account that are running in this tab (each product's offline-mode.md): one per
// item at a time, since two overlapping ones (a second menu, or the Share gate beside a menu) would each upload, or each
// delete, behind the other's back. Kept here rather than in the menu that starts it, which unmounts when it closes and
// forgets. Another tab of this browser may start one too: one of them wins and the other stays quiet (./item-moves, which
// also holds every save of the item until the move is done). While one runs the browser asks before the page goes: a move writes the new copy before it removes the old
// one, so a page that went between the two left both under one id, the browser's hiding the account's.
import { MOVING, whileItMoves } from './while-it-moves';

const converting = new Set<string>();

/** Thrown by a conversion started while another of the same item runs. Callers stay quiet: the first one reports for
 *  both. */
export class ConversionInProgressError extends Error {
  constructor() {
    super('offline conversion already running');
    this.name = 'ConversionInProgressError';
  }
}

export const conversionInProgress = (id: string): boolean => converting.has(id);

function askBeforeLeaving(e: BeforeUnloadEvent): void {
  e.preventDefault();
  // Older browsers ask only when returnValue is set.
  e.returnValue = '';
}

/** What a conversion waits for before it starts: `saving`, whether the editor the item is open in has an edit that is in
 *  no saved copy yet; `refuse`, what is thrown where that, or a save on its way, does not end in time. */
export type ConversionWait = { saving: () => boolean; refuse: () => Error };
const NO_WAIT: ConversionWait = {
  saving: () => false,
  refuse: () => new Error('a save of it is still going'),
};

/** Runs one item's conversion alone, refusing a second of it meanwhile. */
export async function oneConversion<T>(
  id: string,
  run: () => Promise<T>,
  { saving, refuse }: ConversionWait = NO_WAIT,
): Promise<T> {
  if (converting.has(id)) throw new ConversionInProgressError();
  converting.add(id);
  if (typeof window !== 'undefined') window.addEventListener('beforeunload', askBeforeLeaving);
  try {
    const ran = await whileItMoves(id, { quiet: () => !saving(), refuse }, run);
    if (ran === MOVING) throw new ConversionInProgressError();
    return ran;
  } finally {
    converting.delete(id);
    if (converting.size === 0 && typeof window !== 'undefined')
      window.removeEventListener('beforeunload', askBeforeLeaving);
  }
}
