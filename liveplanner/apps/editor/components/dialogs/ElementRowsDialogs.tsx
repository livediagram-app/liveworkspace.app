'use client';

import {
  ElementRowsDialogs as SharedElementRowsDialogs,
  type ElementRowsProfile,
} from '@liveworkspace/workbench/components/dialogs/ElementRowsDialogs';
import type { Element } from '@liveplanner/project';
import { useEditorContext } from '@/app/project/[id]/EditorContext';
import { ColourSwatchButton } from '@/components/colour/ColourSwatchButton';
import { PieDataEditor } from '@/components/palette/context-menu-data-editors';
import {
  presetPxFor,
  TextSizeControl,
} from '@liveworkspace/workbench/components/palette/TextSizeControl';
import { useProjectColours } from '@/hooks/ui/useProjectColours';
import { getTheme, themeChartPalette } from '@/lib/themes';
import { useAppearance } from '@/hooks/ui/useAppearance';

// Plan has no checklist, legend, web component or concept graphic (docs/specs/009-elements/README.md), so their
// row editors are nothing here, their writes do nothing, and no menu opens their dialogs.
const None = () => null;
const noop = () => {};
const NO_ROW_WRITES = {
  setChecklistItemsSelected: noop,
  toggleChecklistItem: noop,
  setLegendItemsSelected: noop,
  setWebRowsSelected: noop,
};

// This editor's row editors and controls, which the workbench's one copy of the rows dialogs draws.
const PROFILE: ElementRowsProfile<Element> = {
  ChecklistRowsEditor: None,
  LegendDataEditor: None,
  PieDataEditor,
  WebRowsEditor: None,
  webRowsTitle: () => null,
  ConceptSettings: None,
  hasConceptSettings: () => false,
  TextSizeControl,
  tablePresetPx: presetPxFor('table'),
  ColourSwatchButton,
  useCustomColours: useProjectColours,
};

// An element's rows in their dialog (docs/specs/008-canvas/canvas-and-palette.md "A category that opens a dialog"):
// a pie, column or bar chart's slices, a table's look. The workbench's one copy,
// handed this editor's state and its row editors.
export function ElementRowsDialogs() {
  const { appearance } = useAppearance();
  const editor = useEditorContext();
  return (
    <SharedElementRowsDialogs
      editor={{ ...editor, ...NO_ROW_WRITES }}
      profile={PROFILE}
      themeRamp={themeChartPalette(getTheme(editor.activeTab.theme, appearance))}
    />
  );
}
