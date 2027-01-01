'use client';

// Move Folder's second step, for a move to another space (liveworkspace/docs/specs/004-index/one-explorer.md "Move
// Folder"): what goes and where, who gains and who loses access, and what happens to links, posts and the Trash, all as
// the index says it is now; then the move itself. The rules are the index's: this only shows them. It fills the Move
// dialog's body and foot, under the same header.

import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import {
  FOLDER_MOVE_FILES_MAX,
  FOLDER_MOVE_FOLDERS_MAX,
  type FolderMovePeople,
  type FolderMovePlan,
} from '@liveworkspace/index-client';
import { BackBar, Button, LoadingSweep, Tooltip } from '@liveworkspace/ui';
import { Callout } from '@liveworkspace/ui/callout';
import { isAbort } from '../data/errors';
import { moveRefusal, type SpaceMoveResult } from '../data/folder-space-move';
import { AppMark } from '../explorer/badges';
import { isolated } from '../quoted';
import { DialogFooter } from '../ui/Dialog';
import { useLatest } from '../ui/useLatest';
import { folderWillShow } from './shows-a-team';
import {
  ArrowRightIcon,
  CircleMinusIcon,
  FolderPlaceIcon,
  GlobeIcon,
  LinkIcon,
  PersonalSpaceIcon,
  TeamPlaceIcon,
  TrashIcon,
  UserPlusIcon,
} from '../ui/icons';

/** A place as the step names it: its space, and the folder in it (null: the top). */
export type MovePlaceName = { teamId: string | null; space: string; folder: string | null };

const count = (n: number, one: string, many = `${one}s`) =>
  `${n.toLocaleString()} ${n === 1 ? one : many}`;

/** "412 files and 18 subfolders", "1 file", "No files". */
export function movedWords({ files, folders }: { files: number; folders: number }): string {
  const parts = [
    ...(files > 0 || folders === 0 ? [files === 0 ? 'No files' : count(files, 'file')] : []),
    ...(folders > 0 ? [count(folders, 'subfolder')] : []),
  ];
  return parts.join(' and ');
}

/** "Dan, Mia and 10 more", or how many when none is named. */
export function peopleWords({ count: n, names }: FolderMovePeople): string {
  if (n === 0) return 'Nobody';
  const shown = names.slice(0, 3).map(isolated);
  const rest = n - shown.length;
  if (shown.length === 0) return count(n, 'person', 'people');
  if (rest > 0) return `${shown.join(', ')} and ${rest.toLocaleString()} more`;
  return shown.length === 1
    ? shown[0]!
    : `${shown.slice(0, -1).join(', ')} and ${shown[shown.length - 1]}`;
}

type Read =
  | { at: 'reading' }
  | { at: 'read'; plan: FolderMovePlan }
  // It can't be moved there now (removed from a space, the folder gone), or the index can't be reached.
  | { at: 'failed'; words: string; again: boolean };

