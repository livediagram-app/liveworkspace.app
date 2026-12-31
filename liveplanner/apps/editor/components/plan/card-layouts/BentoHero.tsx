'use client';

// Bento Hero (docs/specs/026-plan/plan-board.md "The card layouts"): the cover behind the title, then the card's parts
// as tiles: its description with its pictures' thumbnails, its progress as rings, its dates as a strip of days, its
// people, pull requests, files and conversation, and its Details; under the tiles the type's tabs, where everything is edited. A card with no cover gets a hero
// drawn from its type's colour and glyph. Four tiles a row on a wide screen, two at ~450 px, one on a phone; Details
// takes the last row whole, so a short row before it leaves no hole.
import { commentAgentOf } from '@liveworkspace/model-core/comment-ai';
import {
  attachmentCover,
  itemAttachments,
  itemAssignee,
  itemStatus,
  threadsInField,
  type ItemPerson,
} from '@liveplanner/items';
import { lucideGlyph } from '@liveplanner/ui';
import { useMemo } from 'react';
import { cardPreviewText } from '@liveplanner/project';
import { lucideAlignLeft, lucideMessageSquare, lucideUsers } from '@liveworkspace/icons/lucide';
import { LinkedText } from '@liveworkspace/ui/linked-text';
import { IMAGE_COVER_EDGE, IMAGE_THUMB_EDGE } from '@/lib/api/images';
import { PersonDisc } from '../PersonDisc';
import { usePlan } from '../PlanContext';
import { PlanTypeGlyph } from '../plan-type-glyph';
import { useCardThreadsContext } from '../threads/CardThreadsContext';
import { useImageUrl } from '../use-image-url';
import { useCardImageViewer, viewerOpener } from '../CardImageViewer';
import { dateStripOf, type DateStrip } from './card-layout-data';
import { BlockedChips, FileChips } from './DetailParts';
import { ProgressRings } from './ProgressParts';
import { InboxMoved, movedMark } from './StatusTrack';
import { DateStripView, PresenceDiscs } from './TimeParts';
import type { CardParts } from './card-parts';
import { useInboxFocus } from '../inbox-focus';
import { prefersReducedMotion } from '@liveworkspace/workbench/lib/motion-preference';

const UsersIcon = lucideGlyph(lucideUsers, 13);
const ChatIcon = lucideGlyph(lucideMessageSquare, 13);
const TextIcon = lucideGlyph(lucideAlignLeft, 13);
// The thumbnails the Description tile shows, after which it says how many more.
export const DESCRIPTION_THUMBS_MAX = 4;

const TILE =
  'flex min-w-0 flex-col gap-2 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-900';
// A tile holding a part built for the Details column: drop that column's rule and gap above it, and take no room at
// all when the part draws nothing (a card with no pull requests).
const PART_TILE = `${TILE} empty:hidden [&>section]:mt-0 [&>section]:border-t-0 [&>section]:pt-0`;
// The tiles' grid, by the panel's own width (a container query, so a narrow panel on a wide window stacks too): one
// column below 640 px, two from there, four from 56 rem (the usual 60 rem panel). A wide tile spans two once there
// are two.
export const BENTO_GRID =
  'grid grid-flow-row-dense grid-cols-1 gap-3 @min-[640px]/bento:grid-cols-2 @min-[56rem]/bento:grid-cols-4';
const WIDE_TILE = '@min-[640px]/bento:col-span-2';
const TILE_HEADING =
  'flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400';

