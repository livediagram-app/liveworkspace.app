'use client';

// Publish Roadmap (docs/specs/026-plan/public-roadmap.md "The dialog"): a board of the tab as a public page, read
// fresh when it opens. A wide dialog (Work Tracker 1623): the status strip (Not published, or Live with the link in
// the shared copy-link field and Open Roadmap), the settings in labelled sections (Board, Page, What Shows, Visitors)
// beside a preview of the page as visitors will see it, and the footer (Publish Roadmap, or Unpublish behind a
// confirm and Done). A published roadmap's settings save as they change, the link kept. The privacy note is always
// there. Once published with Voting on, a chosen card type whose cards would not show their votes gets Votes on its
// own (one change to the plan's card types), never as an offer. Opened from a board's Roadmap pill it starts on that
// board (`startBoardId`), and every change to its list of published roadmaps goes back to the pills (`onRoadmaps`).
import { useCallback, useDeferredValue, useEffect, useId, useMemo, useRef, useState } from 'react';
import type {
  PublishedRoadmap,
  RoadmapBoard,
  RoadmapForm,
  RoadmapSettings,
  RoadmapsResponse,
} from '@liveplanner/api-schema';
import { Button, ConfirmPopover, useMediaQuery } from '@liveplanner/ui';
import { ToolFooter, ToolFooterButton } from '@liveworkspace/ui';
import { HeroDialogHeader } from '@liveworkspace/ui/dialog-hero';
import { hasUnsavedWork } from '@liveworkspace/workbench/lib/unsaved-work';
import { useOptionalEditorContext } from '@/app/project/[id]/EditorContext';
import { apiPublishForm } from '@/lib/api/forms';
import { Dialog } from '@liveworkspace/workbench/components/dialogs/Dialog';
import { typeShowsVotes, withInheritance, withVotesShown } from '@liveplanner/items';
import type { ItemTypesSlice } from '@/hooks/plan/useItemTypes';
import { createLatestSaves } from '@/lib/latest-saves';
import { track } from '@/lib/telemetry';
import { readRoadmaps, saveRoadmap, unpublishRoadmap } from './roadmap-client';
import { RoadmapLimitReached } from './roadmap-limit';
import { tierUsage, usePlanTier } from '@/components/tier/plan-tier';
import { useTierReread } from '@/components/tier/use-tier-reread';
import { GuestLimitNote } from '@/components/tier/GuestLimitNote';
import {
  roadmapGuestSentence,
  roadmapSwapConfirm,
  type RoadmapHolder,
} from '@/components/tier/tier-words';
import { RoadmapLimit } from './RoadmapLimit';
import { defaultRoadmapSettings, formFits, settingsReady } from './roadmap-defaults';
import type { RoadmapScope } from './roadmap-gate';
import { roadmapHeroArt } from './RoadmapHeroArt';
import { RoadmapSettingsForm } from './RoadmapSettingsForm';
import { RoadmapPreview } from './RoadmapPreview';
import { RoadmapPreviewSkeleton, RoadmapSettingsSkeleton } from './RoadmapSkeleton';
import { RoadmapSourcePicker } from './RoadmapSourcePicker';
import { RoadmapStatus } from './RoadmapStatus';
import { useRoadmapPreview } from './use-roadmap-preview';
import { Callout } from '@liveworkspace/ui/callout';
import { HelpArticleLink } from '@/components/primitives/HelpArticleLink';

// A published roadmap's settings as the dialog edits and saves them: a column, a card type or a form the board or the
// plan has lost since drops out, as it has on the page, or the api would refuse every later change.
const settingsOf = (
  r: PublishedRoadmap,
  board: RoadmapBoard,
  forms: readonly RoadmapForm[],
): RoadmapSettings => {
  const onBoard = (status: string) => board.columns.some((c) => c.status === status);
  const columns = r.columns.filter(onBoard);
  const form = forms.find((f) => f.code === r.formCode);
  return {
    title: r.title,
    columns,
    types: r.types.filter((id) => board.types.some((t) => t.id === id)),
    fields: r.fields,
    voting: r.voting,
    formCode: form && formFits(form, columns) ? form.code : null,
    ...(r.intro ? { intro: r.intro } : {}),
    ideas: r.ideas && onBoard(r.ideas.status) ? r.ideas : null,
  };
};

