// The Collaborate panel's switch, for every editor with that panel (not livehuddle or liveknowledge).
import { onByDefault } from '../settings-row-kit';

export const COLLABORATE_PANEL_ENABLED_ROW = {
  kind: 'toggle',
  key: 'collaboratePanelEnabled',
  ...onByDefault('collaboratePanelEnabled'),
  section: 'Collaborate',
  label: 'Enable Collaborate Panel',
  keywords: 'collaborate comments threads actions tasks panel enable hide show turn off',
  description:
    "Lists the tab's comments and actions, behind a corner button that shows once there are some. Off, they still work on the elements.",
  event: { category: 'UI', on: 'CollaboratePanelOn', off: 'CollaboratePanelOff' },
} as const;