export default function BentoHero({ parts }: { parts: CardParts }) {
  const { item, mobile, maximised } = parts;
  const plan = usePlan();
  const done = plan?.statusPhases?.get(itemStatus(item) ?? '') === 'done';
  const strip = dateStripOf(item.fields['start'], item.fields['due'], parts.now, done);
  const assignee = itemAssignee(item);
  const presence = plan?.presence?.get(item.id);
  const current = itemStatus(item) ?? '';
  const status = parts.statusNames.get(current);
  // The Inbox's status move, marked on the hero's status pill, the one place Bento Hero shows the card's state.
  const moved = movedMark(
    useInboxFocus(),
    status ? [{ status: current, name: status }] : [],
    parts.now,
    (st) => parts.statusNames.get(st),
  );
  const progress =
    parts.progress.checklist || parts.progress.subtasks ? (
      <section aria-label="Progress" className={TILE}>
        <h3 className={TILE_HEADING}>Progress</h3>
        <ProgressRings progress={parts.progress} colour={parts.colour} />
      </section>
    ) : null;
  const dates = strip ? (
    <section aria-label="Dates" className={`${TILE} ${WIDE_TILE}`}>
      <h3 className={TILE_HEADING}>Dates</h3>
      <DateStripView strip={strip} colour={parts.colour} />
    </section>
  ) : null;
  const people = (
    <section aria-label="People" className={TILE}>
      <h3 className={TILE_HEADING}>
        <UsersIcon aria-hidden />
        People
      </h3>
      {assignee ? (
        <Person person={assignee} role="Assignee" />
      ) : (
        <p className="text-[13px] text-slate-500 dark:text-slate-400">
          Unassigned: pick someone under Assignee.
        </p>
      )}
      <PresenceDiscs presence={presence} />
      {parts.madeChanged}
    </section>
  );
  const prs = parts.pullRequests ? <div className={PART_TILE}>{parts.pullRequests}</div> : null;
  // The pictures are the Description tile's thumbnails; the Files tile keeps the rest (files, links, Sent From).
  const fileChips = parts.files.filter((c) => c.kind !== 'picture');
  const files = fileChips.length ? (
    <div className={PART_TILE}>
      <FileChips chips={fileChips} onAttachments={parts.onAttachments} />
    </div>
  ) : null;
  return (
    <>
      {parts.trailRow}
      {parts.header}
      <div
        data-card-layout="bento-hero"
        className="@container/bento min-h-0 flex-1 overflow-y-auto pb-8"
      >
        <Hero parts={parts} status={status} strip={strip} assignee={assignee} moved={moved} />
        <div className={`px-4 pt-4 sm:px-6 ${maximised ? 'mx-auto max-w-[72rem]' : ''}`}>
          {parts.banner}
          <div data-bento-grid="" className={BENTO_GRID}>
            <DescriptionTile parts={parts} />
            {progress}
            {dates}
            {people}
            <ConversationTile parts={parts} />
            {prs}
            {files}
            {mobile ? null : (
              <section aria-label={parts.detailsLabel} className={`${TILE} col-span-full`}>
                {parts.detailsHeading}
                {parts.detailRows}
                {parts.repeatLine}
              </section>
            )}
          </div>
          <div className="mt-6">
            {parts.tabBar}
            {parts.tabPanel}
          </div>
        </div>
      </div>
      {parts.composer()}
      {parts.repeatDialog}
    </>
  );
}

function Person({ person, role }: { person: ItemPerson; role: string }) {
  return (
    <div className="flex min-w-0 items-center gap-2">
      <PersonDisc person={person} />
      <span className="flex min-w-0 flex-col leading-tight">
        <span className="truncate text-[13px] font-medium text-slate-800 dark:text-slate-100">
          {person.name}
        </span>
        <span className="text-[11px] text-slate-500 dark:text-slate-400">{role}</span>
      </span>
    </div>
  );
}

function Hero({
  parts,
  status,
  strip,
  assignee,
  moved,
}: {
  parts: CardParts;
  status: string | undefined;
  strip: DateStrip | null;
  assignee: ItemPerson | undefined;
  moved: ReturnType<typeof movedMark>;
}) {
  const { item, type, mobile } = parts;
  const plan = usePlan();
  const cover = attachmentCover(item);
  const scope = plan?.itemsScope;
  const shown = useImageUrl(scope, cover?.id ?? null, IMAGE_COVER_EDGE);
  const picture = shown.state === 'shown' ? shown.url : null;
  const chips = (
    <div className="flex flex-wrap items-center gap-1.5 text-[12px] font-medium text-white">
      {status ? (
        <span
          className={`rounded-full bg-white/20 px-2.5 py-1 backdrop-blur ${moved?.to ? 'ring-2 ring-amber-400' : ''}`}
        >
          <span className="text-optical-line">{status}</span>
        </span>
      ) : null}
      {strip ? (
        <span className="rounded-full bg-white/20 px-2.5 py-1 backdrop-blur">
          <span className="text-optical-line">{strip.text}</span>
        </span>
      ) : null}
      {assignee ? (
        <span className="rounded-full bg-white/20 px-2.5 py-1 backdrop-blur">
          <span className="text-optical-line">{assignee.name}</span>
        </span>
      ) : null}
      <BlockedChips blockers={parts.blockers} onOpen={parts.onOpen} />
    </div>
  );
  return (
    <div
      data-card-hero={picture ? 'cover' : 'drawn'}
      className="relative isolate flex min-h-[168px] flex-col justify-end overflow-hidden px-4 pb-4 pt-10 sm:px-6"
      style={{
        backgroundColor: parts.colour,
        backgroundImage: picture
          ? undefined
          : `radial-gradient(120% 140% at 100% 0%, rgba(255,255,255,0.28), transparent 55%), linear-gradient(135deg, ${parts.colour}, rgba(15,23,42,0.85))`,
      }}
    >
      {picture ? (
        <img
          src={picture}
          alt=""
          draggable={false}
          className="absolute inset-0 -z-10 h-full w-full object-cover"
        />
      ) : (
        <span
          aria-hidden
          className="pointer-events-none absolute -right-6 -top-6 -z-10 text-white opacity-15"
        >
          <PlanTypeGlyph glyph={type.glyph} size={180} color="#ffffff" />
        </span>
      )}
      <span
        aria-hidden
        className="absolute inset-0 -z-10 bg-gradient-to-t from-slate-950/80 via-slate-950/30 to-transparent"
      />
      {parts.title(mobile ? 'lg' : 'xl', true)}
      {moved ? (
        <InboxMoved text={moved.text} className="mt-2">
          {chips}
        </InboxMoved>
      ) : (
        chips
      )}
    </div>
  );
}

