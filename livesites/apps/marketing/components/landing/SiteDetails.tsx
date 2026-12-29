import { ChevronRightIcon, RAIL_CLEAR_PADDING } from '@livesites/ui';
import { EYEBROW } from '@liveworkspace/marketing-site/lib/eyebrow';
import type { ComponentType } from 'react';
import { SITE_DETAILS, type SiteDetailId } from '@/lib/site-details';
import {
  AgentsDetailArt,
  CommentsDetailArt,
  ContactDetailArt,
  DomainDetailArt,
  PreviewDetailArt,
  ShuffleDetailArt,
} from './detail-art';

// "The parts people ask about" (docs/specs/019-marketing/marketing-site.md "Brought up to the other apps' standard"),
// anchored #details, after the story beats: six details of a site, each a card with its own art, its words
// (lib/site-details.ts) and a link to where it is explained. Three across from `lg`, two from `sm`, one on a phone,
// on the brand-tinted ground the beats alternate with.

const ART: Record<SiteDetailId, ComponentType> = {
  contact: ContactDetailArt,
  preview: PreviewDetailArt,
  domain: DomainDetailArt,
  comments: CommentsDetailArt,
  agents: AgentsDetailArt,
  shuffle: ShuffleDetailArt,
};

const LINK =
  'group mt-auto inline-flex items-center gap-1 self-start rounded-sm pt-4 text-sm font-semibold text-brand-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500 pointer-coarse:min-h-11 dark:text-brand-300';

export function SiteDetails() {
  return (
    <section
      id="details"
      aria-labelledby="details-title"
      className="scroll-mt-20 border-t border-slate-200/70 bg-brand-50/60 dark:border-slate-800/70 dark:bg-brand-500/10"
    >
      <div className={`mx-auto max-w-7xl ${RAIL_CLEAR_PADDING} py-20 sm:py-24`}>
        <div className="enter-on-scroll mx-auto max-w-2xl text-center">
          <p className={EYEBROW}>The details</p>
          <h2
            id="details-title"
            className="mt-3 text-3xl font-semibold tracking-tight text-balance text-slate-900 sm:text-4xl dark:text-slate-100"
          >
            The parts people ask about
          </h2>
          <p className="mt-4 text-lg leading-relaxed text-pretty text-slate-600 dark:text-slate-300">
            Where its messages go, how to check it before it is live, which address it lives at, and
            who can help you build it. Every one is in the editor today.
          </p>
        </div>
        <ul className="mt-14 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {SITE_DETAILS.map((d) => {
            const Art = ART[d.id];
            return (
              <li
                key={d.id}
                className="flex flex-col rounded-2xl border border-slate-200 bg-white p-3 shadow-xs dark:border-slate-700 dark:bg-slate-900"
              >
                <div className="rounded-xl bg-slate-50 px-3 py-4 ring-1 ring-slate-900/5 dark:bg-slate-950/60 dark:ring-white/5">
                  <Art />
                </div>
                <div className="flex flex-1 flex-col px-2 pt-5 pb-2">
                  <h3 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
                    {d.title}
                  </h3>
                  <p className="mt-2 text-[15px] leading-relaxed text-pretty text-slate-600 dark:text-slate-300">
                    {d.line}
                  </p>
                  <a href={d.href} className={LINK}>
                    {d.more}
                    <ChevronRightIcon
                      size={14}
                      aria-hidden
                      className="transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none"
                    />
                  </a>
                </div>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
