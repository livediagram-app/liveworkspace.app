// Middle-Mouse Pan, for every editor with a canvas you pan (not liveplanner or liveknowledge).
import { MOUSE_DESKTOP_ONLY, onByDefault } from '../settings-row-kit';

export const MIDDLE_MOUSE_PAN_ROW = {
  kind: 'toggle',
  key: 'middleMousePan',
  keywords: 'scroll wheel drag pan navigate mouse',
  section: 'Mouse',
  desktopOnly: MOUSE_DESKTOP_ONLY,
  label: 'Middle-Mouse Pan',
  ...onByDefault('middleMousePan'),
  event: { category: 'UI', on: 'MiddleMousePanOn', off: 'MiddleMousePanOff' },
} as const;
