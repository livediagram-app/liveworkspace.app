'use client';

// Add Widget (one-explorer.md "Widgets you add"): a centred dialog with its own header art, a card per widget (its
// picture, name, one line of what it shows, and Add). My Cards already added is marked Added; Folder and Ask Knowledge
// stay addable, each for another folder or knowledgebase, up to their limit. One that needs a choice goes straight to
// its picker, which Change Folder and Change Knowledgebase open on their own.

import { useEffect, useId, useMemo, useState, type ReactNode } from 'react';
import { Button } from '@liveworkspace/ui';
import { HeroDialogHeader } from '@liveworkspace/ui/dialog-hero';
import { addWidgetHeroArt } from '@liveworkspace/ui/dialog-hero-art/add-widget';
import { defaultFoldersHeroArt } from '@liveworkspace/ui/dialog-hero-art/default-folders';
import {
  addedCounts,
  folderWidgetId,
  HOME_ADDED_MAX,
  HOME_SPACE_WIDGETS,
  knowledgeWidgetId,
  type HomeAddedKind,
  type HomeLayout,
  type HomeWidgetId,
  type Item,
} from '@liveworkspace/index-client';
import {
  PlacementBrowser,
  parsePlacement,
  placementValue,
  type PickerFolder,
  type PickerTeam,
} from '../../dialogs/PlacementBrowser';
import { Dialog, DialogFooter } from '../../ui/Dialog';
import { FOCUS_RING, MUTED, SKELETON } from '../../ui/classes';
import { useExplorer } from '../context';
import { addWidget, placeOf, replaceWidget } from './dashboard';
import { DashArt, DashEmpty, type DashEmptyKind } from './DashEmpty';
import { useChanged } from '../../ui/useChanged';

export type AddStep = 'choose' | 'folder' | 'knowledge';

/** What Add Widget offers: each added kind this page can show, and how many of it the layout holds. */
export type AddOffer = { kind: HomeAddedKind; count: number };

const ABOUT: Record<HomeAddedKind, { name: string; line: string }> = {
  cards: { name: 'My Cards', line: 'Open cards assigned to you in every plan, soonest due first.' },
  folder: { name: 'Folder', line: 'One folder’s latest items, with a way into it.' },
  knowledge: {
    name: 'Ask Knowledge',
    line: 'Search a knowledgebase’s pages, or ask it a question.',
  },
  // A space Dashboard's widgets (one-explorer.md "One set of widgets"): on Home, across every space you are in.
  changed: { name: 'Recently Changed', line: 'The files changed last, and who changed them.' },
  links: {
    name: 'Shared by Link',
    line: 'Files open to anyone with their link, the riskiest first.',
  },
  trash: { name: 'Trash', line: 'What is in the Trash, and what leaves it soonest.' },
  activity: { name: 'Activity', line: 'The latest edits, comments and shares.' },
  waiting: {
    name: 'Waiting on Me',
    line: 'Mentions, questions, actions and requests that need you.',
  },
  due: { name: 'Due Soon', line: 'Your cards due in the next seven days, and any past due.' },
  calls: { name: 'Calls', line: 'Calls going on in your work, and the ones you’re invited to.' },
  forms: { name: 'Form Responses', line: 'New responses to forms on your plans.' },
  automations: { name: 'Automations', line: 'What your Automations told you lately.' },
};

/** Each kind's picture in the list. */
const ART_OF: Record<HomeAddedKind, DashEmptyKind> = {
  cards: 'cards',
  folder: 'folder',
  knowledge: 'knowledge',
  changed: 'recent',
  links: 'pinned',
  trash: 'gone',
  activity: 'live',
  waiting: 'inbox',
  due: 'cards',
  calls: 'live',
  forms: 'inbox',
  automations: 'inbox',
};

/** A widget a space's Dashboard offers beyond Home's kinds (one it left out of its layout), added as it is. */
export type ExtraOffer = { id: string; name: string; line: string; art: DashEmptyKind };

/** The person's knowledgebases, most recently opened first, then the newest. */
export function knowledgebasesInOrder(items: readonly Item[]): Item[] {
  return items
    .filter((i) => i.app === 'liveknowledge' && !i.trashedAt)
    .sort(
      (a, b) =>
        (b.lastOpenedAt ?? 0) - (a.lastOpenedAt ?? 0) ||
        b.updatedAt - a.updatedAt ||
        (a.id < b.id ? -1 : 1),
    );
}

