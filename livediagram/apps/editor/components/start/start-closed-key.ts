import type { TemplateStartMode } from './start-template-items';

// The key a tab's template start is closed under (empty-card-dismissed.ts): per tab and mode, so each mode's start
// is closed, and brought back, on its own.
export const startClosedKey = (tabId: string, mode: TemplateStartMode): string =>
  `${tabId}:${mode}`;

const START_MODES: readonly TemplateStartMode[] = ['diagram', 'draw', 'workshop'];

// Every key a tab's starts are closed under, one per mode (a tab list taken away mid-session closes them all,
// replaced-tab-starts.ts).
export const startClosedKeys = (tabId: string): string[] =>
  START_MODES.map((mode) => startClosedKey(tabId, mode));
