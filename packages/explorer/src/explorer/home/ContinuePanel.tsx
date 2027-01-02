'use client';

// Continue (one-explorer.md "Continue"): the one thing the person was last on, opened or made, whichever is later.
// Its real preview fills the panel's height beside its words: kind and app, its name, where it lives, when, and who is
// in it now (its call) or who edited it last (Live Now's read). Continue opens it. Under it, on a roomy pane, Before
// That: the next three by the same rule. Its look follows its place (ContinueLook): beside its words, over them in the
// side column and the editors' panel, compact on a phone. With nothing to continue it keeps its place and draws its empty
// panel (Work Tracker 2250).

import type { ReactNode } from 'react';
import { Tooltip } from '@liveworkspace/ui';
import type { ShownItem } from '../../data/overlay';
import type { ThisBrowserItem } from '../../this-browser';
import { relativeSince } from '../../time';
import { useNow } from '../../time';
import { FOCUS_RING, MUTED } from '../../ui/classes';
import { SIDEBAR_LABELS } from '../../views';
import { kindWords, siteOf } from '../../words';
import { AppMark } from '../badges';
import { useThisBrowserDrag } from '../../drag/drag';
import { LocalItemPreview } from '../LocalItemPreview';
import { DogEarThumb } from '../rows';
import { useLocalApp, useLocalLink, useLocalUnavailable } from '../local-item';
import { activityKind, type Activity } from './dashboard';
import { DashEmpty } from './DashEmpty';
import { DashPanel } from './DashPanel';
import { useExplorer } from '../context';
import { HomeFailed } from '../HomeSection';
import {
  AiMark,
  Faces,
  HomeItemMenu,
  HomeItemName,
  HomePreview,
  HomeThumb,
  LiveMark,
  callWords,
  minutesAgo,
  useHomeItem,
  type LiveInfo,
} from './HomeItem';
import { ArrowRightIcon } from './home-icons';

type Candidate = ShownItem | ThisBrowserItem;
const isIndexItem = (item: Candidate): item is ShownItem => 'app' in item;

/** When the person was last on it, in words: "Opened 12 min ago", "Made yesterday". */
function whenWords(a: Activity<Candidate>, now: number): string {
  return `${a.made ? 'Made' : 'Opened'} ${relativeSince(a.at, now)}`;
}

const CONTINUE_BUTTON = `inline-flex h-10 cursor-pointer items-center gap-2 rounded-xl bg-brand-700 px-4 text-sm font-bold text-white shadow-[0_8px_20px_-10px_color-mix(in_oklab,var(--color-brand-600)_80%,transparent)] transition duration-micro hover:bg-brand-800 dark:bg-brand-600 dark:hover:bg-brand-700 ${FOCUS_RING}`;

/** `beside`: the preview beside the words. `over`: the preview over them, for a narrow place. `compact`: a phone's. */
export type ContinueLook = 'beside' | 'over' | 'compact';
type CardShape = {
  look: ContinueLook;
  /** The preview takes the height the panel has (the top row, level with Pinned); else it keeps a picture's 16:9. */
  fill: boolean;
};

function shape({ look, fill }: CardShape) {
  if (look === 'compact') return { card: 'grid grid-cols-1', preview: 'h-32', name: NAME };
  if (look === 'over')
    return {
      card: 'flex flex-col',
      preview: fill ? 'min-h-44 flex-1' : 'aspect-video shrink-0',
      name: NAME_NARROW,
    };
  return {
    card: `grid grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] ${fill ? '' : 'content-start'}`,
    preview: fill ? 'min-h-44' : 'aspect-video',
    name: NAME,
  };
}
const NAME =
  'text-[22px] font-extrabold leading-7 tracking-[-0.02em] text-[#17153a] dark:text-slate-100';
const NAME_NARROW =
  'text-lg font-extrabold leading-6 tracking-[-0.02em] text-[#17153a] dark:text-slate-100';

/** Nothing to continue: the panel's place kept, and why (one-explorer.md "Continue"). Outside the top row, and on a
 *  phone, it is as tall as the card that will take its place: that card's own shape stands unseen behind it. */
