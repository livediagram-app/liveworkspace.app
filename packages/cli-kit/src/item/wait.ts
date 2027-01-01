// `wait <item> --for comment|change` (each product's docs/specs/015-api/blueprints/cli.md "The room stream", CLI33,
// CLI80): listens until a comment is added, or until a change settles for WAIT_SETTLE_MS, then prints it. `--timeout`
// ends with a line saying nothing came; Ctrl-C ends with exit 1; the item moved to the Trash with exit 3.

import { openRoomStream } from '../app/room-stream';
import { EXIT } from '../exit-codes';
import type { CliIo } from '../io';
import { oneLine } from '../one-line';
import { itemPath, quoted, tabPathOf, type ItemInput } from './item';
import type { OwnEvent, RoomEvent, TabEvent } from './room-events';
import {
  streamOf,
  trashedError,
  type StreamBinding,
  type StreamContext,
  type StreamItem,
  type StreamResult,
  type StreamTab,
} from './stream';

export const WAIT_SETTLE_MS = 2_000;

export type WaitInput = ItemInput & { for: 'comment' | 'change'; tab?: string; timeout?: number };

export type WaitBinding<
  N extends string,
  Own extends OwnEvent,
  Tab extends StreamTab,
  Row extends { id: string; name: string },
  Thread,
> = StreamBinding<N, Own, Tab, Row> & {
  // The revision a tab's ETag names (the product's api-schema).
  revOfEtag: (etag: string | null) => number | null;
  // A thread as `comment ls` prints it (the product's views).
  threadLines: (thread: Thread) => string[];
  // The lines an event only this product has ends the wait with; null for a product with none.
  ownAnswer:
    | ((ctx: StreamContext<Tab>, named: StreamItem, event: Own) => Promise<string[]> | string[])
    | null;
};

// The command a product binds, named so its own file can export it.
export interface WaitCommand<Tab extends StreamTab> {
  (io: CliIo, ctx: StreamContext<Tab>, apiBase: string, input: WaitInput): Promise<StreamResult>;
}

export function createWait<
  N extends string,
  Own extends OwnEvent,
  Tab extends StreamTab,
  Row extends { id: string; name: string },
  Thread,
>(binding: WaitBinding<N, Own, Tab, Row, Thread>): WaitCommand<Tab> {
  const { item, events, revOfEtag, threadLines, ownAnswer } = binding;
  type Ctx = StreamContext<Tab>;
  type Event = RoomEvent<N, Own>;

  // The thread a new comment landed in, as `comment ls` prints it; the comment alone when the thread is gone.
  async function commentLines(
    ctx: Ctx,
    itemId: string,
    event: Extract<TabEvent, { kind: 'comment' }>,
  ): Promise<string[]> {
    const { threads } = await ctx.api.json<{
      threads: (Thread & { tabId: string; elementId: string })[];
    }>(`${itemPath(item, itemId)}/comments?status=all`);
    const thread = threads.find((t) => t.tabId === event.tabId && t.elementId === event.elementId);
    return thread
      ? threadLines(thread)
      : [
          `comment on ${oneLine(event.elementId)} by ${oneLine(event.authorName)}: ${quoted(event.text)}`,
        ];
  }

  // `tab "<name>" changed · rev <a>→<b> · diff: …`, `<a>` the latest read copy's revision; without one, the hint
  // is left out (CLI33).
  async function tabLines(
    ctx: Ctx,
    ref: string,
    named: StreamItem,
    tabId: string,
  ): Promise<string[]> {
    const name = named.tabs.find((t) => t.id === tabId)?.name ?? tabId;
    const { etag } = await ctx.api.text(tabPathOf(item, named.id, tabId));
    const now = revOfEtag(etag);
    const read = (await ctx.copies?.latest(named.id, tabId))?.rev;
    if (now === null) return [`tab ${quoted(name)} changed`];
    const head = `tab ${quoted(name)} changed · rev `;
    if (read === undefined || read === now) return [`${head}${now}`];
    return [
      `${head}${read}→${now} · diff: ${item.product.name} tab diff ${quoted(ref)} --tab ${quoted(name)} --since ${read}`,
    ];
  }

  async function linesFor(
    ctx: Ctx,
    ref: string,
    named: StreamItem,
    event: Event,
  ): Promise<string[]> {
    const itself = events.asItem(event);
    if (itself) return [`${item.noun} ${quoted(itself.name)} changed`];
    const onOne = events.asTab(event);
    if (!onOne) return ownAnswer!(ctx, named, event as Own);
    return onOne.kind === 'comment'
      ? commentLines(ctx, named.id, onOne)
      : tabLines(ctx, ref, named, onOne.tabId);
  }

  return async function waitFor(
    io: CliIo,
    ctx: Ctx,
    apiBase: string,
    input: WaitInput,
  ): Promise<StreamResult> {
    const comments = input.for === 'comment';
    const { ref, named, eventsOf, onReconnected } = await streamOf(binding, ctx, input, comments);
    return new Promise<StreamResult>((resolve, reject) => {
      let first: Event | null = null;
      let cancelSettle: (() => void) | null = null;
      // Set by the first ending; every timer and listener that could end it again is cancelled with it.
      let done = false;
      const cleanups: (() => void)[] = [];
      const finish = (result: Promise<StreamResult> | StreamResult) => {
        done = true;
        cancelSettle?.();
        cleanups.forEach((c) => c());
        stream.stop();
        Promise.resolve(result).then(resolve, reject);
      };
      // What it heard, printed.
      const heard = (event: Event) =>
        finish(linesFor(ctx, ref, named, event).then((lines) => ({ lines, exit: EXIT.done })));
      const stream = openRoomStream({
        io,
        api: ctx.api,
        apiBase,
        collection: item.collection,
        itemId: named.id,
        log: ctx.log,
        notice: ctx.notice,
        onOp: (op) => {
          for (const event of eventsOf(op)) {
            if (done) continue;
            ctx.log(`room event ${event.kind}`);
            if (comments !== events.isComment(event)) continue;
            if (comments) return heard(event);
            first ??= event;
            cancelSettle?.();
            const settled = first;
            cancelSettle = io.timer(WAIT_SETTLE_MS, () => heard(settled));
          }
        },
        onReconnected,
      });
      // The stream ending on its own: a settling change is cancelled too, or its timer read the tab and printed after
      // the command had already failed.
      const fail = (err: unknown) => {
        done = true;
        cancelSettle?.();
        cleanups.forEach((c) => c());
        reject(err);
      };
      stream.ended.then((end) => {
        if (end === 'trashed') fail(trashedError(item));
      }, fail);
      cleanups.push(io.onInterrupt(() => finish({ lines: [], exit: EXIT.rejected })));
      if (input.timeout !== undefined) {
        const seconds = input.timeout;
        cleanups.push(
          io.timer(seconds * 1000, () =>
            // A change still settling is one that came: it is printed, never "nothing new".
            first
              ? heard(first)
              : finish({ lines: [`nothing new in ${seconds} s`], exit: EXIT.done }),
          ),
        );
      }
    });
  };
}
