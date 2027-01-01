// What `wait` and `watch` listen with (docs/specs/015-api/blueprints/cli.md "The room stream"): this product's reads and events.

import { documentOf, resolveTab } from '@livedocuments/agent-verbs';
import { missedByDiff } from '@liveworkspace/cli-kit/item/stream';
import { ITEM } from '../item';
import { EVENTS } from './room-events';

export const STREAM = {
  item: ITEM,
  events: EVENTS,
  itemOf: documentOf,
  resolveTab,
  reader: null,
  missed: missedByDiff,
};
