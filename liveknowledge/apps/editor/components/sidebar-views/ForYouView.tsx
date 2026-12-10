'use client';

// For You (docs/specs/030-knowledgebase/sidebar-views.md "For You"): what is waiting on the person, most pressing
// first, in folding groups; each row says what it is and why it is here, and offers one action and Snooze. With a
// mouse the two show on the row's hover or focus, their room always kept; on a touch screen the action is always there
// and Snooze is in the row's "…".
import { useCallback, useState, type ReactNode } from 'react';
import { useEditorChrome, useEditorChromeStore } from '@/app/document/[id]/EditorContext';
import { useKnowledgeActions } from '@/components/knowledge/usePageKnowledge';
import { useAskSession } from '@/components/ask/useAskSession';
import { selectPage } from '@/components/page-tree/select-page';
import { useToast } from '@/hooks/ui/useToast';
import { apiDismissKnowledgeQuestion } from '@/lib/api/knowledge';
import { draftPageForQuestion } from '@/lib/knowledge-ask/make-page';
import {
  nextReviewLine,
  type ForYouAction,
  type ForYouItem,
  type ForYouKind,
  type ForYouSection,
} from '@/lib/knowledge/for-you';
import { firstSuggestionOf, suggestionsView } from '@/lib/knowledge/page-suggestions-view';
import {
  nextMondayNine,
  sidebarViewStore,
  useSidebarViewState,
  type ForYouGroup,
} from '@/lib/knowledge/sidebar-view-store';
import { wantTitleFocus } from '@/lib/page-title-focus';
import { track } from '@/lib/telemetry';
import { questionKey } from '@liveknowledge/knowledge';
import { HoverCard, Tooltip } from '@liveknowledge/ui';
import {
  MenuActionRow,
  PortalMenu,
} from '@liveworkspace/workbench/components/primitives/PortalMenu';
import { toastName } from '@liveworkspace/workbench/lib/toast-name';
import type { ForYou } from './useForYou';
import {
  ApprovalGlyph,
  CaughtUpIcon,
  DueGlyph,
  FoldIcon,
  QuestionGlyph,
  ReadingGlyph,
  RecentGlyph,
  RowMoreIcon,
  SnoozeIcon,
  SuggestionGlyph,
  WatchingGlyph,
} from './sidebar-view-icons';

const GROUP_TITLE: Record<ForYouGroup, string> = {
  waiting: 'Waiting on You',
  due: 'Due for Review',
  reading: 'Required Reading',
  watching: 'Watching',
  jump: 'Jump Back In',
};

// Each kind's tile: a 22 px square in its tint, the glyph in its deeper shade.
const TILE: Record<ForYouKind, { glyph: ReactNode; tint: string }> = {
  approval: {
    glyph: <ApprovalGlyph />,
    tint: 'bg-sky-100 text-sky-700 dark:bg-sky-500/15 dark:text-sky-300',
  },
  suggestions: {
    glyph: <SuggestionGlyph />,
    tint: 'bg-violet-100 text-violet-700 dark:bg-violet-500/15 dark:text-violet-300',
  },
  question: {
    glyph: <QuestionGlyph />,
    tint: 'bg-rose-100 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300',
  },
  due: {
    glyph: <DueGlyph />,
    tint: 'bg-amber-100 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300',
  },
  reading: {
    glyph: <ReadingGlyph />,
    tint: 'bg-lime-100 text-lime-700 dark:bg-lime-500/15 dark:text-lime-300',
  },
  watching: {
    glyph: <WatchingGlyph />,
    tint: 'bg-slate-200/80 text-slate-600 dark:bg-slate-700/70 dark:text-slate-300',
  },
  jump: {
    glyph: <RecentGlyph />,
    tint: 'bg-slate-200/80 text-slate-600 dark:bg-slate-700/70 dark:text-slate-300',
  },
};

const pascal = (word: string) =>
  word.replace(/(^|-)(\w)/g, (_m: string, _d: string, c: string) => c.toUpperCase());
