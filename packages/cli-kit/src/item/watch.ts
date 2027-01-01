// `watch <item>` (each product's docs/specs/015-api/blueprints/cli.md "The room stream", CLI33): a line for each event
// the room relays, as it happens, until Ctrl-C (exit 0); the item moved to the Trash ends it with exit 3. Element refs
// are the views' refs: a tab's ids are read once, on its first event, and kept current from the events.

import { openRoomStream } from '../app/room-stream';
import { EXIT } from '../exit-codes';
import type { CliIo } from '../io';
import { tabPathOf, type ItemInput } from './item';
import type { Names, OwnEvent, RoomEvent } from './room-events';
import {
  streamOf,
  trashedError,
  type StreamBinding,
  type StreamContext,
  type StreamResult,
  type StreamTab,
} from './stream';

export type WatchInput = ItemInput & { tab?: string };

export type WatchBinding<
  N extends string,
  Own extends OwnEvent,
  Tab extends StreamTab,
  Row extends { id: string; name: string },
> = StreamBinding<N, Own, Tab, Row> & {
  // The views' refs for a tab's element ids (the product's model).
  computeRefs: (ids: string[]) => { refOf: (id: string) => string };
};

// The command a product binds, named so its own file can export it.
export interface WatchCommand<Tab extends StreamTab> {
  (
    io: CliIo,
    ctx: StreamContext<Tab>,
    apiBase: string,
    input: WatchInput,
    json: boolean,
  ): Promise<StreamResult>;
}

export function createWatch<
  N extends string,
  Own extends OwnEvent,
  Tab extends StreamTab,
  Row extends { id: string; name: string },
>(binding: WatchBinding<N, Own, Tab, Row>): WatchCommand<Tab> {
  const { item, events, computeRefs } = binding;
  return async function watch(
    io: CliIo,
    ctx: StreamContext<Tab>,
    apiBase: string,
    input: WatchInput,
    json: boolean,
  ): Promise<StreamResult> {
    const { named, eventsOf, onReconnected } = await streamOf(binding, ctx, input, true);
    let tabs = named.tabs.map((t) => ({ id: t.id, name: t.name }));
    let itemName = named.name;
    const ids = new Map<string, string[]>();

    // A tab's element ids, read on its first event; a tab that cannot be read names its elements by id.
    const idsOf = async (id: string) => {
      if (!ids.has(id)) {
        const read = await ctx.api
          .json<{ tab: Tab }>(tabPathOf(item, named.id, id))
          .then(({ tab }) => tab.elements.map((el) => el.id))
          .catch((err: unknown) => {
            ctx.log(`watch tab unread ${id} ${String(err)}`);
            return [];
          });
        ids.set(id, read);
      }
      return ids.get(id)!;
    };

    const names = (known: string[]): Names => ({
      tabName: (id) => tabs.find((t) => t.id === id)?.name ?? id,
      refOf: (_tab, elementId) =>
        computeRefs(known.includes(elementId) ? known : [...known, elementId]).refOf(elementId),
      tabs,
      itemName,
    });

    const print = async (event: RoomEvent<N, Own>) => {
      const tabId = events.tabOf(event);
      const known = tabId === undefined ? [] : await idsOf(tabId);
      const lines = json ? [JSON.stringify(event)] : events.watchLines(event, names(known));
      for (const line of lines) io.stdout(`${line}\n`);
      const itself = events.asItem(event);
      if (itself) {
        tabs = itself.tabs;
        itemName = itself.name;
      }
      const onOne = events.asTab(event);
      if (onOne?.kind !== 'element') return;
      if (onOne.change === 'added' && !known.includes(onOne.elementId)) known.push(onOne.elementId);
      if (onOne.change === 'removed')
        ids.set(
          onOne.tabId,
          known.filter((id) => id !== onOne.elementId),
        );
    };

    return new Promise<StreamResult>((resolve, reject) => {
      // Lines go out in the order the room sent them, though a tab's first event waits for its ids.
      let queue: Promise<void> = Promise.resolve();
      const stream = openRoomStream({
        io,
        api: ctx.api,
        apiBase,
        collection: item.collection,
        itemId: named.id,
        log: ctx.log,
        notice: ctx.notice,
        onOp: (op) => {
          for (const event of eventsOf(op)) queue = queue.then(() => print(event));
        },
        onReconnected,
      });
      const stopInterrupt = io.onInterrupt(() => {
        stream.stop();
        void queue.then(() => resolve({ lines: [], exit: EXIT.done }));
      });
      stream.ended.then(
        (end) => {
          stopInterrupt();
          if (end === 'trashed') void queue.then(() => reject(trashedError(item)));
        },
        (err: unknown) => {
          stopInterrupt();
          reject(err);
        },
      );
    });
  };
}
