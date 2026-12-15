'use client';

// Bento Hero (docs/specs/026-plan/plan-board.md "The card layouts"): the cover behind the title, then the card's parts
// as tiles: its progress as rings, its dates as a strip of days, its people, pull requests, files and conversation,
// and its Details; under the tiles the type's tabs, where everything is edited. A card with no cover gets a hero
// drawn from its type's colour and glyph. Four tiles a row on a wide screen, two at ~450 px, one on a phone.
import {
  attachmentCover,
  itemAssignee,
  itemStatus,
  threadsInField,
  type ItemPerson,
} from '@liveplanner/items';
import { lucideGlyph } from '@liveplanner/ui';
import { lucideMessageSquare, lucideUsers } from '@liveworkspace/icons/lucide';
import { IMAGE_COVER_EDGE } from '@/lib/api/images';
import { PersonDisc } from '../PersonDisc';
import { usePlan } from '../PlanContext';
import { PlanTypeGlyph } from '../plan-type-glyph';
import { useCardThreadsContext } from '../threads/CardThreadsContext';
import { useImageUrl } from '../use-image-url';
import { dateStripOf, type DateStrip } from './card-layout-data';
import { BlockedChips, FileChips } from './DetailParts';
import { ProgressRings } from './ProgressParts';
import { DateStripView, PresenceDiscs } from './TimeParts';
import type { CardParts } from './card-parts';

const UsersIcon = lucideGlyph(lucideUsers, 13);
const ChatIcon = lucideGlyph(lucideMessageSquare, 13);

const TILE =
  'flex min-w-0 flex-col gap-2 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-900';
const TILE_HEADING =
  'flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400';

export default function BentoHero({ parts }: { parts: CardParts }) {
  const { item, mobile, maximised } = parts;
  const plan = usePlan();
  const done = plan?.statusPhases?.get(itemStatus(item) ?? '') === 'done';
  const strip = dateStripOf(item.fields['start'], item.fields['due'], parts.now, done);
  const assignee = itemAssignee(item);
  const presence = plan?.presence?.get(item.id);
  const status = parts.statusNames.get(itemStatus(item) ?? '');
  const progress =
    parts.progress.checklist || parts.progress.subtasks ? (
      <section aria-label="Progress" className={TILE}>
        <h3 className={TILE_HEADING}>Progress</h3>
        <ProgressRings progress={parts.progress} colour={parts.colour} />
      </section>
    ) : null;
  const dates = strip ? (
    <section aria-label="Dates" className={`${TILE} sm:col-span-2`}>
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
  const prs = parts.pullRequests ? <section className={TILE}>{parts.pullRequests}</section> : null;
  const files = parts.files.length ? (
    <section className={TILE}>
      <FileChips chips={parts.files} onAttachments={parts.onAttachments} />
    </section>
  ) : null;
  return (
    <>
      {parts.trailRow}
      {parts.header}
      <div data-card-layout="bento-hero" className="min-h-0 flex-1 overflow-y-auto pb-8">
        <Hero parts={parts} status={status} strip={strip} assignee={assignee} />
        <div className={`px-4 pt-4 sm:px-6 ${maximised ? 'mx-auto max-w-[72rem]' : ''}`}>
          {parts.banner}
          <div className="grid grid-cols-1 gap-3 min-[420px]:grid-cols-2 lg:grid-cols-4">
            {progress}
            {dates}
            {people}
            <ConversationTile parts={parts} />
            {prs}
            {files}
            {mobile ? null : (
              <section aria-label={parts.detailsLabel} className={`${TILE} lg:col-span-2`}>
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
}: {
  parts: CardParts;
  status: string | undefined;
  strip: DateStrip | null;
  assignee: ItemPerson | undefined;
}) {
  const { item, type, mobile } = parts;
  const plan = usePlan();
  const cover = attachmentCover(item);
  const scope = plan?.itemsScope;
  const shown = useImageUrl(scope, cover?.id ?? null, IMAGE_COVER_EDGE);
  const picture = shown.state === 'shown' ? shown.url : null;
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
      <div className="flex flex-wrap items-center gap-1.5 text-[12px] font-medium text-white">
        {status ? (
          <span className="rounded-full bg-white/20 px-2.5 py-1 backdrop-blur">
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
    </div>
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
    <section aria-label="Conversation" className={`${TILE} sm:col-span-2`}>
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
              id: newest.authorId ?? newest.authorName,
              name: newest.authorName,
              color: newest.authorColor,
            }}
          />
          <p className="line-clamp-3 min-w-0 text-[13px] text-slate-700 [overflow-wrap:anywhere] dark:text-slate-200">
            <span className="font-semibold">{newest.authorName}</span> {newest.text}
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
