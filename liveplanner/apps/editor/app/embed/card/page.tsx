import type { Metadata } from 'next';
import { WorkbenchPage } from '../workbench/WorkbenchPage';

// The Inbox's card page (docs/specs/013-workspace/workbench-embeds.md "The card page"): one card of a plan, live and
// editable, framed by the Inbox on liveworkspace.app and every app's page. Static like /embed; it signs in and binds to
// its Inbox exactly as the workbench page does, and draws the card alone.
export const metadata: Metadata = {
  title: 'Card | liveplanner',
  robots: { index: false },
};

export default function Page() {
  return <WorkbenchPage />;
}
