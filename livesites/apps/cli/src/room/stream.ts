// What `wait` and `watch` listen with (docs/specs/015-api/blueprints/cli.md "The room stream"): this product's reads and events.

import { siteItemOf, resolveTab } from '@livesites/agent-verbs';
import type { StreamContext } from '@liveworkspace/cli-kit/item/stream';
import { quoted } from '@liveworkspace/cli-kit/item/item';
import { ITEM } from '../item';
import { EVENTS } from './room-events';

export const STREAM = {
  item: ITEM,
  events: EVENTS,
  // This CLI keeps no read copies, and its verbs take no store for them.
  itemOf: (ctx: StreamContext, site: string) => siteItemOf({ ...ctx, copies: null }, site),
  resolveTab,
  reader: null,
  // No read copies to compare with, so the notice after a reconnect names the site's outline.
  missed: (item: typeof ITEM, ref: string) =>
    `how it stands now: ${item.product.name} site outline ${quoted(ref)}`,
};
