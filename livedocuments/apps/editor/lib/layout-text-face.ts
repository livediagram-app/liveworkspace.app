// The canvas's own measure for a layout placed in the editor (docs/specs/007-editor/pages-mode.md "Stacks measured
// as the canvas sets them", Work Tracker 1769): a layout part as tall as its words counts its lines with the browser's
// 2D measure in the face the canvas paints it in (exportFontFamily, the canvas's own ladder: its font, else the tab's,
// else the handwriting font under Sketch), so the stack holds the lines the canvas shows and no spare one. Where the
// browser cannot measure, or the face has not loaded yet, there is no face and the layout keeps its cautious estimate.
import {
  exportFontFamily,
  type BoxedElement,
  type Tab,
  type TextFace,
} from '@livedocuments/document';
import { canvasTextMeasure } from '@liveworkspace/document-editor/lib/article/canvas-text-measure';

type FontSet = { check?: (font: string) => boolean };

/** The face a layout placed on `tab` measures its words with, or undefined where nothing can measure. */
export function layoutTextFace(
  tab: Pick<Tab, 'font' | 'finish'>,
  fonts: FontSet | undefined = typeof document !== 'undefined' ? document.fonts : undefined,
): TextFace | undefined {
  const measure = canvasTextMeasure();
  if (!measure) return undefined;
  return {
    measure,
    family: (el) => exportFontFamily(el as unknown as BoxedElement, tab.font, tab.finish),
    // A face still loading would be measured in its fallback: the estimate stands in until it has loaded.
    ready: (font) => {
      try {
        return fonts?.check?.(font) ?? true;
      } catch {
        return false;
      }
    },
  };
}