/** The telemetry token of an action on a kind: ForYouDueVerify, ForYouQuestionWrite, ForYouApprovalSnooze. */
const forYouToken = (kind: ForYouKind, action: string) => `ForYou${pascal(kind)}${pascal(action)}`;

const ACTION_LABEL: Record<ForYouAction, string> = {
  review: 'Review',
  write: 'Write',
  verify: 'Verify',
  read: 'Read',
  open: 'Open',
};

const ACTION_BUTTON =
  'shrink-0 cursor-pointer rounded-md border border-slate-200 bg-white font-medium text-slate-700 motion-safe:transition-colors motion-safe:duration-micro hover:border-brand-300 hover:bg-brand-50 hover:text-brand-700 focus-visible:outline-2 focus-visible:outline-brand-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:border-brand-400/60 dark:hover:bg-brand-500/20 dark:hover:text-brand-100';
const ICON_BUTTON =
  'flex shrink-0 cursor-pointer items-center justify-center rounded-md text-slate-500 motion-safe:transition-colors motion-safe:duration-micro hover:bg-slate-200/70 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-brand-600 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100';

/** What pressing a row, or its action, does: one place, so the row and its button never disagree. */
function useForYouActions(onOpened?: () => void) {
  const chrome = useEditorChromeStore();
  const toast = useToast();
  const documentId = useEditorChrome((s) => s.documentId);
  const { verify } = useKnowledgeActions();
  const session = useAskSession();
  const open = useCallback(
    (tab: string) => {
      selectPage(chrome.get(), tab);
      onOpened?.();
    },
    [chrome, onOpened],
  );

  const write = useCallback(
    (question: string) => {
      if (!session?.rights.makePages) return;
      const made = draftPageForQuestion(chrome.get(), { question });
      if (!made.ok) {
        toast.error(made.reason);
        return;
      }
      track('Tab', 'Created', 'FromForYou');
      // The question has a page now: it leaves For You and Insights' Needs Attention.
      const key = questionKey(question);
      if (key && session.rights.resolve)
        void apiDismissKnowledgeQuestion(session.who, session.documentId, key).catch(
          () => undefined,
        );
      wantTitleFocus(made.id);
      open(made.id);
    },
    [chrome, session, toast, open],
  );

  const act = useCallback(
    (item: ForYouItem, action: ForYouAction | 'row') => {
      track('UI', 'Used', forYouToken(item.kind, action));
      if (item.kind === 'question') return item.question ? write(item.question) : undefined;
      const tab = item.tab;
      if (!tab) return;
      if (action === 'verify') {
        verify(tab);
        const page = toastName(chrome.get().tabs.find((t) => t.id === tab)?.name) ?? 'the page';
        toast.success(`Verified ${page}.`);
        return;
      }
      if (item.kind === 'suggestions' && action !== 'row')
        suggestionsView.ask(firstSuggestionOf(tab));
      open(tab);
    },
    [chrome, toast, verify, write, open],
  );

  const snooze = useCallback(
    (item: ForYouItem) => {
      if (!documentId) return;
      const until = nextMondayNine(Date.now());
      sidebarViewStore.snooze(documentId, item.key, until);
      track('UI', 'Used', forYouToken(item.kind, 'snooze'));
      const what = item.kind === 'question' ? 'the question' : (toastName(item.title) ?? 'it');
      toast.action({
        key: `for-you-snooze-${item.key}`,
        message: `Snoozed ${what} until Monday.`,
        actions: [
          {
            label: 'Undo',
            ariaLabel: `Undo snoozing ${item.title}`,
            onSelect: () => {
              track('UI', 'Used', forYouToken(item.kind, 'undo'));
              sidebarViewStore.unsnooze(documentId, item.key);
              // Answered, it goes at once: the row it speaks of is back.
              toast.dismissAction(`for-you-snooze-${item.key}`);
            },
          },
        ],
      });
    },
    [documentId, toast],
  );
  return { act, snooze, canWrite: !!session?.rights.makePages };
}