/** What Add Widget offers on this page, with how many of each the layout holds already. */
export function addOffers(
  layout: HomeLayout,
  can: { cards: boolean; knowledge: boolean; spaces?: boolean },
): AddOffer[] {
  const counts = addedCounts(layout);
  const kinds: HomeAddedKind[] = [
    ...(can.cards ? (['cards'] as const) : []),
    'folder',
    ...(can.knowledge ? (['knowledge'] as const) : []),
    ...(can.spaces ? HOME_SPACE_WIDGETS : []),
  ];
  return kinds.map((kind) => ({ kind, count: counts[kind] }));
}

export function AddWidgetDialog({
  start,
  layout,
  can,
  current = null,
  replace,
  toMain,
  update,
  name,
  onAdded,
  onClose,
  where = 'Home',
  extra = [],
}: {
  /** Where the widgets go, as the dialog says it ("Home", "this Dashboard"). */
  where?: string;
  /** A space's own widgets it can add back, each once. */
  extra?: readonly ExtraOffer[];
  start: AddStep;
  /** The layout as it stands (the draft while editing): what is added already. */
  layout: HomeLayout;
  /** Which added kinds this page can show. */
  can: { cards: boolean; knowledge: boolean; spaces?: boolean };
  /** The folder or knowledgebase a Change opens on. */
  current?: string | null;
  /** The widget a Change swaps out, in its place; null to add one. */
  replace: HomeWidgetId | null;
  /** Whether a new widget goes to the top of the main column (the side column is hidden). */
  toMain: boolean;
  /** Changes the layout (the draft while editing, else saved at once). */
  update: (fn: (layout: HomeLayout) => HomeLayout) => void;
  /** A widget's name, for what is announced. */
  name: (id: HomeWidgetId) => string;
  /** Done: the widget that arrived (null when none did) and what to announce. */
  onAdded: (arrived: HomeWidgetId | null, said: string) => void;
  onClose: () => void;
}) {
  const offers = useMemo(() => addOffers(layout, can), [layout, can]);
  const onAdd = (kind: HomeAddedKind, target: string | null) => {
    const to: HomeWidgetId =
      kind === 'folder'
        ? folderWidgetId(target!)
        : kind === 'knowledge'
          ? knowledgeWidgetId(target!)
          : kind;
    if (replace) {
      update((l) => replaceWidget(l, replace, to));
      onAdded(null, `${name(to)} shown instead.`);
    } else if (placeOf(layout, to)) onAdded(null, `${name(to)} is on ${where} already.`);
    else {
      update((l) => addWidget(l, to, toMain));
      onAdded(
        to,
        where === 'Home'
          ? `${name(to)} added to the top of the ${toMain ? 'main' : 'side'} column.`
          : `${name(to)} added.`,
      );
    }
  };
  const addExtra = (offer: ExtraOffer) => {
    const to = offer.id as HomeWidgetId;
    update((l) => addWidget(l, to, toMain));
    onAdded(to, `${offer.name} added.`);
  };
  const [step, setStep] = useState<AddStep>(start);
  const [query, setQuery] = useState('');
  const words = query.trim().toLowerCase();
  const matches = (name: string, line: string) =>
    !words || `${name} ${line}`.toLowerCase().includes(words);
  const anyMatch =
    extra.some((o) => matches(o.name, o.line)) ||
    offers.some(({ kind }) => matches(ABOUT[kind].name, ABOUT[kind].line));
  const titleId = useId();
  const changing = start !== 'choose';
  if (step === 'folder')
    return (
      <FolderStep
        titleId={titleId}
        changing={changing}
        current={current}
        onBack={changing ? null : () => setStep('choose')}
        onPick={(id) => onAdd('folder', id)}
        onClose={onClose}
      />
    );
  if (step === 'knowledge')
    return (
      <KnowledgeStep
        titleId={titleId}
        changing={changing}
        current={current}
        onBack={changing ? null : () => setStep('choose')}
        onPick={(id) => onAdd('knowledge', id)}
        onClose={onClose}
      />
    );
  return (
    <Dialog onClose={onClose} ariaLabel="Add Widget" titleId={titleId} size="3xl">
      <HeroDialogHeader
        art={addWidgetHeroArt}
        titleId={titleId}
        title="Add Widget"
        subtitle={
          where === 'Home'
            ? 'Put more on Home. It lands at the top of the side column, ready to move.'
            : `Put more on ${where}. It lands at the top of the last column, ready to move.`
        }
        onClose={onClose}
      />
      <div className="flex max-h-[70dvh] flex-col gap-4 overflow-y-auto px-6 py-5">
        {/* A search once the gallery is long enough to need one. */}
        {extra.length + offers.length > SEARCH_FROM ? (
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search widgets"
            aria-label="Search widgets"
            className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus-visible:outline-2 focus-visible:outline-brand-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
          />
        ) : null}
        <ul className="m-0 grid list-none grid-cols-1 gap-3 p-0 sm:grid-cols-2 lg:grid-cols-3">
          {extra
            .filter((o) => matches(o.name, o.line))
            .map((offer) => (
              <GalleryTile
                key={offer.id}
                id={offer.id}
                art={offer.art}
                name={offer.name}
                line={offer.line}
                action={
                  <Button
                    size="sm"
                    variant="secondary"
                    className="w-full"
                    aria-label={`Add ${offer.name}`}
                    onClick={() => addExtra(offer)}
                  >
                    Add
                  </Button>
                }
              />
            ))}
          {offers
            .filter(({ kind }) => matches(ABOUT[kind].name, ABOUT[kind].line))
            .map(({ kind, count }) => {
              const full = count >= HOME_ADDED_MAX[kind];
              const about = ABOUT[kind];
              return (
                <GalleryTile
                  key={kind}
                  id={kind}
                  art={ART_OF[kind]}
                  name={about.name}
                  line={about.line}
                  note={
                    HOME_ADDED_MAX[kind] > 1 && count > 0
                      ? `${count} of ${HOME_ADDED_MAX[kind]} on ${where}`
                      : null
                  }
                  action={
                    full ? (
                      <span
                        data-added=""
                        className="inline-flex h-8 w-full items-center justify-center gap-1 rounded-lg bg-emerald-50 text-[12.5px] font-semibold text-emerald-700 dark:bg-emerald-400/15 dark:text-emerald-300"
                      >
                        <svg
                          viewBox="0 0 12 12"
                          className="size-3"
                          aria-hidden
                          fill="none"
                          stroke="currentColor"
                          strokeWidth={1.8}
                        >
                          <path
                            d="m2.5 6.2 2.3 2.3 4.7-5"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          />
                        </svg>
                        <span className="text-optical-centre">Added</span>
                      </span>
                    ) : (
                      <Button
                        size="sm"
                        variant="secondary"
                        className="w-full"
                        aria-label={`Add ${about.name}`}
                        onClick={() =>
                          kind === 'folder' || kind === 'knowledge'
                            ? setStep(kind)
                            : onAdd(kind, null)
                        }
                      >
                        Add
                      </Button>
                    )
                  }
                />
              );
            })}
        </ul>
        {extra.length + offers.length > 0 && !anyMatch ? (
          <p className={`m-0 py-6 text-center text-sm ${MUTED}`}>No widgets match “{query}”.</p>
        ) : null}
      </div>
      <DialogFooter>
        <Button variant="secondary" size="sm" onClick={onClose}>
          Close
        </Button>
      </DialogFooter>
    </Dialog>
  );
}

