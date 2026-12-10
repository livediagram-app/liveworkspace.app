'use client';

// The chrome of the editor in a workbench (docs/specs/013-workspace/blueprints/workbench-embeds.md
// "Presentation and UX", WB34, WB59): the one WorkbenchChrome every app draws (@liveworkspace/workbench), bound to
// livediagram's name, its canvas, and its own toolbar card for the canvas's Back.
import {
  WorkbenchBackButton as SharedWorkbenchBackButton,
  WorkbenchOpenLink as SharedWorkbenchOpenLink,
} from '@liveworkspace/workbench/components/chrome/WorkbenchChrome';
import { ToolbarMenuCard } from './ToolbarMenuCard';

export { WorkbenchReconnectLine } from '@liveworkspace/workbench/components/chrome/WorkbenchChrome';

// `href`: the app's own address for what the frame shows (`/document/<id>`, or an Explorer view's).
export function WorkbenchOpenLink(props: {
  href: string;
  labelled: boolean;
  description?: string;
}) {
  return <SharedWorkbenchOpenLink {...props} appName="livediagram" itemNoun="canvas" />;
}

export function WorkbenchBackButton(props: {
  onBack: () => void;
  backTitle: string;
  inline?: boolean;
}) {
  return <SharedWorkbenchBackButton {...props} Card={ToolbarMenuCard} />;
}
