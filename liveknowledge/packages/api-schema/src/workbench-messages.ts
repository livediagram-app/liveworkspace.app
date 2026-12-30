// Workbench messages (docs/specs/013-workspace/workbench-embeds.md "Workbench messages", blueprint "Workbench
// messages"): the `postMessage` vocabulary between the workbench page and the tool framing it,
// @liveworkspace/api-schema's, under this product's name.

import {
  createWorkbenchMessageParser,
  workbenchMessageTypes,
} from '@liveworkspace/api-schema/workbench-messages';
import type * as shared from '@liveworkspace/api-schema/workbench-messages';
import {
  normaliseWorkbenchName,
  WORKBENCH_TICKET_PATTERN,
  WORKBENCH_SELECTION_MAX_REFS,
} from './workbench';

export type {
  WorkbenchEndReason,
  WorkbenchMessageDirection,
} from '@liveworkspace/api-schema/workbench-messages';

type App = 'liveknowledge';
type Item = 'document';
export type HelloAckMessage = shared.HelloAckMessage<App>;
export type PlaceMessage = shared.PlaceMessage<App, Item>;
export type WorkbenchOpenTarget = shared.WorkbenchOpenTarget<Item>;
export type PageToWorkbenchMessage = shared.PageToWorkbench<App, Item>;
export type WorkbenchToPageMessage = shared.WorkbenchToPage<App, Item>;

export const WORKBENCH_MESSAGE_TYPES = workbenchMessageTypes('liveknowledge');

export const parseWorkbenchMessage = createWorkbenchMessageParser<App, Item>({
  app: 'liveknowledge',
  item: 'document',
  ticketPattern: WORKBENCH_TICKET_PATTERN,
  maxRefs: WORKBENCH_SELECTION_MAX_REFS,
  normaliseName: normaliseWorkbenchName,
});
