// @vitest-environment jsdom
import { describeColourPicker } from '@liveworkspace/editor-suites/colour-picker-suite';
import { DEFAULT_KNOWLEDGE_STYLE } from '@liveknowledge/document';
import { EditorContext } from '@/app/document/[id]/EditorContext';
import { knowledgeStyleStore } from '@/lib/knowledge-style/knowledge-style-store';
import { getTheme, themePresetColors } from '@/lib/themes';
import { ColourPicker } from './ColourPicker';

// docs/specs/004-interface-design/colour-picker.md; the picker itself is tested with the workbench's.
describeColourPicker({
  ColourPicker,
  EditorContext,
  oceanEditor: () => {
    knowledgeStyleStore.set('kb', { ...DEFAULT_KNOWLEDGE_STYLE, theme: 'ocean' });
    return { tabs: [], documentId: 'kb', activeTab: {} };
  },
  oceanColours: themePresetColors(getTheme('ocean')),
  previewsFirstFocus: false,
  startsOnSwatch: false,
});