function Tile({ kind }: { kind: ForYouKind }) {
  const tile = TILE[kind];
  return (
    <span
      aria-hidden
      className={`flex h-[22px] w-[22px] shrink-0 items-center justify-center rounded-md ${tile.tint}`}
    >
      {tile.glyph}
    </span>
  );
}

function ForYouRow({
  item,
  touch,
  active,
  actions,
}: {
  item: ForYouItem;
  touch: boolean;
  active: boolean;
  actions: ReturnType<typeof useForYouActions>;
}) {
  const [menuAnchor, setMenuAnchor] = useState<HTMLElement | null>(null);
  const menu = menuAnchor !== null;
  const action = item.kind === 'question' && !actions.canWrite ? null : item.action;
  const snoozes = item.counts || item.kind === 'watching';
  // The whole row opens the page; its buttons are its own, laid over it so the row is one target and never a
  // button inside a button.
  return (
    <li
      data-for-you-row={item.kind}
      data-for-you-key={item.key}
      className={`group/row relative flex items-center gap-2.5 rounded-lg px-2 motion-safe:transition-[background-color,opacity] motion-safe:duration-150 motion-safe:starting:opacity-0 ${
        touch ? 'min-h-14 py-2' : 'min-h-11 py-1.5'
      } ${active ? 'bg-slate-200/60 dark:bg-slate-800/70' : 'hover:bg-slate-200/50 focus-within:bg-slate-200/50 dark:hover:bg-slate-800/60 dark:focus-within:bg-slate-800/60'}`}
    >
      {/* The full title, for a row too narrow to show it: on hover and on the row's keyboard focus. The row's button
          sits inside, laid over the whole row (the li holds its position), so pointing anywhere but the actions counts. */}
      <Tooltip label={item.title}>
        <span className="flex min-w-0 flex-1 items-center gap-2.5">
          <button
            type="button"
            onClick={() => actions.act(item, 'row')}
            aria-current={active ? 'page' : undefined}
            className="absolute inset-0 cursor-pointer rounded-lg focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand-600"
            aria-label={item.reason ? `${item.title}, ${item.reason}` : item.title}
          />
          <Tile kind={item.kind} />
          {/* With a mouse the actions lie over the row's end: the text keeps the whole width at rest and fades
              out under them while they show, so nothing moves. */}
          <span
            className={`pointer-events-none min-w-0 flex-1 ${
              !touch && (action || snoozes)
                ? 'group-hover/row:[mask-image:linear-gradient(to_left,transparent_5.75rem,black_7.25rem)] group-focus-within/row:[mask-image:linear-gradient(to_left,transparent_5.75rem,black_7.25rem)]'
                : ''
            }`}
          >
            <span
              className={`block truncate font-medium text-slate-900 dark:text-slate-100 ${touch ? 'text-[15px]' : 'text-[13px]'}`}
            >
              {item.title}
            </span>
            {item.reason ? (
              <span
                className={`mt-px block truncate text-slate-600 dark:text-slate-400 ${touch ? 'text-[13px]' : 'text-xs'}`}
              >
                {item.fresh ? (
                  <span
                    role="img"
                    aria-label="New"
                    className="mr-1 inline-block h-1.5 w-1.5 -translate-y-px rounded-full bg-brand-600 align-middle dark:bg-brand-400"
                  />
                ) : null}
                {item.reason}
              </span>
            ) : null}
          </span>
        </span>
      </Tooltip>
      {touch ? (
        <span className="relative flex shrink-0 items-center gap-1">
          {action ? (
            <button
              type="button"
              onClick={() => actions.act(item, action)}
              className={`${ACTION_BUTTON} h-11 min-w-[4.75rem] px-3.5 text-sm`}
            >
              {ACTION_LABEL[action]}
            </button>
          ) : null}
          {snoozes ? (
            <button
              type="button"
              aria-label={`More for ${item.title}`}
              aria-haspopup="menu"
              aria-expanded={menu}
              onClick={(e) => setMenuAnchor(e.currentTarget)}
              className={`${ICON_BUTTON} h-11 w-11`}
            >
              <RowMoreIcon />
            </button>
          ) : null}
          {menu ? (
            <PortalMenu
              anchor={menuAnchor}
              placement="below"
              onClose={() => setMenuAnchor(null)}
              label={`More for ${item.title}`}
            >
              <MenuActionRow
                plain
                label="Snooze Until Monday"
                icon={<SnoozeIcon />}
                onClick={() => {
                  setMenuAnchor(null);
                  actions.snooze(item);
                }}
              />
            </PortalMenu>
          ) : null}
        </span>
      ) : action || snoozes ? (
        // With a mouse: shown on the row's hover or focus, laid over the row's end (the text fades under them).
        <span className="absolute inset-y-0 right-2 flex items-center gap-0.5 opacity-0 motion-safe:transition-opacity motion-safe:duration-150 group-hover/row:opacity-100 group-focus-within/row:opacity-100">
          {action ? (
            <button
              type="button"
              onClick={() => actions.act(item, action)}
              className={`${ACTION_BUTTON} h-7 px-2 text-xs`}
            >
              {ACTION_LABEL[action]}
            </button>
          ) : null}
          {snoozes ? (
            <HoverCard title="Snooze" description="Hides it here until Monday at 9:00.">
              <button
                type="button"
                aria-label={`Snooze ${item.title} until Monday`}
                onClick={() => actions.snooze(item)}
                className={`${ICON_BUTTON} h-7 w-7`}
              >
                <SnoozeIcon />
              </button>
            </HoverCard>
          ) : null}
        </span>
      ) : null}
    </li>
  );
}

