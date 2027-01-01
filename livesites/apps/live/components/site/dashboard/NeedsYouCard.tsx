'use client';
// Card 2, Needs You (docs/specs/040-publishing/site-dashboard.md "Needs You"): one list of problems and new answers, each with
// the one button that does it, or a designed all clear.
import { useState } from 'react';
import { Button, lucideGlyph } from '@livesites/ui';
import {
  lucideCalendarClock,
  lucideCheck,
  lucideEye,
  lucideFileText,
  lucideImage,
  lucideMessageSquareText,
  lucideLayoutTemplate,
  lucideRocket,
  lucideUnlink,
} from '@liveworkspace/icons/lucide';
import type { Site } from '@livesites/design/site';
import type { PublishStatus } from '@livesites/api-schema/publish';
import { ACTION_WORDS, type NeedsIcon, type NeedsItem } from './dashboard-problems';
import { CardTitle, CopyLink, DashCard, OpenSite, PagePicture, TOUCH } from './dash-ui';

const ICON = {
  link: lucideGlyph(lucideUnlink, 18),
  title: lucideGlyph(lucideFileText, 18),
  picture: lucideGlyph(lucideImage, 18),
  alt: lucideGlyph(lucideEye, 18),
  section: lucideGlyph(lucideLayoutTemplate, 18),
  publish: lucideGlyph(lucideCalendarClock, 18),
  answers: lucideGlyph(lucideMessageSquareText, 18),
} satisfies Record<NeedsIcon, unknown>;

const TINT: Record<'problem' | 'answer', string> = {
  problem: 'bg-amber-50 text-amber-700 dark:bg-amber-950/50 dark:text-amber-300',
  answer: 'bg-cyan-50 text-cyan-700 dark:bg-cyan-950/50 dark:text-cyan-300',
};

/** Rows shown before Show All. */
const FIRST = 5;

const Tick = lucideGlyph(lucideCheck, 18);
const Rocket = lucideGlyph(lucideRocket, 18);

export function NeedsYouCard({
  site,
  status,
  items,
  checking,
  unchecked,
  answersLine,
  onAct,
}: {
  site: Site;
  status: PublishStatus;
  items: readonly NeedsItem[];
  /** The answers and links are still being asked for: nothing is called clear yet. */
  checking: boolean;
  unchecked: 'guest' | 'failed' | null;
  /** "38 answers so far, all seen.", or null with none. */
  answersLine: string | null;
  onAct: (item: NeedsItem, from: HTMLElement) => void;
}) {
  const [all, setAll] = useState(false);
  const shown = all ? items : items.slice(0, FIRST);
  return (
    <DashCard part="needs" tint={items.length > 0 ? 'amber' : 'green'} className="p-5 @2xl:p-6">
      <CardTitle part="needs">Needs You</CardTitle>
      {items.length > 0 ? (
        <>
          <ul className="mt-2 divide-y divide-slate-100 dark:divide-slate-800">
            {shown.map((item) => {
              const Glyph = ICON[item.icon];
              return (
                <li
                  key={item.key}
                  data-needs={item.key}
                  className="flex items-center gap-3.5 py-3.5 last:pb-0 phone:flex-wrap"
                >
                  <span
                    aria-hidden
                    className={`flex size-10 shrink-0 items-center justify-center rounded-xl ${TINT[item.icon === 'answers' ? 'answer' : 'problem']}`}
                  >
                    <Glyph />
                  </span>
                  <div className="min-w-0 flex-1 leading-snug phone:basis-[calc(100%-54px)]">
                    <p className="text-sm font-semibold text-pretty text-slate-900 dark:text-slate-100">
                      {item.title}
                    </p>
                    <p className="text-[13px] text-pretty text-slate-600 dark:text-slate-400">
                      {item.line}
                    </p>
                  </div>
                  <Button
                    size="sm"
                    variant="secondary"
                    className={`shrink-0 ${TOUCH} phone:ml-[54px]`}
                    aria-label={`${ACTION_WORDS[item.action.kind]}: ${item.title}`}
                    onClick={(e) => onAct(item, e.currentTarget)}
                  >
                    {ACTION_WORDS[item.action.kind]}
                  </Button>
                </li>
              );
            })}
          </ul>
          {items.length > FIRST ? (
            <div className="mt-3">
              <Button
                size="sm"
                variant="ghost"
                className={`-ml-3 ${TOUCH}`}
                aria-expanded={all}
                onClick={() => setAll((v) => !v)}
              >
                {all ? 'Show Fewer' : `Show All ${items.length}`}
              </Button>
            </div>
          ) : null}
        </>
      ) : checking ? (
        <div role="status" aria-label="Checking your site" className="mt-4 flex flex-col gap-3">
          {[0, 1].map((i) => (
            <div
              key={i}
              className="h-12 rounded-xl bg-slate-100 motion-safe:animate-pulse dark:bg-slate-800"
            />
          ))}
        </div>
      ) : (
        <AllClear site={site} status={status} unchecked={unchecked} answersLine={answersLine} />
      )}
    </DashCard>
  );
}

