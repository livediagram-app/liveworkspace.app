// How tall a gallery card's picture stands (docs/specs/030-site/section-library.md "In the category bar").
// The tallest a picture stands; a taller section is drawn smaller or cut round its words (plateFit).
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

/** The least a card draws a section at to show it whole, as a share of the scale that fills the card's width: a
 *  section a little over the cap is drawn up to a quarter smaller, centred, rather than cut. */
const LEAST_FIT = 0.75;
/** Room kept round a cut section's words, in the section's own px. */
const WORDS_ROOM_PX = 48;

export type PlateFit = {
  /** The scale the section is drawn at. */
  scale: number;
  /** The picture's height, px. */
  height: number;
  /** How far in from the card's left edge the section is drawn, px (0 unless drawn smaller than the card is wide). */
  left: number;
  /** How far down the section the picture starts, in the section's own px. */
  top: number;
  /** Whether the section goes on past the picture's top and its bottom: each such edge fades out. */
  cutTop: boolean;
  cutBottom: boolean;
};

/** How a gallery card draws a section `sectionHeight` tall at `frameWidth` (its own px) in a card `cardWidth` wide
 *  under a cap (section-library.md "In the category bar"): whole and filling the card's width when it fits; whole
 *  and up to a quarter smaller when that is all it takes; past that, cut round its words (`words`, the span from its
 *  first words to its last button, in its own px), drawn as small as that allows to show them all and centred on
 *  them, so a tall hero's headline and buttons are in view rather than its top padding and half a headline; words that
 *  still run past the cap (a long list) show their opening, heading first. */
export function plateFit(
  cardWidth: number,
  frameWidth: number,
  sectionHeight: number,
  cap: number,
  words: { top: number; bottom: number } | null,
): PlateFit {
  const fill = cardWidth > 0 && frameWidth > 0 ? cardWidth / frameWidth : 0;
  const whole = (scale: number): PlateFit => ({
    scale,
    height: sectionHeight * scale,
    left: (cardWidth - frameWidth * scale) / 2,
    top: 0,
    cutTop: false,
    cutBottom: false,
  });
  if (fill <= 0 || sectionHeight <= 0 || sectionHeight * fill <= cap + 1) return whole(fill);
  const fit = cap / sectionHeight;
  if (fit >= fill * LEAST_FIT) return whole(fit);
  // Cut: as small as it takes to show its words (never under the least), centred on them.
  const span = words ? words.bottom - words.top + 2 * WORDS_ROOM_PX : 0;
  const scale = span > 0 ? Math.min(fill, Math.max(fill * LEAST_FIT, cap / span)) : fill;
  const shown = cap / scale;
  // Words that fit are centred; words that run on past the cap (a long list) show their opening, heading first.
  const want = !words
    ? 0
    : span <= shown
      ? (words.top + words.bottom) / 2 - shown / 2
      : words.top - WORDS_ROOM_PX;
  const top = Math.max(0, Math.min(sectionHeight - shown, want));
  return {
    scale,
    height: cap,
    left: (cardWidth - frameWidth * scale) / 2,
    top,
    cutTop: top > 1,
    cutBottom: top + shown < sectionHeight - 1,
  };
}
