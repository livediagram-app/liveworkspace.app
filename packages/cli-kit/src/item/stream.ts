// What `wait` and `watch` are bound with: the item, its room's events, and the product's own reads.

import type { VerbContext } from '@liveworkspace/agent-verbs/define';
import type { ReadCopies } from '@liveworkspace/agent-verbs/copies';
import { CliError } from '../cli-error';
import { EXIT } from '../exit-codes';
import { refOf, quoted, type CliItem, type ItemInput } from './item';
import type { OwnEvent, RoomEvent, RoomEvents } from './room-events';

export type StreamTab = { id: string; name: string; elements: readonly { id: string }[] };
// The context a stream's verbs run in, with the CLI's read copies.
export type StreamContext<Tab extends StreamTab = StreamTab> = VerbContext<ReadCopies<Tab>>;
export type StreamResult = { lines: string[]; exit: number };
export type StreamItem = { id: string; name: string; tabs: { id: string; name: string }[] };

export type StreamBinding<
  N extends string,
  Own extends OwnEvent,
  Tab extends StreamTab,
  Row extends { id: string; name: string },
> = {
  item: CliItem;
  events: RoomEvents<N, Own>;
  // The item a command names, and the one tab `--tab` names on it (the product's agent-verbs).
  itemOf: (
    ctx: StreamContext<Tab>,
    ref: string,
  ) => Promise<{ id: string; name: string; tabs: Row[] }>;
  resolveTab: (
    tabs: Row[],
    tab: string | undefined,
    ref: string,
    log: (line: string) => void,
  ) => { id: string };
  // Events read from an op by what was there before the stream opened (a card's comments); `comments` is whether the
  // command listens for one. A product without any passes null.
  reader:
    | ((
        ctx: StreamContext<Tab>,
        itemId: string,
        comments: boolean,
      ) => Promise<(op: unknown) => RoomEvent<N, Own>[]>)
    | null;
  // The command that shows what was missed while the stream was away, as the notice after a reconnect ends.
  missed: (item: CliItem, ref: string) => string;
};

// `tab diff`, for a CLI that keeps read copies to compare with.
export const missedByDiff = (item: CliItem, ref: string) =>
  `what changed meanwhile: ${item.product.name} tab diff ${quoted(ref)}`;

export const trashedError = (item: CliItem) =>
  new CliError({
    exit: EXIT.notFound,
    code: 'trashed',
    message: `the ${item.word} was moved to the Trash`,
    hint: `${item.product.name} ${item.noun} restore <${item.arg}>`,
  });

// The item and the tab a stream listens to, and how it reads an op.
export async function streamOf<
  N extends string,
  Own extends OwnEvent,
  Tab extends StreamTab,
  Row extends { id: string; name: string },
>(
  binding: StreamBinding<N, Own, Tab, Row>,
  ctx: StreamContext<Tab>,
  input: ItemInput,
  comments: boolean,
) {
  const ref = refOf(binding.item, input);
  const named = await binding.itemOf(ctx, ref);
  const tabId =
    input.tab === undefined
      ? null
      : binding.resolveTab(named.tabs, input.tab as string, ref, ctx.log).id;
  const more = binding.reader ? await binding.reader(ctx, named.id, comments) : () => [];
  const eventsOf = (op: unknown) =>
    [...binding.events.classifyRoomOp(op), ...more(op)].filter((event) =>
      binding.events.onTab(event, tabId),
    );
  return {
    ref,
    named,
    eventsOf,
    onReconnected: () => ctx.notice(`reconnected; ${binding.missed(binding.item, ref)}`),
  };
}
