// A drop onto an item (extension.md "Side panel" "Drop onto it"): where in the item it lands (the first place the app
// lists: a plan's first column, a knowledgebase's first page, a canvas's first tab), and the send.
import { useCallback, useEffect, useState } from 'react';
import type { Place, SendResult } from '../shared/places';
import type { ItemView } from '../shared/types';
import { failureText, RpcError } from '../shared/rpc';
import { rpc } from '../ui/rpc';
import { hasContent, KIND_OF_APP, payloadOf, readDrop, readImage } from './drop';
import { readPageInfo } from './page';

/** The place a drop on `item` lands, read once per item while the panel is open. */
const placesHeld = new Map<string, Promise<Place | null>>();

export function placeFor(item: Pick<ItemView, 'id' | 'app'>): Promise<Place | null> {
  const kind = KIND_OF_APP[item.app];
  if (!kind) return Promise.resolve(null);
  const held = placesHeld.get(item.id);
  if (held) return held;
  const read = rpc.places({ kind, itemId: item.id }).then(
    (places) => places[0] ?? null,
    () => null,
  );
  placesHeld.set(item.id, read);
  read.then(
    (p) => p ?? placesHeld.delete(item.id),
    () => placesHeld.delete(item.id),
  );
  return read;
}

/** Forgets the places read (tests). */
export const forgetPlaces = () => placesHeld.clear();

/** The place a drop on `item` lands: undefined while it is read, null when the item takes none. */
export function usePlace(item: Pick<ItemView, 'id' | 'app'>): Place | null | undefined {
  const [read, setRead] = useState<{ id: string; place: Place | null } | null>(null);
  const { id, app } = item;
  useEffect(() => {
    let live = true;
    void placeFor({ id, app }).then((place) => {
      if (live) setRead({ id, place });
    });
    return () => {
      live = false;
    };
  }, [id, app]);
  return read?.id === id ? read.place : undefined;
}

export type Sent = { result: SendResult; place: Place } | { error: string };

/** Sends what was dropped to `item`'s place. */
export function useDropSend(onSent: (sent: Sent) => void) {
  const [sending, setSending] = useState<string | null>(null);
  const send = useCallback(
    async (item: ItemView, data: Pick<DataTransfer, 'getData' | 'files'>) => {
      const dropped = readDrop(data);
      if (!hasContent(dropped)) return;
      setSending(item.id);
      try {
        const place = await placeFor(item);
        if (!place) throw new RpcError('refused', `${item.title} can’t take a drop`);
        const [page, image] = await Promise.all([
          readPageInfo(),
          dropped.file || dropped.imageUrl ? readImage(dropped) : null,
        ]);
        const payload = payloadOf(dropped, page, image);
        const result = await rpc.send({ place, payload });
        onSent({ result, place });
      } catch (error) {
        // Its place may have gone (a column deleted, a page trashed) since it was read: the next drop reads it again.
        placesHeld.delete(item.id);
        onSent({ error: failureText(error, 'It didn’t send') });
      } finally {
        setSending(null);
      }
    },
    [onSent],
  );
  return { send, sending };
}