function StepFooter({
  onBack,
  onClose,
  children,
}: {
  onBack: (() => void) | null;
  onClose: () => void;
  children: ReactNode;
}) {
  return (
    <DialogFooter>
      {onBack ? (
        <Button variant="ghost" size="sm" className="mr-auto" onClick={onBack}>
          Back
        </Button>
      ) : null}
      <Button variant="secondary" size="sm" onClick={onClose}>
        Cancel
      </Button>
      {children}
    </DialogFooter>
  );
}

function FolderStep({
  titleId,
  changing,
  current,
  onBack,
  onPick,
  onClose,
}: {
  titleId: string;
  changing: boolean;
  current: string | null;
  onBack: (() => void) | null;
  onPick: (folderId: string) => void;
  onClose: () => void;
}) {
  const { folders, teams } = useExplorer();
  const pick = (f: { id: string; name: string; parentId: string | null }): PickerFolder => ({
    id: f.id,
    name: f.name,
    parentId: f.parentId,
  });
  const personal = useMemo(
    () => folders.folders.filter((f) => f.teamId === null).map(pick),
    [folders.folders],
  );
  const pickerTeams = useMemo<PickerTeam[]>(
    () =>
      teams.map((t) => ({
        id: t.id,
        name: t.name,
        folders: folders.folders.filter((f) => f.teamId === t.id).map(pick),
      })),
    [teams, folders.folders],
  );
  const at = current ? folders.byId.get(current) : undefined;
  const [placement, setPlacement] = useState(() =>
    placementValue(at?.teamId ?? null, at?.id ?? null),
  );
  const { folderId } = parsePlacement(placement);
  const title = changing ? 'Change Folder' : 'Add a Folder';
  return (
    <Dialog
      onClose={onClose}
      ariaLabel={title}
      titleId={titleId}
      size="lg"
      className="max-h-[80vh]"
    >
      <HeroDialogHeader
        art={defaultFoldersHeroArt}
        titleId={titleId}
        title={title}
        subtitle="Choose a folder in My Work or one of your teams. Its latest items show on Home."
        onClose={onClose}
      />
      <div className="flex-1 overflow-y-auto px-5 py-4">
        <PlacementBrowser
          placement={placement}
          onPlacement={setPlacement}
          onCommitPlacement={(value) => {
            const chosen = parsePlacement(value);
            if (chosen.folderId) onPick(chosen.folderId);
          }}
          folders={personal}
          teams={pickerTeams}
        />
      </div>
      <StepFooter onBack={onBack} onClose={onClose}>
        <Button
          size="sm"
          disabled={!folderId || folderId === current}
          onClick={() => folderId && onPick(folderId)}
        >
          {folderId ? 'Use This Folder' : 'Choose a Folder'}
        </Button>
      </StepFooter>
    </Dialog>
  );
}

