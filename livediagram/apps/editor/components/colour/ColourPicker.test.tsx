// @vitest-environment jsdom
import { describeColourPicker } from '@liveworkspace/editor-suites/colour-picker-suite';
import { EditorContext } from '@/app/document/[id]/EditorContext';
import { getTheme, themePresetColors } from '@/lib/themes';
import { ColourPicker } from './ColourPicker';

// docs/specs/004-interface-design/colour-picker.md; the picker itself is tested with the workbench's.
describeColourPicker({
  ColourPicker,
  EditorContext,
  oceanEditor: () => ({ tabs: [], activeTab: { theme: 'ocean' } }),
  oceanColours: themePresetColors(getTheme('ocean')),
  previewsFirstFocus: false,
  startsOnSwatch: false,
});
