// The shared display library, and the categories its picker groups it by.
import type { DisplayFontCategory } from '@liveworkspace/design-model/display-fonts';

export * from '@liveworkspace/design-model/display-fonts';

// The picker's categories, in its order, with their chip labels.
export const DISPLAY_FONT_CATEGORIES: readonly { id: DisplayFontCategory; label: string }[] = [
  { id: 'sans', label: 'Sans' },
  { id: 'serif', label: 'Serif' },
  { id: 'script', label: 'Script' },
  { id: 'decorative', label: 'Decorative' },
];
