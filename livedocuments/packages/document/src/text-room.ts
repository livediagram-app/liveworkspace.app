// The room a text keeps to when longer words are typed into it (docs/specs/008-canvas/canvas-and-palette.md "It keeps
// to its room", Work Tracker 1768): every element's box on the tab and each page's content box, so a layout's column
// text never widens across the next column or into a page's margin. The editor's commit and an agent's `set` read it.
import { roomBoxesOf, type TextRoomBox } from '@liveworkspace/element-model/text-fit';
import { layOutPages, pageContentBox } from './page-layout';
import { pagesOf } from './page';

/** Every element's box among `elements`, and each of the tab's pages and its content box: a text set in the margin (a
 *  layout's bleed) still never leaves its page. */
export function textRoomOf(
  tab: { pages?: unknown; pageOrientation?: unknown },
  elements: readonly object[],
): TextRoomBox[] {
  const pages = layOutPages(pagesOf(tab));
  return [...roomBoxesOf(elements), ...pages.flatMap((page) => [page.rect, pageContentBox(page)])];
}