function ContinueEmpty({
  look,
  fill,
  pinned,
  onRetry,
}: CardShape & Pick<Parameters<typeof ContinuePanel>[0], 'pinned' | 'onRetry'>) {
  const { apps, setApps } = useExplorer();
  const at = shape({ look, fill });
  return (
    <div className="grid flex-1" data-continue-empty="">
      <div aria-hidden className={`invisible col-start-1 row-start-1 gap-4 p-2 ${at.card}`}>
        <div className={at.preview} />
        {/* Its words: the app, the name, a line of facts and the button. */}
        <div className={look === 'over' ? 'h-34' : 'h-[141px]'} />
      </div>
      <div className="col-start-1 row-start-1 flex flex-col">
        {onRetry ? (
          <div className="p-2">
            <HomeFailed message="Couldn’t load what you were last on." onRetry={onRetry} />
          </div>
        ) : apps ? (
          <DashEmpty
            kind="continue"
            title="Nothing to continue from these apps"
            action={{ label: 'Show All Apps', onSelect: () => setApps(null) }}
          >
            There may be something in your other apps.
          </DashEmpty>
        ) : (
          <DashEmpty kind="continue" title="Nothing to continue right now">
            {pinned
              ? 'What you pin stays in Pinned. Anything else you open or make waits here.'
              : 'Open or make something and it waits here, ready to pick up.'}
          </DashEmpty>
        )}
      </div>
    </div>
  );
}