// "Project", "Project and Bug", "Project, Bug and Task".
// The footer's buttons from md: sized to their words, not the dialog's width.
const FOOTER_BUTTON = 'md:w-auto md:min-w-[8.5rem] md:px-5';

// Below this the dialog is one column, with no preview (spec "The dialog").
const NARROW = '(max-width: 767.98px)';

export function namesOf(names: readonly string[]): string {
  if (names.length <= 1) return names[0] ?? '';
  return `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
}

export function RoadmapDialog({
  scope,
  startTabId,
  startBoardId,
  cardTypes,
  onRoadmaps,
  onClose,
}: {
  scope: RoadmapScope;
  // The tab in view when it opened: the Tab picker starts there when it holds a board.
  startTabId: string;
  // The board whose Roadmap pill opened it: its tab and it are picked once the read knows where it is.
  startBoardId?: string | undefined;
  // The plan's card types and their changes (useItemTypes): where a published roadmap's types get Votes. Absent: none.
  cardTypes?: Pick<ItemTypesSlice, 'catalogue' | 'types' | 'saveCatalogue'> | undefined;
  // The plan's published roadmaps, each time the dialog's list changes (a read, Publish, a save, Unpublish).
  onRoadmaps?: ((roadmaps: readonly PublishedRoadmap[]) => void) | undefined;
  onClose: () => void;
}) {
  const titleId = useId();
  const [tabId, setTabId] = useState(startTabId);
  const [data, setData] = useState<RoadmapsResponse | null>(null);
  const [readFailed, setReadFailed] = useState(false);
  const [boardId, setBoardId] = useState<string | null>(startBoardId ?? null);
  // The settings for a board not yet published (a published one's are its own).
  const [draft, setDraft] = useState<RoadmapSettings | null>(null);
  const [busy, setBusy] = useState(false);
  const [saveFailed, setSaveFailed] = useState(false);
  const [saves] = useState(() => createLatestSaves<PublishedRoadmap>());
  const [confirming, setConfirming] = useState<HTMLElement | null>(null);
  // With Pro on (spec "Tiers"): the plan's owner as the read named it, a publish their tier refused (in the refusal's
  // own numbers), and Publish This One Instead waiting on its confirm.
  const tier = usePlanTier(data?.owner);
  const [refused, setRefused] = useState<{ used: number; max: number; guest?: boolean } | null>(
    null,
  );
  const [swapping, setSwapping] = useState<HTMLElement | null>(null);
  // The title as it is typed, for the preview's heading before it is handed up (null: the saved one).
  const [typed, setTyped] = useState<string | null>(null);
  // Typing never waits on the preview: its heading follows a beat behind when the page is busy.
  const previewTitle = useDeferredValue(typed?.trim() ?? '');
  // The types just given Votes, named for the note that says so.
  const [votesAdded, setVotesAdded] = useState<string | null>(null);
  const editor = useOptionalEditorContext();
  const [makingForm, setMakingForm] = useState(false);
  const [formProblem, setFormProblem] = useState<string | null>(null);
  // Create a Suggestion Form is chosen, to be made on Publish.
  const [formPending, setFormPending] = useState(false);
  // One form at a time, whatever presses come in while it is made.
  const making = useRef(false);

  // Whether a read has landed: opened from a board's pill, the first one goes to that board's tab, and a re-read never
  // takes the person back there from a tab they picked since (Work Tracker 1661).
  const placed = useRef(false);
  const read = useCallback(async () => {
    try {
      const next = await readRoadmaps(scope);
      // Opened from a board's pill: that board's tab, wherever the tab in view is.
      const start =
        startBoardId && !placed.current
          ? next.boards.find((b) => b.id === startBoardId)
          : undefined;
      placed.current = true;
      if (start) setTabId(start.tabId);
      setData(next);
    } catch {
      setReadFailed(true);
    }
  }, [scope, startBoardId]);
  useEffect(() => {
    // oxlint-disable-next-line react/set-state-in-effect -- a fetch from the api: its state lands after the await, never synchronously
    void read();
  }, [read]);

  // The limit recovers without a reload (spec "Tiers"): the list is read again when the owner's tier or what this
  // person may do changes (an upgrade from the panel) and when the window is looked at again, and a refusal's
  // numbers from before it are forgotten. Publish stays pressable throughout: the server decides.
  const reread = useCallback(() => {
    setRefused(null);
    void read();
  }, [read]);
  useTierReread(tier, reread);

  // The pills follow the dialog's list (use-roadmaps-on-boards.ts).
  const roadmaps = data?.roadmaps;
  useEffect(() => {
    if (roadmaps) onRoadmaps?.(roadmaps);
  }, [roadmaps, onRoadmaps]);

  // The plan's tabs holding a board the api knows, in plan order, and the chosen one's boards (a board just drawn may
  // not be saved yet). A chosen tab with none falls back to the first that has some.
  const tabs = useMemo(() => {
    const seen = new Map<string, string>();
    for (const b of data?.boards ?? []) if (!seen.has(b.tabId)) seen.set(b.tabId, b.tabName);
    return [...seen].map(([id, name]) => ({ id, name }));
  }, [data]);
  const tab = tabs.find((t) => t.id === tabId) ?? tabs[0] ?? null;
  const boards = useMemo(
    () => (data && tab ? data.boards.filter((b) => b.tabId === tab.id) : []),
    [data, tab],
  );
  const board = boards.find((b) => b.id === boardId) ?? boards[0] ?? null;
  // Whether a tab has a board already out as a roadmap.
  const publishedOn = (id: string) =>
    !!data?.boards.some((b) => b.tabId === id && data.roadmaps.some((r) => r.boardId === b.id));
  const published = board ? (data?.roadmaps.find((r) => r.boardId === board.id) ?? null) : null;
  const settings: RoadmapSettings | null = board
    ? published
      ? settingsOf(published, board, data?.forms ?? [])
      : draft && boardId === board.id
        ? draft
        : defaultRoadmapSettings(board)
    : null;
  const url = published ? `${window.location.origin}${published.path}` : null;
  // The chosen card types whose cards would not show a vote: no Votes field, or none on the card.
  const lackVotes =
    settings?.voting && cardTypes
      ? settings.types.flatMap((id) => {
          const type = cardTypes.types.find((t) => t.id === id);
          return type && !typeShowsVotes(type) ? [type] : [];
        })
      : [];

  // The page as visitors will see it, for the preview (memoised on what changes the page, never the title).
  // Not built at all below 768px, where no preview shows (phrased so a window without matchMedia counts as wide).
  const narrow = useMediaQuery(NARROW);
  const preview = useRoadmapPreview(board, narrow ? null : settings);

  // A published roadmap with Voting on gives every chosen type that lacks Votes the field, as one change to the plan's
  // card types (one undo step): at Publish, when a type or Voting comes on later, and on opening one published before.
  // Each type is tried once per opening, so a save that does not take is never repeated. A draft changes nothing.
  const triedVotes = useRef(new Set<string>());
  const owedKey = published ? lackVotes.map((t) => t.id).join(' ') : '';
  useEffect(() => {
    const catalogue = cardTypes?.catalogue;
    if (!owedKey || !catalogue) return;
    const ids = new Set(owedKey.split(' ').filter((id) => !triedVotes.current.has(id)));
    if (ids.size === 0) return;
    for (const id of ids) triedVotes.current.add(id);
    const types = catalogue.types.filter((t) => ids.has(t.id));
    if (types.length === 0) return;
    cardTypes.saveCatalogue({
      ...catalogue,
      types: withInheritance(catalogue.types.map((t) => (ids.has(t.id) ? withVotesShown(t) : t))),
    });
    setVotesAdded(namesOf(types.map((t) => t.label)));
  }, [owedKey, cardTypes]);

  const putRoadmap = (roadmap: PublishedRoadmap) =>
    setData((d) =>
      d
        ? {
            ...d,
            roadmaps: [...d.roadmaps.filter((r) => r.boardId !== roadmap.boardId), roadmap],
          }
        : d,
    );

  // After a publish or an unpublish with Pro on: what the owner has published, read again (never worked out here).
  async function readUsage() {
    if (!tier.on) return;
    try {
      const next = await readRoadmaps(scope);
      setData((d) => (d && next.usage ? { ...d, usage: next.usage } : d));
      setRefused(null);
    } catch {
      // The count shown stays; the next opening reads it again.
    }
  }

  async function publish() {
    if (!board || !settings) return;
    let toSave = settings;
    if (formPending) {
      const code = await makeForm();
      if (!code) return;
      toSave = { ...settings, formCode: code };
    }
    setBusy(true);
    setSaveFailed(false);
    try {
      const { roadmap } = await saveRoadmap(scope, board.id, toSave);
      track('Plan', 'Created', 'Roadmap');
      putRoadmap(roadmap);
      void readUsage();
    } catch (error) {
      // Every roadmap the owner's tier allows is out: the panel says so, in the refusal's numbers.
      if (error instanceof RoadmapLimitReached)
        setRefused({ used: error.used, max: error.max, guest: error.guest });
      else setSaveFailed(true);
    }
    setBusy(false);
  }

  // Publish This One Instead: the plan's other roadmap comes down, then this board goes out in its place.
  async function swap(other: PublishedRoadmap) {
    setSwapping(null);
    setBusy(true);
    setSaveFailed(false);
    try {
      await saves.settled(other.boardId);
      await unpublishRoadmap(scope, other.boardId);
      track('Plan', 'Ended', 'Roadmap');
      setData((d) =>
        d ? { ...d, roadmaps: d.roadmaps.filter((r) => r.boardId !== other.boardId) } : d,
      );
      setRefused(null);
    } catch {
      setSaveFailed(true);
      setBusy(false);
      return;
    }
    await publish();
    // Publish leaves early without a suggestion form it was asked to make first.
    setBusy(false);
  }

  // Before publishing a change only moves the draft; once published it saves at once, keeping the link, and goes
  // back if the save fails. Two quick changes save in turn, the newest last (latest-saves.ts).
  async function change(next: RoadmapSettings) {
    if (!board) return;
    setSaveFailed(false);
    if (!published) {
      setBoardId(board.id);
      setDraft(next);
      return;
    }
    if (!settingsReady(next)) return;
    putRoadmap({ ...published, ...next });
    const ran = await saves.save(board.id, published, async () => {
      const { roadmap } = await saveRoadmap(scope, board.id, next);
      track('Plan', 'Changed', 'Roadmap');
      return roadmap;
    });
    // One that joined a save already going is answered with it.
    if (!ran) return;
    putRoadmap(ran.kept);
    if (!ran.failed) return;
    // The preview's heading goes back with the field, not left on the title that did not save.
    setTyped(null);
    setSaveFailed(true);
  }

  async function unpublish() {
    if (!board) return;
    setConfirming(null);
    setBusy(true);
    setSaveFailed(false);
    try {
      // A change still saving lands first: after the page came down it would put it out again.
      await saves.settled(board.id);
      await unpublishRoadmap(scope, board.id);
      track('Plan', 'Ended', 'Roadmap');
      setDraft(published ? settingsOf(published, board, data?.forms ?? []) : null);
      setBoardId(board.id);
      setData((d) =>
        d ? { ...d, roadmaps: d.roadmaps.filter((r) => r.boardId !== board.id) } : d,
      );
      void readUsage();
    } catch {
      setSaveFailed(true);
    }
    setBusy(false);
  }

  // Create Suggestion Form (public-roadmap.md "Suggest an Idea"): a form on a new tab whose cards wait in the board's
  // first hidden column, published, then chosen here; the page stays open throughout.
  const newForm = editor?.forms.newSuggestionForm;
  const hidden =
    board && settings ? board.columns.find((c) => !settings.columns.includes(c.status)) : undefined;
  // Makes the form and answers its code, or null (the problem is shown).
  async function makeForm(): Promise<string | null> {
    if (!board || !settings || !newForm || !hidden || !data || making.current) return null;
    const typeId = settings.types[0] ?? board.types[0]?.id;
    if (!typeId) return null;
    making.current = true;
    let code: string | null = null;
    setMakingForm(true);
    setFormProblem(null);
    try {
      const tabId = newForm({ boardElementId: board.id, status: hidden.status, typeId });
      if (!tabId) throw new Error('not_ready');
      // The api reads the stored form, so the new tab must be saved first: the save is queued a beat after the edit,
      // so a refusal means not yet, tried again until it lands (12 s at most).
      const deadline = Date.now() + 12_000;
      for (;;) {
        await new Promise((r) => setTimeout(r, 400));
        if (hasUnsavedWork() && Date.now() < deadline) continue;
        try {
          await apiPublishForm(scope.ownerId, scope.projectId, tabId, null);
          break;
        } catch (e) {
          if (Date.now() >= deadline) throw e;
        }
      }
      const before = new Set(data.forms.map((f) => f.code));
      const next = await readRoadmaps(scope);
      setData(next);
      const made = next.forms.find((f) => !before.has(f.code));
      if (!made) throw new Error('not_listed');
      code = made.code;
      // Counted where the form is made (Form·Created·Roadmap, useFormActions).
      setFormPending(false);
    } catch {
      setFormProblem('Couldn’t make the form. Try again in a moment.');
    }
    setMakingForm(false);
    making.current = false;
    return code;
  }

  // The dropdown's Create a Suggestion Form: on a roadmap already out it is made at once; otherwise on Publish.
  async function chooseCreate(on: boolean) {
    setFormProblem(null);
    if (!on || !published || !settings) {
      setFormPending(on);
      return;
    }
    const code = await makeForm();
    if (code) await change({ ...settings, formCode: code });
  }

  const state = !data
    ? readFailed
      ? 'error'
      : 'loading'
    : !board
      ? 'no-board'
      : !board.publishable
        ? 'unpublishable'
        : published
          ? 'published'
          : 'draft';

  // With Pro on, a board not yet out while every roadmap the owner's tier allows is: the count the api last gave (a
  // refused publish's, else the list's), never one worked out here. Unknown until the service has said.
  const usage = tier.on ? data?.usage : undefined;
  // The api counts the owner's roadmaps only while it syncs this plan's own: a plan with none out says no count.
  // The owner (or the owning team) then has it from their own subscription.
  const ownUsage = tier.on ? tierUsage(tier, 'publicRoadmaps') : null;
  const limitMax = refused?.max ?? usage?.limit ?? null;
  // A tier that publishes none (Free) is at its limit with nothing counted.
  const limitUsed =
    refused?.used ?? usage?.used ?? ownUsage?.used ?? (limitMax === 0 ? 0 : undefined);
  const atLimit =
    tier.on &&
    state === 'draft' &&
    limitMax !== null &&
    limitUsed !== undefined &&
    limitUsed >= limitMax;
  // A guest's plan (the api names no owner): Free's limit, counted in this plan alone, and nobody to offer an
  // upgrade. The note says to sign in, which makes the plan the person's own.
  const guestUsage = data?.guest ? data.usage : undefined;
  const guestAtLimit =
    state === 'draft' &&
    (!!refused?.guest ||
      (!!guestUsage &&
        guestUsage.limit !== null &&
        guestUsage.used !== undefined &&
        guestUsage.used >= guestUsage.limit));
  // Who holds the places: this plan's own roadmaps (the list is the plan's), or boards of the owner's other plans.
  const others = data?.roadmaps.filter((r) => r.boardId !== board?.id) ?? [];
  const other = others.length === 1 ? others[0] : undefined;
  const holder: RoadmapHolder = other
    ? { where: 'here', title: other.title }
    : others.length > 1
      ? { where: 'here-many' }
      : { where: 'elsewhere' };

  const ready = state === 'draft' || state === 'published';
  const pickTab = (id: string) => {
    setTabId(id);
    setFormPending(false);
    setBoardId(null);
    setDraft(null);
    setTyped(null);
    setSaveFailed(false);
  };
  const pickBoard = (id: string) => {
    setBoardId(id);
    setFormPending(false);
    setDraft(null);
    setTyped(null);
    setSaveFailed(false);
  };

  return (
    <Dialog
      open
      onClose={onClose}
      titleId={titleId}
      size="3xl"
      phoneSheet
      // One height whatever opens inside it (spec "The dialog"): the settings scroll within.
      className="max-h-[calc(100dvh-2rem)] overflow-hidden sm:h-[min(46rem,calc(100dvh-2rem))] max-sm:h-[85dvh]"
    >
      <HeroDialogHeader
        art={roadmapHeroArt}
        titleId={titleId}
        title="Publish Roadmap"
        subtitle="A public page of the cards you choose."
        help={<HelpArticleLink article="planPublicRoadmap" variant="header" />}
        onClose={onClose}
        underHandle
      />
      {ready ? (
        <RoadmapStatus url={url} onCopied={() => track('Plan', 'Copied', 'Roadmap')} />
      ) : null}
      {saveFailed ? (
        <div className="shrink-0 px-4 pt-3 sm:px-6">
          <Callout tone="error" role="alert">
            Couldn’t save. Try again.
          </Callout>
        </div>
      ) : null}
      <div className="flex min-h-0 flex-1" data-roadmap-dialog-state={state}>
        <div
          className="scrollbar-slim flex min-h-0 min-w-0 flex-1 flex-col gap-7 overflow-y-auto overscroll-contain px-4 py-5 sm:px-6 md:w-[24rem] md:flex-none md:border-r md:border-slate-200 md:dark:border-slate-800"
          data-roadmap-settings=""
        >
          {state === 'loading' ? <RoadmapSettingsSkeleton /> : null}
          {state === 'error' ? (
            <div className="flex items-center justify-between gap-3">
              <p role="alert" className="text-sm text-slate-700 dark:text-slate-200">
                Couldn’t load your roadmap.
              </p>
              <Button
                size="sm"
                variant="secondary"
                onClick={() => {
                  setReadFailed(false);
                  void read();
                }}
              >
                Try Again
              </Button>
            </div>
          ) : null}
          {state === 'no-board' ? (
            <p className="text-sm text-slate-700 dark:text-slate-200">
              This plan has no saved board to publish yet. Try again in a moment.
            </p>
          ) : null}
          <RoadmapSourcePicker
            tabs={tabs.map((t) => ({ id: t.id, label: t.name, published: publishedOn(t.id) }))}
            tabId={tab?.id ?? null}
            boards={boards.map((b) => ({
              id: b.id,
              label: b.title || b.tabName,
              published: !!data?.roadmaps.some((r) => r.boardId === b.id),
            }))}
            boardId={board?.id ?? null}
            disabled={busy}
            onTab={pickTab}
            onBoard={pickBoard}
          />
          {state === 'unpublishable' ? (
            <p className="text-sm text-slate-700 dark:text-slate-200">
              This board has no columns to publish.
            </p>
          ) : null}
          {atLimit && limitMax !== null && tier.settled ? (
            <RoadmapLimit
              tier={tier}
              max={limitMax}
              holder={holder}
              busy={busy || makingForm}
              // No swap where the tier publishes none: unpublishing another frees no place.
              onSwap={
                limitMax > 0 && other && settings && settingsReady(settings)
                  ? setSwapping
                  : undefined
              }
            />
          ) : null}
          {guestAtLimit ? (
            <GuestLimitNote
              sentence={roadmapGuestSentence(refused?.max ?? guestUsage?.limit ?? 1)}
            />
          ) : null}
          {ready && board && settings && data ? (
            <RoadmapSettingsForm
              key={board.id}
              board={board}
              forms={data.forms}
              settings={settings}
              disabled={busy || makingForm}
              createForm={
                newForm
                  ? {
                      pending: formPending,
                      choose: (on: boolean) => void chooseCreate(on),
                      busy: makingForm,
                      problem: formProblem,
                      hiddenColumn: hidden?.name ?? null,
                    }
                  : undefined
              }
              onChange={(next) => void change(next)}
              onTitleInput={setTyped}
              votesAdded={votesAdded && settings.voting ? votesAdded : null}
            />
          ) : null}
          {ready ? (
            <Callout tone="warning">
              Anyone with the link can see the chosen columns, card types and fields. People,
              comments and other fields are never shown.
            </Callout>
          ) : null}
        </div>
        {/* Beside the settings from 768px up (spec "The dialog"); a phone and a narrow window have none. */}
        <aside
          aria-label="Preview"
          className="hidden min-w-0 flex-1 flex-col gap-3 bg-slate-50 p-5 md:flex dark:bg-slate-950/40"
          data-roadmap-preview-pane=""
        >
          <div className="flex items-baseline justify-between gap-3">
            <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
              Preview
            </h3>
            <span className="text-xs text-slate-500 dark:text-slate-400">As visitors see it</span>
          </div>
          {ready && preview && settings ? (
            <RoadmapPreview
              page={preview}
              title={previewTitle || settings.title}
              intro={settings.intro ?? ''}
              voting={settings.voting}
              suggest={!!settings.ideas || !!settings.formCode || formPending}
              url={url}
            />
          ) : state === 'loading' ? (
            <RoadmapPreviewSkeleton />
          ) : (
            <p className="flex flex-1 items-center justify-center rounded-xl border border-dashed border-slate-300 px-6 text-center text-sm text-slate-500 dark:border-slate-700 dark:text-slate-400">
              The preview shows here once a board can be published.
            </p>
          )}
        </aside>
      </div>
      {ready ? (
        // The tools' one footer look (owner, 2026-11-17): pinned at the foot, the main action last. Stacked full width on
        // a phone; from md a row at the end, so the wide dialog keeps its height for the settings, and Unpublish's
        // confirm has room to open beside it, inside the dialog.
        <ToolFooter className="md:flex-row md:justify-end md:px-6 md:py-3">
          {state === 'draft' ? (
            <ToolFooterButton
              className={FOOTER_BUTTON}
              busy={busy || makingForm}
              // Never held off by the limit as last read (the owner may have upgraded since): a press asks the
              // api, which answers with the limit when it still holds.
              disabled={!settings || !settingsReady(settings)}
              onClick={() => void publish()}
            >
              Publish Roadmap
            </ToolFooterButton>
          ) : null}
          {state === 'published' ? (
            <>
              <ToolFooterButton
                className={FOOTER_BUTTON}
                variant="secondary"
                busy={busy}
                onClick={(e) => setConfirming(e.currentTarget)}
              >
                Unpublish
              </ToolFooterButton>
              <ToolFooterButton className={FOOTER_BUTTON} onClick={onClose}>
                Done
              </ToolFooterButton>
            </>
          ) : null}
        </ToolFooter>
      ) : null}
      {swapping && other ? (
        <ConfirmPopover
          anchor={swapping}
          {...roadmapSwapConfirm(other.title)}
          // Short enough to stay on one line in the confirm; its question names both boards.
          confirmLabel="Publish Instead"
          onConfirm={() => void swap(other)}
          onCancel={() => setSwapping(null)}
        />
      ) : null}
      {confirming ? (
        <ConfirmPopover
          anchor={confirming}
          message="Unpublish this roadmap?"
          warning="Its link stops working at once. Publishing again makes a new link."
          confirmLabel="Unpublish"
          onConfirm={() => void unpublish()}
          onCancel={() => setConfirming(null)}
        />
      ) : null}
    </Dialog>
  );
}
