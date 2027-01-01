import { UI_SCALE_TOOLBAR_BASE } from './ui-scale';

// Where a message at the top of the canvas starts (docs/specs/007-editor/ui-scale.md "Behaviour"). The row of chrome
// across the top (the palette strip, livediagram's Draw dock, the menu card and the top right card) sits 12 px down
// and is 46 px tall, drawn at the toolbar's UI scale. Worked out from that scale alone, never measured.
const TOP_ROW_HEIGHT_PX = 46;
// The first place clear of that row at the toolbar's 100%: its bottom is at 65 px.
const UNDER_TOP_ROW_PX = 68;

/**
 * The style that starts a message under the top row of chrome when the toolbar is drawn larger than its 100%: lower by
 * what the row has grown. `restPx` is where the message's own class puts it. Undefined at 100%, below it and on a
 * phone (always drawn at 1), so the class stands and nothing moves there.
 */
export function belowToolbarStyle(
  restPx: number,
  toolbarScale: number,
): { top: number } | undefined {
  if (toolbarScale <= UI_SCALE_TOOLBAR_BASE) return undefined;
  const grown = TOP_ROW_HEIGHT_PX * (toolbarScale - UI_SCALE_TOOLBAR_BASE);
  return { top: Math.round((Math.max(restPx, UNDER_TOP_ROW_PX) + grown) * 100) / 100 };
}
