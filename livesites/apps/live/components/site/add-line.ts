// Where the Add Section line may show (docs/specs/004-interface-design/site-editor.md "Sections"). Pure.

/** The Add Section line shows only over a frame at least this wide on screen: zoomed out past it, its screen-sized pill
 *  (about 110 px) would cover the whole frame. */
export const ADD_LINE_MIN_FRAME_PX = 160;

/** Whether a frame `width` CSS pixels wide, drawn at `zoom`, is wide enough on screen for the Add Section line. */
export const addLineFits = (width: number, zoom: number): boolean =>
  width * zoom >= ADD_LINE_MIN_FRAME_PX;

/** Whether a pointer's path is on a header's dropdown (a page's links under its parent, `.ls-nav-drop`): no Add Section
 *  line there, as the line along the header's foot would cross the open menu and cover its links. */
export const onHeaderMenu = (path: readonly EventTarget[]): boolean =>
  path.some((t) => t instanceof Element && t.classList.contains('ls-nav-drop'));
