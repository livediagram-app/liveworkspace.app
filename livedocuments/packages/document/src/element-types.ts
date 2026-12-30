// This product's boxed elements: the ones every document product stores (@liveworkspace/document-model/element-types)
// and the optional fields only this one does.
import type {
  ShapeElement as DocumentShape,
  TableElement as DocumentTable,
  TextElement as DocumentText,
} from '@liveworkspace/document-model/element-types';
import type { ElementAction } from '@liveworkspace/document-model/element-action';
import type { TextBackdrop } from './text-backdrop';

export type ShapeElement = DocumentShape<ElementAction> & {
  // Acts As > Container (docs/specs/008-canvas/canvas-and-palette.md): a closed shape that holds what sits inside it,
  // as a stack does. Absent = off. Read through `holdsAsContainer`.
  container?: boolean;
  // Drawn without its centred percentage (docs/specs/009-elements/progress.md "Hide the percentage"): the figure is
  // written beside the bar, as a scorecard's are. Unset = the percentage shows.
  progressHidePercent?: boolean;
  // Axis From the Data (docs/specs/009-elements/pie-chart.md): a line or scatter chart's value range over its data
  // alone, not from zero, so a line that moves within a narrow band far from zero fills the plot. Absent = from zero.
  chartAxisFromData?: boolean;
};

export type TextElement = DocumentText<ElementAction> & {
  // The plate under its words (docs/specs/011-theme/page-designs.md "Backdrop per text box"): 'on' always, 'off'
  // never; absent is Auto, the contrast guard's call. See text-backdrop.ts.
  backdrop?: TextBackdrop;
};

export type TableElement = DocumentTable<ElementAction> & {
  // Which rules the table draws (docs/specs/008-canvas/canvas-and-palette.md "Table rules"): unset, the full grid;
  // 'rows', a hairline between rows only (no column rules, no frame), the highlighted column a quiet wash with no
  // frame and no accent header. A figures table on a slide reads as rows.
  tableRules?: 'rows';
};
