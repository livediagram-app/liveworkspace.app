'use client';

// The box at the top of a space's Trash (liveworkspace/docs/specs/004-index/one-explorer.md "The Trash", Work Tracker
// 2193): how long deleted items are kept, as a calendar leaf and in words, and on Free what Pro makes of it, on Upgrade
// to Pro's own ground in the same box. And an empty Trash's picture. The leaves and the bin are decoration: the words
// beside them say it all.

import { useId, type ReactNode } from 'react';
import { useUpgrade } from '@liveworkspace/subscription-ui/provider';
import { OFFER_GROUND, OfferLights, PAPER, PictureGround } from '../ui/picture-ground';
import { TRASH_DAYS_PRO } from '@liveworkspace/api-schema/trash';
import {
  TRASH_LINE,
  TRASH_OFFER_TITLE,
  trashEmptyLine,
  trashOfferLine,
  trashTitle,
} from './trash-days';
import type { TrashTier } from './trash-tier';

const LEAF = {
  paper: {
    leaf: 'bg-white text-slate-900 shadow-md ring-slate-200 dark:bg-slate-700 dark:text-white dark:ring-slate-500',
    band: 'bg-slate-600 dark:bg-slate-500',
  },
  glass: { leaf: 'bg-white/20 text-white ring-white/30', band: 'bg-white/30' },
} as const;

function Leaf({ days, look }: { days: number; look: keyof typeof LEAF }) {
  return (
    <span
      aria-hidden
      className={`flex h-20 w-[76px] shrink-0 flex-col overflow-hidden rounded-xl text-center ring-1 ${LEAF[look].leaf}`}
    >
      <span className={`h-[18px] ${LEAF[look].band}`} />
      <span className="mt-2 text-[28px] font-bold leading-8 tabular-nums">{days}</span>
      <span className="text-[11px] font-semibold leading-3">{days === 1 ? 'day' : 'days'}</span>
    </span>
  );
}

const OFFER_LABEL = { upgrade: 'See Pro', ask_admin: 'Ask an Admin' } as const;

export function TrashBox({
  days,
  empty = false,
  offer = null,
  offerComing = false,
}: {
  /** How long it keeps what is deleted now; null while nothing says. */
  days: number | null;
  empty?: boolean;
  offer?: TrashTier['offer'];
  /** The offer's room, kept without its button while the plan is still being read. */
  offerComing?: boolean;
}) {
  const upgrade = useUpgrade();
  const titleId = useId();
  return (
    <section
      aria-labelledby={titleId}
      data-trash-intro=""
      data-trash-days={days ?? undefined}
      className={`flex flex-col @[60rem]:flex-row ${PAPER}`}
    >
      <div className="flex min-w-0 flex-1 items-center gap-4 bg-gradient-to-br from-slate-100 to-white p-5 max-sm:p-4 dark:from-slate-700/50 dark:to-slate-800">
        {days === null ? null : <Leaf days={days} look="paper" />}
        <div className="min-w-0">
          <h2
            id={titleId}
            className="m-0 text-pretty text-[17px] font-semibold text-slate-900 dark:text-slate-50"
          >
            {trashTitle(days)}
          </h2>
          <p className="m-0 mt-0.5 text-pretty text-[13px] leading-5 text-slate-600 dark:text-slate-300">
            {TRASH_LINE}
          </p>
        </div>
      </div>
      {offer || offerComing ? (
        <div
          data-trash-offer={offer?.action ?? 'coming'}
          className={`relative isolate flex items-center gap-4 overflow-hidden p-5 max-sm:p-4 @[60rem]:w-[27rem] @[60rem]:shrink-0 ${OFFER_GROUND}`}
        >
          <OfferLights />
          <Leaf days={TRASH_DAYS_PRO} look="glass" />
          <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-4 gap-y-2.5">
            <div className="min-w-0 flex-[1_1_9rem]">
              <h3 className="m-0 text-sm font-semibold leading-5">{TRASH_OFFER_TITLE}</h3>
              <p className="m-0 text-pretty text-xs leading-[17px] text-white/85">
                {trashOfferLine(empty)}
              </p>
            </div>
            <button
              type="button"
              disabled={!offer}
              onClick={() => {
                if (!offer) return;
                const target = { owner: offer.owner, limit: 'trashDays' as const };
                if (offer.action === 'upgrade') upgrade.openUpgrade(target);
                else upgrade.openAskAdmin(target);
              }}
              className="inline-flex h-9 shrink-0 cursor-pointer items-center justify-center rounded-lg bg-white px-4 text-[13px] font-semibold text-brand-800 shadow-sm transition duration-micro hover:bg-brand-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white max-sm:h-11 disabled:invisible dark:text-slate-900"
            >
              <span className="text-optical-line">{OFFER_LABEL[offer?.action ?? 'upgrade']}</span>
            </button>
          </div>
        </div>
      ) : null}
    </section>
  );
}

/** An open bin with nothing in it. */
function BinArt() {
  return (
    <svg width="134" height="144" viewBox="0 0 134 144" fill="none">
      <ellipse cx="67" cy="135" rx="66" ry="6" className="fill-slate-900/10 dark:fill-black/25" />
      <path
        d="M28 45h78l-7 82a8 8 0 0 1-8 7H43a8 8 0 0 1-8-7Z"
        strokeWidth="2"
        className="fill-white stroke-slate-400"
      />
      <path
        d="m50 62 2 54M67 62v54M84 62l-2 54"
        strokeWidth="4"
        strokeLinecap="round"
        className="stroke-slate-300"
      />
      <g transform="rotate(-14 67 24)" className="stroke-slate-600 dark:stroke-slate-500">
        <path d="M54 18v-5a5 5 0 0 1 5-5h16a5 5 0 0 1 5 5v5" strokeWidth="5" />
        <path d="M27 24h80" strokeWidth="12" strokeLinecap="round" />
      </g>
    </svg>
  );
}

/** What stands under the box while the Trash holds nothing. */
export function TrashEmpty({
  days,
  title = 'Nothing in the Trash',
  line,
  children,
}: {
  days: number | null;
  /** Said otherwise where the Trash holds something the list leaves out. */
  title?: string;
  line?: string;
  children?: ReactNode;
}) {
  return (
    // Takes the keyboard from the last row to go, so it never drops to the page's body.
    <section tabIndex={-1} data-trash-empty="" className={`outline-none ${PAPER}`}>
      <PictureGround tone="quiet" className="h-[210px] max-sm:h-44">
        <BinArt />
      </PictureGround>
      <div className="flex flex-col items-center gap-1 px-6 py-7 text-center">
        <h2 className="m-0 text-[17px] font-semibold text-slate-900 dark:text-slate-50">{title}</h2>
        <p className="m-0 max-w-[32rem] text-pretty text-[13px] leading-5 text-slate-600 dark:text-slate-300">
          {line ?? trashEmptyLine(days)}
        </p>
        {children}
      </div>
    </section>
  );
}
