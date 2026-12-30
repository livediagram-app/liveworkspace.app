// The page's side of the workbench messages (docs/specs/013-workspace/workbench-embeds.md "Workbench messages"),
// shared by every editor and bound to this one's messages.
import {
  parseWorkbenchMessage,
  type PageToWorkbenchMessage,
  type WorkbenchToPageMessage,
} from '@liveplanner/api-schema';
import {
  createWorkbenchPortOf,
  type WorkbenchPortOf,
} from '@liveworkspace/workbench/lib/embed/workbench-port';

export type WorkbenchPort = WorkbenchPortOf<WorkbenchToPageMessage, PageToWorkbenchMessage>;

export const createWorkbenchPort = createWorkbenchPortOf<
  WorkbenchToPageMessage,
  PageToWorkbenchMessage
>({
  parse: (data) => parseWorkbenchMessage(data, 'to-page'),
  // The Inbox's latest focus, posted before the plan has loaded and the card's view is there to listen.
  replayed: 'liveplanner:inbox-focus',
});