function GroupHeader({
  section,
  folded,
  onToggle,
  touch,
  freshCount,
}: {
  section: ForYouSection;
  folded: boolean;
  onToggle: () => void;
  touch: boolean;
  freshCount: number;
}) {
  const { group, items, progress } = section;
  // The count beside a title: Watching's says how many are new; the others how many they hold.
  const aside =
    group === 'watching'
      ? freshCount > 0
        ? `${freshCount} new`
        : null
      : group === 'reading' && progress
        ? `${progress.read} of ${progress.asked} read`
        : group === 'jump'
          ? null
          : String(items.length);
  return (
    <div className="px-1">
      <button
        type="button"
        aria-expanded={!folded}
        onClick={onToggle}
        data-for-you-group={group}
        className={`flex w-full cursor-pointer items-center gap-1.5 rounded-md px-1.5 text-left text-xs font-semibold text-slate-500 motion-safe:transition-colors motion-safe:duration-micro hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-brand-600 dark:text-slate-400 dark:hover:text-slate-100 ${touch ? 'h-11' : 'h-7'}`}
      >
        <span
          aria-hidden
          className={`flex text-slate-400 motion-safe:transition-transform motion-safe:duration-150 ${folded ? '-rotate-90' : ''}`}
        >
          <FoldIcon />
        </span>
        <span className="flex-1 truncate">{GROUP_TITLE[group]}</span>
        {aside ? (
          <span
            className={`font-medium tabular-nums ${group === 'watching' ? 'text-brand-700 dark:text-brand-300' : 'text-slate-500 dark:text-slate-400'}`}
          >
            {aside}
          </span>
        ) : null}
      </button>
      {/* Required Reading's progress, as a bar under its heading. */}
      {group === 'reading' && progress && !folded ? (
        <div
          role="progressbar"
          aria-label="Required Reading read"
          aria-valuemin={0}
          aria-valuemax={progress.asked}
          aria-valuenow={progress.read}
          className="mx-1.5 mb-1 mt-0.5 h-1 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800"
        >
          <div
            className="h-full rounded-full bg-lime-500 motion-safe:transition-[width] motion-safe:duration-200 dark:bg-lime-400"
            style={{ width: `${(progress.read / Math.max(1, progress.asked)) * 100}%` }}
          />
        </div>
      ) : null}
    </div>
  );
}

