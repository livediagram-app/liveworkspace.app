'use client';

// The chrome of the editor in a workbench (docs/specs/013-workspace/blueprints/workbench-embeds.md
// "Presentation and UX", WB34, WB59): the one WorkbenchChrome every app draws (@liveworkspace/workbench), bound to
// liveknowledge's name and its knowledgebase. Back is the shared canvas card.
import { WorkbenchOpenLink as SharedWorkbenchOpenLink } from '@liveworkspace/workbench/components/chrome/WorkbenchChrome';

export {
  WorkbenchBackButton,
  WorkbenchReconnectLine,
} from '@liveworkspace/workbench/components/chrome/WorkbenchChrome';

// `href`: the app's own address for what the frame shows (`/document/<id>`, or an Explorer view's).
export function WorkbenchOpenLink(props: {
  href: string;
  labelled: boolean;
  description?: string;
}) {
  return <SharedWorkbenchOpenLink {...props} appName="liveknowledge" itemNoun="knowledgebase" />;
}