/** Only what was looked at is called clear. */
function allClearWords(live: boolean, upToDate: boolean, unchecked: 'guest' | 'failed' | null) {
  const state = `Your site is live${upToDate ? ' and up to date' : ''}`;
  if (unchecked) {
    const rest =
      unchecked === 'guest'
        ? 'Sign in to check its links and see new answers.'
        : 'Its links and new answers couldn’t be checked just now.';
    return `${live ? `${state}. ` : ''}Every page has its title and picture. ${rest}`;
  }
  return live
    ? `${state}, and every link works. Every page has its title and picture, and every answer has been seen.`
    : 'Every link works, and every page has its title and picture. Answers from your forms show here once you publish.';
}

function AllClear({
  site,
  status,
  unchecked,
  answersLine,
}: {
  site: Site;
  status: PublishStatus;
  unchecked: 'guest' | 'failed' | null;
  answersLine: string | null;
}) {
  const home = site.pages.find((p) => p.route === '/') ?? site.pages[0];
  const live = status.state === 'live';
  const url = live ? (status.address?.url ?? null) : null;
  const upToDate = live && !status.changes;
  return (
    <div
      data-all-clear=""
      className="mt-4 flex flex-col items-center gap-x-9 gap-y-6 @xl:flex-row @xl:items-center"
    >
      {home ? (
        <div className="relative w-full max-w-[280px] shrink-0">
          <div className="overflow-hidden rounded-xl ring-1 ring-slate-900/10 dark:ring-white/12">
            <PagePicture site={site} pageId={home.id} className="aspect-[16/10] w-full" />
          </div>
          <span
            aria-hidden
            className={`absolute -bottom-3 -right-3 flex size-11 items-center justify-center rounded-full text-white ring-4 ring-white dark:ring-slate-900 ${live ? 'bg-emerald-600' : 'bg-brand-700'}`}
          >
            {live ? <Tick /> : <Rocket />}
          </span>
        </div>
      ) : null}
      <div className="flex min-w-0 flex-1 flex-col items-center text-center @xl:items-start @xl:text-left">
        <p className="text-lg font-bold text-slate-900 dark:text-slate-50">
          {live ? 'Nothing needs you' : 'Ready when you are'}
        </p>
        <p className="mt-1 max-w-[46ch] text-sm leading-relaxed text-pretty text-slate-600 dark:text-slate-300">
          {allClearWords(live, upToDate, unchecked)}
        </p>
        {live && answersLine ? (
          <p className="mt-1 text-[13px] text-slate-600 dark:text-slate-400">{answersLine}</p>
        ) : null}
        {url ? (
          <div className="mt-4 flex flex-wrap gap-2">
            <OpenSite url={url} />
            <CopyLink url={url} />
          </div>
        ) : null}
      </div>
    </div>
  );
}