// The description tile (two tiles wide): the description's words, plain and clamped, and the card's pictures as
// thumbnails under them (the cover first), the way to the tab where both are edited. Nothing when the type offers
// no description and the card holds no pictures, or both are empty.
export function DescriptionTile({ parts }: { parts: CardParts }) {
  const raw = parts.item.fields['description'];
  const text = typeof raw === 'string' ? raw : '';
  const plain = useMemo(() => cardPreviewText(text), [text]);
  const offered = parts.type.fields.includes('description');
  const viewer = useCardImageViewer();
  const pictures = itemAttachments(parts.item)
    .slice()
    .sort((a, b) => Number(Boolean(b.cover)) - Number(Boolean(a.cover)));
  const words = offered ? plain : '';
  if (!words && pictures.length === 0) return null;
  const tab = parts.tabOf(words ? 'description' : 'attachments') ?? parts.tabOf('description');
  // Open Pictures opens them full screen, from the first (plan-board.md "Viewing a card's pictures"); Open Description
  // goes to the tab where it is edited, brought into sight under the tiles (on its own the tab changed out of view,
  // usually to the one already open, so the press showed nothing).
  const first = pictures[0];
  const goToTab = (id: string) => {
    parts.pickTab(id);
    requestAnimationFrame(() =>
      document
        .getElementById(`item-${parts.item.id}-panel-${id}`)
        ?.scrollIntoView({ block: 'start', behavior: prefersReducedMotion() ? 'auto' : 'smooth' }),
    );
  };
  const openWords = words ? 'Open Description' : 'Open Pictures';
  const open =
    !words && first && viewer ? () => viewer.open(first.id) : tab ? () => goToTab(tab) : null;
  const shown = pictures.slice(0, DESCRIPTION_THUMBS_MAX);
  const more = pictures.length - shown.length;
  return (
    <section
      aria-label="Description"
      data-card-description-tile=""
      className={`${TILE} min-[420px]:col-span-2`}
    >
      <h3 className={TILE_HEADING}>
        <TextIcon aria-hidden />
        Description
      </h3>
      {words ? (
        <p className="line-clamp-4 text-[13px] leading-relaxed text-slate-700 [overflow-wrap:anywhere] dark:text-slate-200">
          {words}
        </p>
      ) : null}
      {shown.length ? (
        <ul aria-label="Pictures" className="flex flex-wrap gap-2">
          {shown.map((a, i) => (
            <li key={a.id}>
              {parts.sample ? (
                <SampleThumb name={a.name} colour={parts.colour} drawing={i} />
              ) : (
                <Thumb id={a.id} name={a.name} />
              )}
            </li>
          ))}
          {more > 0 ? (
            <li className="flex size-16 items-center justify-center rounded-lg bg-slate-100 text-[12px] font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300">
              +{more}
            </li>
          ) : null}
        </ul>
      ) : null}
      {open ? (
        <button
          type="button"
          onClick={open}
          className="-mx-1.5 mt-auto w-fit cursor-pointer rounded-md px-1.5 py-1 text-[12px] font-medium text-brand-700 transition hover:bg-brand-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 pointer-coarse:py-2 dark:text-brand-300 dark:hover:bg-brand-500/10"
        >
          {openWords}
        </button>
      ) : null}
    </section>
  );
}

// A sample card's picture (the type editor's Layout tab): a small drawing in the type's colour, never fetched and never
// blank, so it reads as a picture rather than one still loading. Three drawings by place: a scene, a chart, a screen.
const SAMPLE_DRAWINGS = [
  // A scene: a sun over two hills.
  <>
    <circle cx="44" cy="18" r="7" fill="currentColor" opacity="0.55" />
    <path d="M0 64V44l18-16 14 12 12-10 20 18v16Z" fill="currentColor" />
  </>,
  // A chart: four bars rising.
  <>
    <rect x="10" y="38" width="8" height="18" rx="2" fill="currentColor" opacity="0.55" />
    <rect x="22" y="28" width="8" height="28" rx="2" fill="currentColor" opacity="0.7" />
    <rect x="34" y="20" width="8" height="36" rx="2" fill="currentColor" opacity="0.85" />
    <rect x="46" y="12" width="8" height="44" rx="2" fill="currentColor" />
  </>,
  // A screen: a header bar, an image block and lines of text.
  <>
    <rect x="8" y="8" width="48" height="8" rx="2" fill="currentColor" />
    <rect x="8" y="22" width="22" height="20" rx="2" fill="currentColor" opacity="0.55" />
    <rect x="34" y="24" width="22" height="4" rx="2" fill="currentColor" opacity="0.7" />
    <rect x="34" y="32" width="16" height="4" rx="2" fill="currentColor" opacity="0.7" />
    <rect x="8" y="48" width="48" height="4" rx="2" fill="currentColor" opacity="0.4" />
  </>,
] as const;