export function FolderMoveReview({
  from,
  to,
  plan: readPlan,
  move,
  onBack,
  onCancel,
  onMoved,
  onBusy,
}: {
  from: MovePlaceName;
  to: MovePlaceName;
  plan: (signal: AbortSignal) => Promise<FolderMovePlan>;
  move: (plan: FolderMovePlan) => Promise<SpaceMoveResult>;
  onBack: () => void;
  onCancel: () => void;
  onMoved: () => void;
  // The move is under way: the dialog stays until it is over.
  onBusy: (busy: boolean) => void;
}) {
  const [read, setRead] = useState<Read>({ at: 'reading' });
  const [attempt, setAttempt] = useState(0);
  const [moving, setMoving] = useState(false);
  // Why the last try moved nothing, over a plan that still stands or was read again.
  const [said, setSaid] = useState<{ tone: 'warning' | 'error'; words: string } | null>(null);
  // Read as the step opens and when asked again, never because its place was named anew.
  const asked = useLatest({ readPlan, from: from.space, to: to.space });
  useEffect(() => {
    const controller = new AbortController();
    asked.current
      .readPlan(controller.signal)
      .then((plan) => setRead({ at: 'read', plan }))
      .catch((error: unknown) => {
        if (isAbort(error) || controller.signal.aborted) return;
        setRead({ at: 'failed', ...moveRefusal(error, asked.current.from, asked.current.to) });
      });
    return () => controller.abort();
  }, [attempt, asked]);
  const readAgain = useCallback(() => {
    setRead({ at: 'reading' });
    setAttempt((n) => n + 1);
  }, []);

  // The step takes the focus its Continue held, so a keyboard goes on from here and a screen reader hears it.
  const body = useRef<HTMLDivElement>(null);
  useEffect(() => body.current?.focus({ preventScroll: true }), []);

  const plan = read.at === 'read' ? read.plan : null;
  const stopped = plan !== null && (plan.tooLarge || plan.blockedCount > 0);
  const start = async () => {
    if (!plan || moving) return;
    setSaid(null);
    setMoving(true);
    onBusy(true);
    const result = await move(plan);
    setMoving(false);
    onBusy(false);
    if (result.ok) return onMoved();
    if (result.reread) {
      setSaid({ tone: 'warning', words: result.words });
      return readAgain();
    }
    if (!result.again) return setRead({ at: 'failed', words: result.words, again: false });
    setSaid({ tone: 'error', words: result.words });
  };

  return (
    <>
      <div
        ref={body}
        tabIndex={-1}
        role="group"
        aria-label="Check the move"
        className="flex-1 overflow-y-auto px-5 py-4 outline-none"
      >
        <BackBar label="Choose a Place" onClick={onBack} disabled={moving} />
        <Route from={from} to={to} plan={plan} />
        {said ? (
          <Callout tone={said.tone} size="md" role="alert" className="mt-3">
            {said.words}
          </Callout>
        ) : null}
        {read.at === 'reading' ? <Reading /> : null}
        {read.at === 'failed' ? (
          <Callout
            tone="error"
            size="md"
            role="alert"
            className="mt-3"
            action={read.again ? { label: 'Try Again', onSelect: readAgain } : undefined}
          >
            {read.words}
          </Callout>
        ) : null}
        {plan?.tooLarge ? (
          <Callout
            tone="warning"
            size="md"
            role="alert"
            className="mt-3"
            title="Too much for one move"
          >
            {`One move takes up to ${FOLDER_MOVE_FILES_MAX.toLocaleString()} files and ${FOLDER_MOVE_FOLDERS_MAX.toLocaleString()} subfolders. Move its subfolders one at a time. Nothing has moved.`}
          </Callout>
        ) : plan && plan.blockedCount > 0 ? (
          <Blocked plan={plan} />
        ) : plan ? (
          <Outcome plan={plan} from={from} to={to} />
        ) : null}
      </div>
      {moving && plan ? (
        <div role="status" className="flex flex-col gap-2 px-5 pb-3">
          <span className="text-xs text-slate-600 dark:text-slate-300">
            {`Moving ${plan.files > 0 ? count(plan.files, 'file') : 'the folder'}…`}
          </span>
          <LoadingSweep className="w-full" />
        </div>
      ) : null}
      <DialogFooter>
        <Button variant="secondary" size="sm" onClick={onCancel} disabled={moving}>
          Cancel
        </Button>
        {stopped || read.at === 'failed' ? null : (
          <Button size="sm" disabled={!plan} busy={moving} onClick={() => void start()}>
            {moving ? 'Moving…' : said?.tone === 'error' ? 'Try Again' : 'Move Folder'}
          </Button>
        )}
      </DialogFooter>
    </>
  );
}

function PlaceTile({ place, label }: { place: MovePlaceName; label: string }) {
  const named = place.folder ? `${isolated(place.space)}, ${isolated(place.folder)}` : place.space;
  return (
    <div className="flex min-w-0 flex-1 items-center gap-2.5">
      <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-white text-slate-600 ring-1 ring-slate-200 dark:bg-slate-900 dark:text-slate-300 dark:ring-slate-700">
        {place.folder ? (
          <FolderPlaceIcon />
        ) : place.teamId ? (
          <TeamPlaceIcon />
        ) : (
          <PersonalSpaceIcon />
        )}
      </span>
      <span className="flex min-w-0 flex-col">
        <span className="text-xs text-slate-500 dark:text-slate-400">{label}</span>
        <Tooltip label={named}>
          <span
            dir="auto"
            className="truncate text-sm font-medium text-slate-900 dark:text-slate-100"
          >
            {named}
          </span>
        </Tooltip>
      </span>
    </div>
  );
}

// From one space to the other, and how much goes.
function Route({
  from,
  to,
  plan,
}: {
  from: MovePlaceName;
  to: MovePlaceName;
  plan: FolderMovePlan | null;
}) {
  return (
    <section
      aria-label="What moves"
      className="rounded-xl border border-slate-200 bg-slate-50 dark:border-slate-700 dark:bg-slate-800/60"
    >
      <div className="flex flex-col gap-2 px-3 py-3 sm:flex-row sm:items-center sm:gap-3">
        <PlaceTile place={from} label="From" />
        <span
          aria-hidden
          className="ml-2 shrink-0 rotate-90 self-start text-slate-400 sm:ml-0 sm:rotate-0 sm:self-center"
        >
          <ArrowRightIcon />
        </span>
        <PlaceTile place={to} label="To" />
      </div>
      <p className="border-t border-slate-200 px-3 py-2 text-xs text-slate-600 dark:border-slate-700 dark:text-slate-300">
        {plan
          ? plan.tooLarge
            ? `More than ${movedWords(plan)}`
            : `${movedWords(plan)} ${plan.files + plan.folders === 1 ? 'goes' : 'go'} with it`
          : 'Everything in it goes too'}
      </p>
    </section>
  );
}

const BAR = 'rounded bg-slate-200/80 motion-safe:animate-pulse dark:bg-slate-700/60';