function KnowledgeStep({
  titleId,
  changing,
  current,
  onBack,
  onPick,
  onClose,
}: {
  titleId: string;
  changing: boolean;
  current: string | null;
  onBack: (() => void) | null;
  onPick: (itemId: string) => void;
  onClose: () => void;
}) {
  const { client, teamName, renderThumbnail } = useExplorer();
  const [list, setList] = useState<Item[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  if (useChanged(client, attempt)) {
    setFailed(false);
    setList(null);
  }
  useEffect(() => {
    const ctl = new AbortController();
    client
      .listItems({ app: 'liveknowledge', view: 'all', limit: 100 }, { signal: ctl.signal })
      .then(
        (r) => setList(knowledgebasesInOrder(r.items)),
        () => {
          if (!ctl.signal.aborted) setFailed(true);
        },
      );
    return () => ctl.abort();
  }, [client, attempt]);
  const [choice, setChoice] = useState<string | null>(current);
  const title = changing ? 'Change Knowledgebase' : 'Choose a Knowledgebase';
  return (
    <Dialog
      onClose={onClose}
      ariaLabel={title}
      titleId={titleId}
      size="md"
      className="max-h-[80vh]"
    >
      <HeroDialogHeader
        art={addWidgetHeroArt}
        titleId={titleId}
        title={title}
        subtitle="Search its pages or ask it a question, right from Home."
        onClose={onClose}
      />
      <div className="flex-1 overflow-y-auto px-5 py-4">
        {failed ? (
          <p className="py-6 text-center text-[13px] text-slate-600 dark:text-slate-300">
            Couldn’t load your knowledgebases.{' '}
            <button
              type="button"
              onClick={() => setAttempt((n) => n + 1)}
              className={`cursor-pointer font-semibold text-brand-700 underline-offset-2 hover:underline dark:text-brand-300 ${FOCUS_RING}`}
            >
              Try Again
            </button>
          </p>
        ) : list === null ? (
          <div aria-hidden className="grid gap-1.5">
            {[0, 1, 2].map((i) => (
              <div key={i} className={`h-14 rounded-xl ${SKELETON}`} />
            ))}
          </div>
        ) : list.length === 0 ? (
          <DashEmpty kind="knowledge" title="No knowledgebases yet">
            Make one in liveknowledge, then add it here.
          </DashEmpty>
        ) : (
          <div role="radiogroup" aria-label="Knowledgebase" className="grid gap-1.5">
            {list.map((kb, at) => {
              const on = kb.id === choice;
              return (
                <button
                  key={kb.id}
                  type="button"
                  role="radio"
                  aria-checked={on}
                  tabIndex={on || (choice === null && at === 0) ? 0 : -1}
                  onClick={() => setChoice(kb.id)}
                  onDoubleClick={() => onPick(kb.id)}
                  onKeyDown={(e) => {
                    const by =
                      e.key === 'ArrowDown' || e.key === 'ArrowRight'
                        ? 1
                        : e.key === 'ArrowUp' || e.key === 'ArrowLeft'
                          ? -1
                          : 0;
                    if (!by) return;
                    e.preventDefault();
                    const next = list[(at + by + list.length) % list.length]!;
                    setChoice(next.id);
                    (
                      e.currentTarget.parentElement?.children[list.indexOf(next)] as HTMLElement
                    )?.focus();
                  }}
                  className={`flex min-h-14 cursor-pointer items-center gap-3 rounded-xl border p-2 text-left transition duration-micro ${
                    on
                      ? 'border-brand-500 bg-brand-50 ring-2 ring-brand-500/30 dark:border-brand-400 dark:bg-brand-500/10'
                      : 'border-slate-200 hover:border-slate-300 hover:bg-slate-50 dark:border-slate-700 dark:hover:border-slate-600 dark:hover:bg-slate-800'
                  } ${FOCUS_RING}`}
                >
                  <span className="flex h-10 w-14 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-slate-100 bg-white dark:border-slate-700 dark:bg-slate-900">
                    {renderThumbnail?.(kb, 'card') ?? null}
                  </span>
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="truncate text-sm font-semibold text-slate-800 dark:text-slate-100">
                      {kb.title || 'Untitled'}
                    </span>
                    <span className={`truncate text-xs ${MUTED}`}>
                      {kb.teamId ? (teamName(kb.teamId) ?? 'Team') : 'My Work'}
                    </span>
                  </span>
                  <span
                    aria-hidden
                    className={`flex size-4 shrink-0 items-center justify-center rounded-full border-2 ${
                      on
                        ? 'border-brand-600 dark:border-brand-400'
                        : 'border-slate-300 dark:border-slate-600'
                    }`}
                  >
                    {on ? (
                      <span className="size-2 rounded-full bg-brand-600 dark:bg-brand-400" />
                    ) : null}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </div>
      <StepFooter onBack={onBack} onClose={onClose}>
        <Button
          size="sm"
          disabled={!choice || choice === current}
          onClick={() => choice && onPick(choice)}
        >
          {changing ? 'Use This Knowledgebase' : 'Add Ask Knowledge'}
        </Button>
      </StepFooter>
    </Dialog>
  );
}

/** How many widgets the gallery holds before it offers a search. */
const SEARCH_FROM = 8;

/** One widget in the gallery: its picture on top, its name and line, and its Add (or Added) at the foot. */
function GalleryTile({
  id,
  art,
  name,
  line,
  note = null,
  action,
}: {
  id: string;
  art: Parameters<typeof DashArt>[0]['kind'];
  name: string;
  line: string;
  note?: string | null;
  action: ReactNode;
}) {
  return (
    <li
      data-add-widget={id}
      className="flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white transition-shadow hover:shadow-md dark:border-slate-700 dark:bg-slate-800/60"
    >
      <span className="flex aspect-[16/9] items-center justify-center bg-slate-50 dark:bg-slate-900/60">
        <DashArt kind={art} className="block h-24 w-40" />
      </span>
      <span className="flex flex-1 flex-col gap-1 px-4 pt-3">
        <span className="text-sm font-bold text-slate-900 dark:text-slate-100">{name}</span>
        <span className={`text-[12.5px] leading-[18px] ${MUTED}`}>{line}</span>
        {note ? <span className={`text-[11.5px] leading-4 ${MUTED}`}>{note}</span> : null}
      </span>
      <span className="px-4 pt-3 pb-4">{action}</span>
    </li>
  );
}