function SampleThumb({ name, colour, drawing }: { name: string; colour: string; drawing: number }) {
  return (
    <span
      role="img"
      aria-label={name}
      data-sample-thumb=""
      className="relative block size-16 overflow-hidden rounded-lg ring-1 ring-slate-200 dark:ring-slate-700"
      style={{ backgroundColor: `color-mix(in oklab, ${colour} 14%, transparent)`, color: colour }}
    >
      <svg aria-hidden viewBox="0 0 64 64" className="absolute inset-0 size-full">
        {SAMPLE_DRAWINGS[drawing % SAMPLE_DRAWINGS.length]}
      </svg>
    </span>
  );
}

// One picture's thumbnail, a quiet square while it loads or when it cannot; pressing it opens the picture in the card's
// image viewer (plan-board.md "Viewing a card's pictures").
function Thumb({ id, name }: { id: string; name: string }) {
  const plan = usePlan();
  const shown = useImageUrl(plan?.itemsScope, id, IMAGE_THUMB_EDGE);
  const viewer = useCardImageViewer();
  const face = <ThumbFace shown={shown} name={name} />;
  if (!viewer) return face;
  return (
    <button
      type="button"
      {...viewerOpener(viewer, id)}
      className="block cursor-zoom-in rounded-lg transition hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2 motion-reduce:transition-none dark:focus-visible:ring-offset-slate-900"
    >
      {face}
    </button>
  );
}

function ThumbFace({ shown, name }: { shown: ReturnType<typeof useImageUrl>; name: string }) {
  return shown.state === 'shown' ? (
    <img
      src={shown.url}
      alt={name}
      draggable={false}
      className="size-16 rounded-lg object-cover ring-1 ring-slate-200 dark:ring-slate-700"
    />
  ) : (
    <span
      role="img"
      aria-label={name}
      className="block size-16 rounded-lg bg-slate-100 dark:bg-slate-800"
    />
  );
}

// The conversation tile: how many threads are open, the newest comment, and the way to them.
function ConversationTile({ parts }: { parts: CardParts }) {
  const ctx = useCardThreadsContext();
  if (!ctx || !parts.commentsField || parts.practice) return null;
  const threads = threadsInField(
    ctx.threads.threadsOf(parts.item.id),
    parts.type,
    parts.commentsField,
  );
  const open = threads.filter((t) => !t.resolved);
  const newest = threads
    .flatMap((t) => t.comments)
    .reduce<(typeof threads)[number]['comments'][number] | null>(
      (a, c) => (!a || c.createdAt > a.createdAt ? c : a),
      null,
    );
  const tab = parts.tabOf(parts.commentsField);
  return (
    <section aria-label="Conversation" className={`${TILE} ${WIDE_TILE}`}>
      <h3 className={TILE_HEADING}>
        <ChatIcon aria-hidden />
        Conversation
        <span className="ml-auto font-normal normal-case tracking-normal">
          {open.length === 1 ? '1 open thread' : `${open.length} open threads`}
        </span>
      </h3>
      {newest ? (
        <div className="flex min-w-0 gap-2">
          <PersonDisc
            person={{
              id: commentAgentOf(newest) ?? newest.authorId ?? newest.authorName,
              name: commentAgentOf(newest) ?? newest.authorName,
              color: newest.authorColor,
            }}
          />
          <p className="line-clamp-3 min-w-0 text-[13px] text-slate-700 [overflow-wrap:anywhere] dark:text-slate-200">
            <span className="font-semibold">{commentAgentOf(newest) ?? newest.authorName}</span>{' '}
            <LinkedText text={newest.text} />
          </p>
        </div>
      ) : (
        <p className="text-[13px] text-slate-500 dark:text-slate-400">
          No comments yet. Start one below.
        </p>
      )}
      {tab && threads.length ? (
        <button
          type="button"
          onClick={() => parts.pickTab(tab)}
          className="-mx-1.5 mt-auto w-fit cursor-pointer rounded-md px-1.5 py-1 text-[12px] font-medium text-brand-700 transition hover:bg-brand-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 pointer-coarse:py-2 dark:text-brand-300 dark:hover:bg-brand-500/10"
        >
          Open Conversation
        </button>
      ) : null}
    </section>
  );
}
