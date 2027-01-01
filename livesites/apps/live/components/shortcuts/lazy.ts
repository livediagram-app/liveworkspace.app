// The shortcuts beside Connect Content and a section's Visibility, each in a chunk of its own (docs/specs/016-platform/
// web-performance.md): fetched the first time a connected section or a section is selected by someone who may keep
// rules, never with the editor's first load.
import { lazyPanel } from '@liveworkspace/ui/lazy-panel';

export const RepublishRow = lazyPanel('RepublishRow', () =>
  import('./RepublishSwitch').then((m) => m.RepublishRow),
);
export const RepublishChoice = lazyPanel('RepublishChoice', () =>
  import('./RepublishSwitch').then((m) => m.RepublishChoice),
);
export const WhereAnswersGo = lazyPanel('WhereAnswersGo', () =>
  import('../enquiries/WhereAnswersGo').then((m) => m.WhereAnswersGo),
);
export const SectionDates = lazyPanel('SectionDates', () =>
  import('./SectionDates').then((m) => m.SectionDates),
);
