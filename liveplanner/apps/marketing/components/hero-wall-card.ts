// A card on the hero's kanban wall (HeroKanban): its look, and its lean that straightens and lifts on hover or focus
// (each card sets `--tilt`). Shared by the wall's template cards and the tour's (HeroTourBoardCard, drawn on the server).
export const WALL_CARD =
  'pointer-events-auto flex w-[12.25rem] flex-col gap-1.5 rounded-[0.875rem] border border-brand-100 bg-white p-1.5 text-slate-900 shadow-[0_22px_40px_-22px_var(--hero-card-shadow)] outline-none transition-[transform,box-shadow] duration-micro ease-out focus-visible:ring-2 focus-visible:ring-brand-400 focus-visible:ring-offset-2 motion-reduce:transition-none dark:border-transparent';

export const WALL_CARD_POSE =
  '[transform:rotate(var(--tilt))] hover:shadow-[0_30px_50px_-24px_var(--hero-card-shadow)] hover:[transform:translateY(-0.375rem)_rotate(0deg)] focus-visible:[transform:translateY(-0.375rem)_rotate(0deg)]';