// The step's own shape while the index answers, so nothing jumps when it does.
function Reading() {
  return (
    <div role="status" className="mt-3">
      <span className="sr-only">Checking what will move…</span>
      <div aria-hidden className="grid gap-2 sm:grid-cols-2">
        {[0, 1].map((i) => (
          <div
            key={i}
            className="flex h-[4.75rem] flex-col justify-center gap-2 rounded-xl border border-slate-200 px-3 dark:border-slate-700"
          >
            <span className={`h-3 w-1/2 ${BAR}`} />
            <span className={`h-3 w-3/4 ${BAR}`} />
          </div>
        ))}
      </div>
    </div>
  );
}

function People({
  icon,
  title,
  people,
}: {
  icon: ReactNode;
  title: string;
  people: FolderMovePeople;
}) {
  return (
    <div className="flex min-h-[4.75rem] flex-col gap-1 rounded-xl border border-slate-200 px-3 py-2.5 dark:border-slate-700">
      <dt className="flex items-center gap-2 text-xs font-medium text-slate-600 dark:text-slate-300">
        <span aria-hidden className="shrink-0 text-slate-500 dark:text-slate-400">
          {icon}
        </span>
        {title}
        {people.count > 0 ? (
          <span className="ml-auto tabular-nums">{count(people.count, 'person', 'people')}</span>
        ) : null}
      </dt>
      <dd className="text-sm break-words text-slate-900 dark:text-slate-100">
        {peopleWords(people)}
      </dd>
    </div>
  );
}

function Note({ icon, children }: { icon: ReactNode; children: ReactNode }) {
  return (
    <li className="flex items-start gap-2.5 text-sm text-slate-700 dark:text-slate-200">
      <span aria-hidden className="mt-0.5 shrink-0 text-slate-500 dark:text-slate-400">
        {icon}
      </span>
      <span>{children}</span>
    </li>
  );
}

function Outcome({
  plan,
  from,
  to,
}: {
  plan: FolderMovePlan;
  from: MovePlaceName;
  to: MovePlaceName;
}) {
  const notes = plan.linked + plan.posts + plan.trashed > 0;
  return (
    <>
      {plan.people && to.teamId ? (
        <Callout tone="warning" size="md" className="mt-3">
          {folderWillShow(plan.people, to.space)}
        </Callout>
      ) : null}
      {plan.gains && plan.loses ? (
        <dl className="mt-3 grid gap-2 sm:grid-cols-2">
          <People icon={<UserPlusIcon size={14} />} title="Gains access" people={plan.gains} />
          <People icon={<CircleMinusIcon size={14} />} title="Loses access" people={plan.loses} />
        </dl>
      ) : (
        <Callout tone="info" size="md" className="mt-3">
          Couldn’t check who gains or loses access. Everyone in the new space will be able to open
          it, and nobody else will without a share link.
        </Callout>
      )}
      {notes ? (
        <ul className="mt-3 flex flex-col gap-2">
          {plan.linked > 0 ? (
            <Note icon={<LinkIcon size={14} />}>
              {`${count(plan.linked, 'file')} ${plan.linked === 1 ? 'has a share link' : 'have share links'}. Anyone with one keeps their access.`}
            </Note>
          ) : null}
          {plan.posts > 0 ? (
            <Note icon={<GlobeIcon size={14} />}>
              {`${count(plan.posts, 'Community post')} will stop showing. The organisation it moves to has turned Community publishing off.`}
            </Note>
          ) : null}
          {plan.trashed > 0 ? (
            <Note icon={<TrashIcon size={14} />}>
              {`${count(plan.trashed, 'file')} in the Trash ${plan.trashed === 1 ? 'stays' : 'stay'} in ${isolated(from.space)}’s Trash.`}
            </Note>
          ) : null}
        </ul>
      ) : null}
    </>
  );
}

const WHY = {
  other_app: 'Can only be moved from the Explorer',
  no_access: 'You don’t have access to move it',
} as const;

function Blocked({ plan }: { plan: FolderMovePlan }) {
  const more = plan.blockedCount - plan.blocked.length;
  return (
    <>
      <Callout
        tone="warning"
        size="md"
        role="alert"
        className="mt-3"
        title={`${count(plan.blockedCount, 'file')} can’t be moved`}
      >
        So the folder stays where it is. Nothing has moved.
      </Callout>
      <ul
        aria-label="Files that can’t be moved"
        className="mt-2 divide-y divide-slate-100 rounded-xl border border-slate-200 dark:divide-slate-800 dark:border-slate-700"
      >
        {plan.blocked.map((file) => (
          <li key={file.id} className="flex items-center gap-3 px-3 py-2">
            <AppMark app={file.app} size={16} />
            <span className="flex min-w-0 flex-col">
              <span
                dir="auto"
                className="truncate text-sm font-medium text-slate-900 dark:text-slate-100"
              >
                {file.title || 'Untitled'}
              </span>
              <span className="text-xs text-slate-500 dark:text-slate-400">{WHY[file.reason]}</span>
            </span>
          </li>
        ))}
        {more > 0 ? (
          <li className="px-3 py-2 text-xs text-slate-500 dark:text-slate-400">
            {`And ${more.toLocaleString()} more`}
          </li>
        ) : null}
      </ul>
    </>
  );
}