function CaughtUp({ nextReviewAt, now }: { nextReviewAt: number | undefined; now: number }) {
  return (
    <div
      data-for-you-caught-up=""
      className="mx-2 mb-1 mt-1 flex items-start gap-3 rounded-xl border border-slate-200 bg-white px-3.5 py-3 dark:border-slate-800 dark:bg-slate-900/60"
    >
      <span
        aria-hidden
        className="mt-px flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-brand-50 text-brand-700 dark:bg-brand-500/20 dark:text-brand-200"
      >
        <CaughtUpIcon />
      </span>
      <span className="min-w-0">
        <span className="block text-[13px] font-semibold text-slate-900 dark:text-slate-100">
          You’re all caught up
        </span>
        <span className="mt-0.5 block text-xs text-slate-600 dark:text-slate-400">
          {nextReviewAt !== undefined
            ? nextReviewLine(nextReviewAt, now)
            : 'Nothing is waiting on you.'}
        </span>
      </span>
    </div>
  );
}

function Skeleton() {
  return (
    <div aria-hidden className="space-y-1 px-2 pt-1">
      {[0, 1, 2].map((i) => (
        <div key={i} className="flex h-11 items-center gap-2.5 px-2">
          <span className="h-[22px] w-[22px] rounded-md bg-slate-200 motion-safe:animate-pulse dark:bg-slate-800" />
          <span className="flex-1 space-y-1.5">
            <span className="block h-2.5 w-3/4 rounded bg-slate-200 motion-safe:animate-pulse dark:bg-slate-800" />
            <span className="block h-2 w-1/2 rounded bg-slate-200/70 motion-safe:animate-pulse dark:bg-slate-800/70" />
          </span>
        </div>
      ))}
    </div>
  );
}

export function ForYouView({
  forYou,
  touch = false,
  now,
  onOpened,
}: {
  forYou: ForYou;
  touch?: boolean;
  now: number;
  /** After a page opened from here (a phone's sheet closes). */
  onOpened?: () => void;
}) {
  const documentId = useEditorChrome((s) => s.documentId);
  const activeId = useEditorChrome((s) => s.activeId);
  const kept = useSidebarViewState(documentId);
  const actions = useForYouActions(onOpened);
  if (!forYou.loaded && forYou.sections.length === 0) return <Skeleton />;
  const counted = forYou.sections.some((s) => s.items.some((i) => i.counts));
  return (
    <div data-for-you="" className="pb-2 pt-1">
      {counted ? null : <CaughtUp nextReviewAt={forYou.nextReviewAt} now={now} />}
      {forYou.sections.map((section) => {
        const folded = kept.folded.includes(section.group);
        const fresh = section.items.filter((i) => i.fresh).length;
        return (
          <section key={section.group} aria-label={GROUP_TITLE[section.group]} className="mt-1.5">
            <GroupHeader
              section={section}
              folded={folded}
              touch={touch}
              freshCount={fresh}
              onToggle={() => {
                if (!documentId) return;
                sidebarViewStore.setFolded(documentId, section.group, !folded);
                // Opening Watching sees what is new in it.
                if (section.group === 'watching' && folded)
                  sidebarViewStore.seeWatching(documentId, Date.now());
              }}
            />
            {folded ? null : section.items.length > 0 ? (
              <ul className="px-1">
                {section.items.map((item) => (
                  <ForYouRow
                    key={item.key}
                    item={item}
                    touch={touch}
                    active={item.kind === 'jump' && item.tab === activeId}
                    actions={actions}
                  />
                ))}
              </ul>
            ) : section.group === 'reading' ? (
              <p className="px-3 pb-1 pt-0.5 text-xs text-slate-500 dark:text-slate-400">
                You’ve read everything asked of you.
              </p>
            ) : null}
          </section>
        );
      })}
    </div>
  );
}
