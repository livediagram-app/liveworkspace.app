import { prefersReducedMotion } from './motion-preference';
import { SHEET_FULL_HEIGHT } from './sheet-height';

// Where a phone sheet stands while a finger has hold of it, for a sheet whose rows scroll inside it (useSheetDrag's
// `rows`). It writes the sheet's own `transform` and nothing else per move, so a drag renders no React. The sheet is
// laid out again only twice: once when a finger first lifts it past where it rests (laid out at its tallest, and held
// down by the transform so nothing jumps), and once when it is back at rest.
//
// Places are measured from where the sheet rests: 0 at rest, minus `room` at its tallest, positive on its way out.

// How far past its tallest a sheet gives before it stops following, so a drag with nowhere to go still answers.
const GIVE_PX = 16;
// Past the settle's own length, in case its `transitionend` never comes.
const SETTLE_FALLBACK_MS = 400;

const give = (over: number) => GIVE_PX * (1 - Math.exp(-over / (GIVE_PX * 3)));

export type SheetTravel = {
  readonly sheet: HTMLElement;
  /** How much taller it can stand than it rests, in px: known once it has been lifted, 0 before. */
  room: () => number;
  /** Whether it was last left standing at its tallest. */
  raised: () => boolean;
  /** A finger takes hold, wherever the sheet is, mid-settle or mid-rise included. */
  hold: () => void;
  /** The finger is `dy` px from where it took hold, down positive. */
  move: (dy: number) => void;
  /** Lets go: it settles at its tallest (`raised`) or at rest. */
  settle: (raised: boolean) => void;
  /** Its `translateY` as drawn, in px. */
  offset: () => number;
  destroy: () => void;
};

export function sheetTravel(sheet: HTMLElement): SheetTravel {
  const s = sheet.style;
  let at = 0;
  let from = 0;
  let room = 0;
  let tall = false;
  let measured = false;
  let raised = false;
  let stop: (() => void) | null = null;

  const box = () => sheet.getBoundingClientRect();
  const offset = () => at + (tall ? room : 0);
  const draw = () => {
    s.transform = `translateY(${offset()}px)`;
  };
  const layRest = () => {
    tall = false;
    s.maxHeight = '';
  };
  // Lays it out as tall as its rows need, up to the full height; back as it was when they all fit already.
  const layTall = () => {
    measured = true;
    s.maxHeight = '';
    const rest = box().height;
    s.maxHeight = SHEET_FULL_HEIGHT;
    room = Math.max(0, box().height - rest);
    tall = room >= 1;
    if (tall) return;
    room = 0;
    layRest();
  };

  return {
    sheet,
    room: () => room,
    raised: () => raised,
    offset,
    hold: () => {
      stop?.();
      measured = false;
      const top = box().top;
      // The rise it opened with would draw over the transform; taken off, it stays off.
      s.animation = 'none';
      s.transition = 'none';
      s.transform = 'none';
      // The screen may have turned since.
      if (tall) layTall();
      at = top - box().top - (tall ? room : 0);
      from = at;
      draw();
    },
    move: (dy) => {
      const to = from + dy;
      if (to < 0 && !measured) layTall();
      at = to < -room ? -room - give(-room - to) : to;
      draw();
    },
    settle: (up) => {
      raised = up && tall;
      const to = raised ? -room : 0;
      const done = () => {
        stop?.();
        s.transition = '';
        s.transform = '';
        if (!raised) layRest();
      };
      const there = Math.abs(at - to) < 0.5;
      at = to;
      if (there || prefersReducedMotion()) return done();
      s.transition = 'transform var(--transition-duration-short) ease-out';
      draw();
      const onEnd = (e: Event) => {
        if (e.target === sheet) done();
      };
      const timer = setTimeout(done, SETTLE_FALLBACK_MS);
      sheet.addEventListener('transitionend', onEnd);
      stop = () => {
        clearTimeout(timer);
        sheet.removeEventListener('transitionend', onEnd);
        stop = null;
      };
    },
    destroy: () => stop?.(),
  };
}
