// How tall a gallery card's picture stands (docs/specs/030-site/section-library.md "In the category bar").
// The tallest a picture stands; a taller section is cut there and fades out, its opening in view.
const MAX_PLATE_PX = 260;
// The least a short window brings that to.
const MIN_PLATE_PX = 140;
// What a card's pane spends besides two pictures (section-library.md "In the category bar"): the room the flyout leaves
// it (100dvh less 26rem, PaletteCategoryRail's cap), less its sticky heading, two cards' name and line under the
// picture, and the gap between them.
const PANE_CHROME_PX = 416;
const PANE_HEADING_PX = 40;
const CARD_WORDS_PX = 58;
const CARD_GAP_PX = 8;

/** The tallest a gallery card's picture stands in a window `windowHeight` tall: up to MAX_PLATE_PX, less in a short
 *  window so its pane always shows two whole cards, never under MIN_PLATE_PX. */
export function plateCap(windowHeight: number): number {
  if (windowHeight <= 0) return MAX_PLATE_PX;
  const room = windowHeight - PANE_CHROME_PX - PANE_HEADING_PX - CARD_GAP_PX;
  return Math.max(MIN_PLATE_PX, Math.min(MAX_PLATE_PX, Math.floor(room / 2 - CARD_WORDS_PX)));
}