export function ContinuePanel({
  continueWith,
  before,
  liveOf,
  look,
  fill,
  pinned,
  onRetry = null,
  editBar,
  onPick,
  className = '',
}: CardShape & {
  /** Null with nothing to continue. */
  continueWith: Activity<Candidate> | null;
  before: readonly Activity<Candidate>[];
  liveOf: (id: string) => LiveInfo | null;
  /** Something is pinned and Pinned is on Home too, so it is never here. */
  pinned: boolean;
  /** Reads again, where what was made lately couldn't be read; null when it was. */
  onRetry?: (() => void) | null;
  /** Edit Layout's bar, while arranging. */
  editBar?: ReactNode;
  onPick?: (seeLink: boolean) => void;
  className?: string;
}) {
  const now = useNow();
  if (!continueWith)
    return (
      <DashPanel id="continue" title="Continue" editBar={editBar} className={className}>
        <ContinueEmpty look={look} fill={fill} pinned={pinned} onRetry={onRetry} />
      </DashPanel>
    );
  const item = continueWith.item;
  return (
    <DashPanel
      id="continue"
      title="Continue"
      editBar={editBar}
      aside={
        now ? (
          <span className={`text-[12.5px] font-medium ${MUTED}`}>
            {whenWords(continueWith, now)}
          </span>
        ) : null
      }
      onPick={onPick}
      className={className}
    >
      {isIndexItem(item) ? (
        <ContinueCard
          item={item}
          activity={activityKind(continueWith)}
          live={liveOf(item.id)}
          look={look}
          fill={fill}
          now={now}
        />
      ) : (
        <LocalContinueCard
          item={item}
          activity={activityKind(continueWith)}
          look={look}
          fill={fill}
        />
      )}
      {before.length > 0 && look === 'beside' ? (
        <div className="mt-2 flex min-w-0 items-center gap-2 border-t border-slate-100 px-2 pt-2 dark:border-slate-700/70">
          <ul aria-label="Before That" className="grid min-w-0 flex-1 grid-cols-3 gap-2">
            {before.map((a) => (
              <li key={a.item.id} className="min-w-0" data-activity={activityKind(a)}>
                <BeforeRow activity={a} now={now} />
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </DashPanel>
  );
}

function ContinueCard({
  item,
  activity,
  live,
  look,
  fill,
  now,
}: CardShape & {
  item: ShownItem;
  activity: 'made' | 'opened';
  live: LiveInfo | null;
  now: number | null;
}) {
  const handle = useHomeItem(item);
  const at = shape({ look, fill });
  const { Link, bits, title } = handle;
  const site = siteOf(item.app);
  const presence =
    live?.kind === 'call' ? (
      <span className="inline-flex items-center gap-2 rounded-full bg-slate-900/80 py-1 pl-1 pr-3 text-[12px] font-semibold text-white shadow-lg backdrop-blur-sm">
        <Faces names={live.names.slice(0, live.people)} size={22} ring="ring-slate-900/80" />
        <span className="text-optical-line">{`${callWords(live)} ${live.people === 1 ? 'is' : 'are'} here`}</span>
      </span>
    ) : null;
  return (
    <div
      data-item-card={item.id}
      data-continue=""
      data-activity={activity}
      className={`group relative min-h-0 flex-1 gap-4 p-2 ${at.card}`}
      onContextMenu={handle.menu.onContextMenu}
      {...handle.drag}
    >
      <Link
        href={bits.href}
        aria-label={title}
        className={`relative block ${at.preview} overflow-hidden rounded-2xl border border-slate-200 transition duration-micro hover:border-brand-300 dark:border-slate-700 ${FOCUS_RING}`}
      >
        <HomePreview item={item} className="absolute inset-0 [&>*]:h-full [&>*]:w-full" />
        {presence ? <span className="absolute bottom-3 left-3">{presence}</span> : null}
        {live?.kind === 'edited' && now ? (
          <span className="absolute left-3 top-3">
            <LiveMark live={live} now={now} />
          </span>
        ) : null}
      </Link>
      <div className="flex min-w-0 flex-col justify-center gap-1.5 py-1">
        <span className={`flex min-w-0 items-center gap-1.5 text-[12.5px] font-semibold ${MUTED}`}>
          <AppMark app={item.app} size={14} />
          <span className="truncate">{`${kindWords(item.app).one} · ${site.name}`}</span>
        </span>
        <span className="flex min-w-0 items-center gap-1.5">
          <HomeItemName handle={handle} item={item} className={at.name} />
          <AiMark item={item} />
        </span>
        <ContinueFacts item={item} live={live} place={bits.place?.label ?? null} now={now} />
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <Link href={bits.href} aria-label={`Continue ${title}`} className={CONTINUE_BUTTON}>
            Continue
            <ArrowRightIcon size={15} />
          </Link>
          <span className="ml-auto">
            <HomeItemMenu handle={handle} item={item} reveal={false} />
          </span>
        </div>
      </div>
    </div>
  );
}

/** Where it lives, and who else is on it: "Design Team", "Edited by Priya 5 min ago". */
function ContinueFacts({
  item,
  live,
  place,
  now,
}: {
  item: ShownItem;
  live: LiveInfo | null;
  place: string | null;
  now: number | null;
}) {
  const lines: ReactNode[] = [];
  if (place) lines.push(<span key="place">{place}</span>);
  if (live?.kind === 'edited' && now)
    lines.push(
      <span key="edit" className="inline-flex items-center gap-1.5">
        {live.face ? <Faces names={[live.face]} size={18} /> : null}
        {`Edited by ${live.name ?? 'someone'} ${minutesAgo(live.at, now)}`}
      </span>,
    );
  else if (item.updatedAt > (item.lastOpenedAt ?? 0) && now)
    lines.push(<span key="changed">{`Changed ${relativeSince(item.updatedAt, now)}`}</span>);
  return <div className={`flex flex-col gap-1 text-[13px] leading-5 ${MUTED}`}>{lines}</div>;
}

function LocalContinueCard({
  item,
  activity,
  look,
  fill,
}: CardShape & {
  item: ThisBrowserItem;
  activity: 'made' | 'opened';
}) {
  const app = useLocalApp(item);
  const link = useLocalLink(item);
  const away = useLocalUnavailable(item);
  const title = item.title || 'Untitled';
  const at = shape({ look, fill });
  const drag = useThisBrowserDrag(item);
  return (
    <div
      {...drag}
      data-item-card={item.id}
      data-continue=""
      data-activity={activity}
      data-this-browser-card=""
      className={`relative min-h-0 flex-1 gap-4 p-2 ${at.card}`}
    >
      <a
        {...link}
        aria-label={title}
        className={`relative block ${at.preview} overflow-hidden rounded-2xl border border-slate-200 dark:border-slate-700 ${FOCUS_RING}`}
      >
        <LocalItemPreview item={item} iconSize={36} className="absolute inset-0" />
      </a>
      <div className="flex min-w-0 flex-col justify-center gap-1.5 py-1">
        <span className={`flex items-center gap-1.5 text-[12.5px] font-semibold ${MUTED}`}>
          <AppMark app={app} size={14} />
          {`${kindWords(app).one} · ${SIDEBAR_LABELS.thisBrowser}`}
        </span>
        <Tooltip label={title}>
          <span className={`truncate ${at.name}`}>{title}</span>
        </Tooltip>
        <div className="mt-2">
          {away ? (
            <span data-this-browser-away="" className={`text-[13px] ${MUTED}`}>
              {away}
            </span>
          ) : (
            <a {...link} aria-label={`Continue ${title}`} className={CONTINUE_BUTTON}>
              Continue
              <ArrowRightIcon size={15} />
            </a>
          )}
        </div>
      </div>
    </div>
  );
}

/** One of Before That's runner-ups: a small thumbnail, the name and when. */
function BeforeRow({ activity, now }: { activity: Activity<Candidate>; now: number | null }) {
  const item = activity.item;
  const index = isIndexItem(item);
  const local = index ? null : item;
  const app = useLocalApp(local);
  const link = useLocalLink(local);
  const title = item.title || 'Untitled';
  const body = (
    <>
      {index ? (
        <HomeThumb item={item} className="h-9 w-12" />
      ) : (
        <DogEarThumb app={app} className="h-9 w-12" fold={11}>
          <LocalItemPreview item={item} iconSize={14} className="h-full w-full" mark />
        </DogEarThumb>
      )}
      <span className="flex min-w-0 flex-col">
        <span className="truncate text-[13px] font-semibold leading-5 text-[#17153a] dark:text-slate-100">
          {title}
        </span>
        <span className={`truncate text-[11.5px] leading-4 ${MUTED}`}>
          {now ? relativeSince(activity.at, now) : ''}
        </span>
      </span>
    </>
  );
  const cls = `flex min-h-12 min-w-0 items-center gap-2 rounded-xl p-1.5 transition duration-micro hover:bg-slate-100 dark:hover:bg-slate-700/50 ${FOCUS_RING}`;
  // An indexed item gets the ⋯ menu, right-click, rename and drag every Home card has (owner, 2026-12-13).
  if (index) return <IndexBeforeRow item={item} body={body} cls={cls} />;
  return (
    <Tooltip label={title}>
      <a {...link} aria-label={title} className={cls}>
        {body}
      </a>
    </Tooltip>
  );
}

/** A runner-up from the index: Home's item handle, so its ⋯ menu sits on the row's right and Rename renames in place. */
function IndexBeforeRow({ item, body, cls }: { item: ShownItem; body: ReactNode; cls: string }) {
  const handle = useHomeItem(item);
  const { Link } = handle;
  return (
    <div
      data-item-card={item.id}
      className="group relative min-w-0"
      onContextMenu={handle.menu.onContextMenu}
      {...handle.drag}
    >
      {handle.renaming ? (
        <div className={`${cls} pr-1.5`}>
          <HomeItemName
            handle={handle}
            item={item}
            className="text-[13px] font-semibold leading-5 text-[#17153a] dark:text-slate-100"
          />
        </div>
      ) : (
        <Tooltip label={handle.title}>
          <Link href={handle.bits.href} aria-label={handle.title} className={`${cls} pr-9`}>
            {body}
          </Link>
        </Tooltip>
      )}
      {handle.renaming ? null : (
        <span className="absolute right-1 top-1/2 flex -translate-y-1/2">
          <HomeItemMenu handle={handle} item={item} className="!size-7" />
        </span>
      )}
    </div>
  );
}
