// A progress element's track and its percentage ink (docs/specs/009-elements/progress.md "The percentage stays
// legible"): one answer for the canvas's ProgressView and the headless emitter.
import { readableInk } from './cell-colours';
import type { CanvasSurface } from './colour-math';
import type { BoxedElement } from './element';
import { defaultFillColor } from './element-colours';
import { reachContrast } from './readable-colour';

/** The track a progress element with no fill of its own draws on light paper (slate-200). */
export const PROGRESS_TRACK_DEFAULT = '#e2e8f0';

/** The papers a styled track is held off: white, and the dark canvas (about as dark as every theme's dark half). */
export const PROGRESS_PAPER = { light: '#ffffff', dark: '#0f172a' } as const;
/** How far a styled track stands off its paper. A quiet tint of the accent (a theme's Tinted fill) sank into a dark
 *  page at about 1.9:1, so the part still to do vanished (Work Tracker 1746); luminance steps read smaller on dark
 *  paper, so it asks more there. */
export const PROGRESS_TRACK_CONTRAST = { light: 1.6, dark: 2.6 } as const;

/** The empty part of the meter: the element's own fill, else a pale slate on light paper and the
 *  dark-ink shape fill on dark paper. A styled track (its own fill, or a style preset's) is walked
 *  until it stands PROGRESS_TRACK_CONTRAST off its paper, so the part still to do reads in every
 *  theme, light or dark; a bare bar keeps the paper's default track. */
export function progressTrackColour(el: BoxedElement, surface: CanvasSurface = 'light'): string {
  const track =
    el.fillColor ?? (surface === 'dark' ? defaultFillColor(el, 'dark') : PROGRESS_TRACK_DEFAULT);
  return el.fillColor || ('colorPreset' in el && el.colorPreset)
    ? reachContrast(track, PROGRESS_PAPER[surface], PROGRESS_TRACK_CONTRAST[surface])
    : track;
}

export type ProgressLabelInks = {
  /** The percentage's ink over the filled portion. */
  onFill: string;
  /** The percentage's ink over the track. */
  onTrack: string;
};

/** The bar's percentage ink per part: `text` lifted or deepened to 4.5:1 against each. */
export function progressLabelInks(text: string, accent: string, track: string): ProgressLabelInks {
  return { onFill: readableInk(text, accent), onTrack: readableInk(text, track) };
}
