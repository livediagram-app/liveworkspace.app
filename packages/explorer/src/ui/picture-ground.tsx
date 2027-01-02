'use client';

// The ground a picture stands on, and the card that opens with one (liveworkspace/docs/specs/004-index/one-explorer.md
// "A team's page", The People tab's cards; "The Trash"). Upgrade to Pro's own gradient (the Dashboard's card,
// explorer/space-dash/ProCard.tsx, draws on it too), or a quiet tint that says how things stand. Decoration only: the
// words beside a picture say what it says, so a ground and all on it are hidden from a screen reader.

import type { ReactNode } from 'react';

/** `offer`: Pro is what is missing; `quiet`: nothing set up; `calm`: working; `warn`: needs somebody; `good`: just done. */
export type PictureTone = 'offer' | 'quiet' | 'calm' | 'warn' | 'good';

/** Upgrade to Pro's gradient, in the host app's own brand. */
export const OFFER_GROUND =
  'bg-gradient-to-br from-brand-600 via-brand-700 to-indigo-800 text-white';

const GROUND: Record<PictureTone, string> = {
  offer: OFFER_GROUND,
  quiet:
    'border-b border-slate-200 bg-gradient-to-br from-slate-200/80 to-slate-100 dark:border-slate-700 dark:from-slate-700 dark:to-slate-700/30',
  calm: 'border-b border-slate-200 bg-gradient-to-br from-indigo-100 to-sky-50 dark:border-slate-700 dark:from-indigo-400/15 dark:to-sky-400/5',
  warn: 'border-b border-amber-200 bg-gradient-to-br from-amber-100 to-amber-50 dark:border-slate-700 dark:from-amber-400/20 dark:to-amber-400/5',
  good: 'border-b border-slate-200 bg-gradient-to-br from-emerald-100 to-sky-50 dark:border-slate-700 dark:from-emerald-400/20 dark:to-sky-400/5',
};

const LINES =
  'pointer-events-none absolute inset-0 -z-10 [background-size:22px_22px] [mask-image:radial-gradient(ellipse_at_top_right,black,transparent_70%)]';
const WHITE_LINES =
  '[background-image:linear-gradient(white_1px,transparent_1px),linear-gradient(90deg,white_1px,transparent_1px)]';

/** The light behind an offer: two soft glows and a faint grid. Its parent is `relative isolate overflow-hidden`. */
export function OfferLights({ glow = 'bg-indigo-400/30' }: { glow?: string }) {
  return (
    <>
      <span
        aria-hidden
        className={`pointer-events-none absolute -right-20 -top-24 -z-10 size-64 rounded-full blur-3xl ${glow}`}
      />
      <span
        aria-hidden
        className="pointer-events-none absolute -bottom-28 -left-16 -z-10 size-64 rounded-full bg-sky-400/20 blur-3xl"
      />
      <span aria-hidden className={`${LINES} ${WHITE_LINES} opacity-[0.08]`} />
    </>
  );
}

/** A picture on its ground. `className` gives it its height. */
export function PictureGround({
  tone,
  className = '',
  children,
}: {
  tone: PictureTone;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div
      aria-hidden
      data-picture={tone}
      className={`relative isolate flex items-center justify-center overflow-hidden ${GROUND[tone]} ${className}`}
    >
      {tone === 'offer' ? (
        <OfferLights />
      ) : (
        <span
          className={`${LINES} opacity-[0.07] [background-image:linear-gradient(var(--color-indigo-900)_1px,transparent_1px),linear-gradient(90deg,var(--color-indigo-900)_1px,transparent_1px)] dark:[background-image:linear-gradient(white_1px,transparent_1px),linear-gradient(90deg,white_1px,transparent_1px)]`}
        />
      )}
      {children}
    </div>
  );
}

/** The paper every box of the People tab and the Trash is on. */
export const PAPER =
  'overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-700 dark:bg-slate-800';
export const CARD_TITLE = 'm-0 text-[15px] font-semibold text-slate-900 dark:text-slate-100';
export const CARD_TEXT =
  'm-0 text-pretty text-[13px] leading-normal text-slate-600 dark:text-slate-300';
/** A card's one button, its width; its edge a step lighter in dark, where the card is as light as a secondary's own. */
export const CARD_BUTTON = 'h-9 w-full max-sm:h-11';
export const CARD_EDGE = 'dark:border-slate-600!';

/** A box that opens with its picture: then its title and how it stands, and what there is to do. */
export function PictureCard({
  id,
  title,
  status,
  tone,
  art,
  artClass,
  children,
  ...data
}: {
  /** The title's id, which names the box. */
  id: string;
  title: string;
  /** How it stands, at the title's right; under it where the box is too narrow for both. */
  status?: ReactNode;
  tone: PictureTone;
  art: ReactNode;
  artClass: string;
  children: ReactNode;
  tabIndex?: number;
} & Record<`data-${string}`, string | undefined>) {
  return (
    <section aria-labelledby={id} {...data} className={`group/card min-w-0 ${PAPER}`}>
      <PictureGround tone={tone} className={artClass}>
        {art}
      </PictureGround>
      <div className="flex min-w-0 flex-col gap-3 p-4">
        <div className="flex min-h-6 flex-wrap items-center justify-between gap-x-3 gap-y-1">
          <h2 id={id} className={CARD_TITLE}>
            {title}
          </h2>
          {status}
        </div>
        {children}
      </div>
    </section>
  );
}
