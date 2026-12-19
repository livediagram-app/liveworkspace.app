// A card on the hero's moodboard (HeroBoard): its look, its lean (`--tilt`) straightening and lifting on hover or focus,
// and where a card sits from the band's middle and its floor. Shared by the board's template cards and the blank site's
// (HeroStartBoardCard, drawn on the server).
export const BOARD_CARD =
  'pointer-events-auto absolute flex cursor-pointer flex-col gap-1.5 rounded-[0.875rem] border border-cyan-100 bg-white p-1.5 text-slate-900 shadow-[0_22px_40px_-22px_var(--hero-card-shadow)] outline-none transition-[transform,box-shadow] duration-micro ease-out [transform:rotate(var(--tilt))] hover:shadow-[0_30px_50px_-24px_var(--hero-card-shadow)] hover:[transform:translateY(-0.375rem)_rotate(0deg)] focus-visible:[transform:translateY(-0.375rem)_rotate(0deg)] focus-visible:ring-2 focus-visible:ring-cyan-400 focus-visible:ring-offset-2 motion-reduce:transition-none dark:border-transparent';

export const boardX = (rem: number, spread = 1) =>
  `calc(50% ${rem < 0 ? '-' : '+'} (${Math.abs(rem)}rem + ${spread} * var(--spread)))`;

export const boardY = (rem: number, share: number) =>
  `calc(${rem}rem + (100% - 47.5rem) * ${share})`;
