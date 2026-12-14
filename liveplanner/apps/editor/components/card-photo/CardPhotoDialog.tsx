'use client';

// Add from Photo's dialog (docs/specs/026-plan/card-from-photo.md "The flow", Direction 3 "Photo First"): the photo
// is the header and the drop zone; reading sweeps a scan line over it; the review is a checklist of suggestions; each
// card added joins the run strip. On a desktop a 720 px dialog (pick, drop or paste; no webcam); on a phone the photo
// fills the screen and the review rises in a bottom sheet, with Add Card a split button whose camera half adds and
// takes another. Loaded on the first press (CardPhotoButton), never with the board.
import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { Button, ChevronDownIcon, CloseIcon, DialogFooter, SparkleIcon } from '@liveplanner/ui';
import { AI_CREDIT_COSTS } from '@liveworkspace/subscription';
import { ASK_BUILT_IN_PER_PERSON_PER_DAY } from '@liveworkspace/ask';
import { askAiView, useAskAiChoice } from '@liveworkspace/ask/composer';
import {
  AiSource,
  PROVIDER_NAMES,
  useAiSource,
  type AiSourceEvent,
} from '@liveworkspace/settings-ui/ai-source';
import { useAiEnabled } from '@liveworkspace/settings-ui/ai-enabled';
import { Callout } from '@liveworkspace/ui/callout';
import { Dialog } from '@liveworkspace/workbench/components/dialogs/Dialog';
import {
  accountDoor,
  useEditorAiScope,
} from '@liveworkspace/workbench/components/ai/ai-source-scope';
import { requestOpenSettings } from '@liveworkspace/workbench/lib/open-settings';
import { useIsMobileViewport } from '@liveworkspace/workbench/hooks/ui/useIsMobileViewport';
import { useOnline } from '@liveworkspace/workbench/hooks/ui/useOnline';
import { blobToDataUrl } from '@liveworkspace/workbench/lib/blob-data-url';
import { applyCardTypeChanges, type ItemTypeDef } from '@liveplanner/items';
import { usePlan } from '@/components/plan/PlanContext';
import type { EntryAdd } from '@/components/plan/CardEntryBox';
import { DescribeSignIn } from '@/components/describe/DescribePrompt';
import { authHrefWithReturn } from '@/components/chrome/auth-shared';
import { useOwnTier } from '@/components/tier/plan-tier';
import { AiCreditsLine, AiCreditsNotice } from '@/components/tier/TierParts';
import { useAiCredits } from '@/components/tier/use-ai-credits';
import { apiUploadImage } from '@/lib/api/images';
import { track } from '@/lib/telemetry';
import { LearnMore } from '@/components/tour/LearnMore';
import { readPhoto } from './card-photo-client';
// The first-use flag (design point 1A): once the phone's capture screen has been seen here, the camera button opens
// the camera straight away.
import { CARD_PHOTO_SEEN_KEY } from './CardPhotoButton';
import { firstPhoto } from './card-photo-copies';
import { photoHome, reviewTitle } from './card-photo-review';
import { DropZone, Pill, PhotoScrim, ScanLine, SwitchMark } from './PhotoBand';
import { PhotoChecklist } from './PhotoChecklist';
import { PhotoRunStrip } from './PhotoRunStrip';
import { CameraIcon, ExpandIcon, SpinnerIcon } from './photo-icons';
import { useCardPhotoRun, type PhotoRun } from './useCardPhotoRun';

export const CARD_PHOTO_HELP = '/help/plan/card-from-photo/';
export const CARD_PHOTO_SIGN_IN = 'Sign in to add cards from photos. Your plan stays as it is.';
const NEEDS_TITLE = 'Give the card a title.';
const CREDIT = `A photo uses ${AI_CREDIT_COSTS.ask} AI credit${AI_CREDIT_COSTS.ask === 1 ? '' : 's'}.`;

/** Where the dialog adds: the cell, its column's name, its lane's, its first type, and a photo already chosen. */
export type CardPhotoAt = {
  status: string;
  laneKey: string;
  columnName: string;
  laneLabel?: string;
  firstTypeId: string;
  add: EntryAdd;
  // A photo dropped on the cell, or taken with the camera straight from the button.
  file?: File;
  more?: boolean;
};

const openAiSettings = () => requestOpenSettings('ai');
const trackSource = (event: AiSourceEvent) =>
  event === 'opened'
    ? track('UI', 'Opened', 'AiSourceSettings')
    : track('UI', 'Added', 'AiSourceKey');

const loadCodec = async () =>
  (
    await import('@liveworkspace/workbench/lib/import-images/browser-codec')
  ).createBrowserImageCodec();

export function CardPhotoDialog({
  at,
  types,
  onClose,
}: {
  at: CardPhotoAt;
  // The types the board takes, for the type chip.
  types: readonly ItemTypeDef[];
  onClose: () => void;
}) {
  const plan = usePlan();
  const scope = useEditorAiScope();
  const signedIn = scope.signedIn;
  const aiOn = useAiEnabled();
  const online = useOnline();
  const phone = useIsMobileViewport();
  const tier = useOwnTier();
  const credits = useAiCredits(tier);
  const choice = useAskAiChoice();
  const { line, act } = useAiSource({
    request: signedIn && aiOn ? accountDoor() : null,
    teamId: scope.teamId,
    failure: null,
    openSettings: openAiSettings,
    track: trackSource,
  });
  const view = askAiView(line, choice);
  const builtIn = view.using === 'built-in' || view.using === 'loading';
  const titleId = useId();
  const where = `Adds to ${at.columnName}${at.laneLabel ? ` · ${at.laneLabel}` : ''}`;
  const mayChangeTypes = !!plan?.canEdit;
  const itemsScope = plan?.itemsScope ?? null;

  const r = useCardPhotoRun({
    types,
    firstTypeId: at.firstTypeId,
    columnName: at.columnName,
    aiOn,
    codec: loadCodec,
    toDataUrl: blobToDataUrl,
    send: (body, signal) => readPhoto(plan?.ownerId ?? '', body, signal),
    request: {
      projectId: itemsScope?.projectId ?? '',
      ...(scope.teamId ? { teamId: scope.teamId } : {}),
      ...(view.using === 'built-in' && view.key ? { ai: 'built-in' as const } : {}),
    },
    takeCredits: credits.take,
    settleCredits: credits.settle,
    homeOf: (type) => photoHome(type, mayChangeTypes),
    add: {
      types,
      upload: async (file) => {
        if (!itemsScope) throw new Error('Save this plan to your account to add images.');
        const { image } = await apiUploadImage(itemsScope, file);
        return { id: image.id, size: image.byteSize, type: image.contentType };
      },
      turnOnAttachments: (typeId) => {
        if (!plan) return false;
        const made = applyCardTypeChanges(
          plan.itemTypes.catalogue,
          [{ op: 'set', type: typeId, addFields: ['attachments'] }],
          [],
        );
        if (!made.ok || !made.catalogue) return false;
        plan.itemTypes.saveCatalogue(made.catalogue);
        return true;
      },
      // Add and Open opens the card once the dialog has closed (below), as a run thumbnail does: opened here, the
      // dialog's closing handed focus back to the camera button behind the card's panel, and its hover card showed
      // over the panel.
      add: (card, how) => at.add(card, { ...how, open: false }),
    },
    online: () => typeof navigator === 'undefined' || navigator.onLine !== false,
    announce: (words) => plan?.announce(words),
  });

  const close = useCallback(() => {
    r.close();
    onClose();
  }, [r, onClose]);

  // A photo handed in by a drop on the cell, or the camera straight from the button.
  const handed = useRef(false);
  useEffect(() => {
    if (handed.current || !at.file) return;
    handed.current = true;
    void r.choose(at.file, at.more);
  }, [at.file, at.more, r]);

  // A phone's capture screen, seen: next time the button opens the camera at once.
  useEffect(() => {
    if (phone && r.step === 'capture') {
      try {
        localStorage.setItem(CARD_PHOTO_SEEN_KEY, '1');
      } catch {
        // Storage refused (a private window): the screen shows again next time.
      }
    }
  }, [phone, r.step]);

  const picker = useRef<HTMLInputElement>(null);
  const camera = useRef<HTMLInputElement>(null);
  const titleBox = useRef<HTMLInputElement>(null);
  const pending = useRef<Promise<string | null> | null>(null);

  // On arrival in the review, focus goes to the title.
  useEffect(() => {
    if (r.step === 'review') requestAnimationFrame(() => titleBox.current?.focus());
  }, [r.step]);

  const pick = useCallback(
    async (list: FileList | null | undefined) => {
      // A file that isn't an image (the picker's All Files) is passed on too, so the band says so.
      const { file: photo, more } = firstPhoto(list);
      const file = photo ?? list?.[0] ?? null;
      if (!file) return;
      // Add Card and Take Another: the photo waits for the card before it.
      const before = pending.current;
      pending.current = null;
      if (before && !(await before)) return;
      void r.choose(file, more);
    },
    [r],
  );

  // A paste of an image while the dialog is open (only here, never on the board: design point 4A).
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      if (r.adding || r.step === 'review') return;
      const { file } = firstPhoto(e.clipboardData?.files);
      if (!file) return;
      e.preventDefault();
      void r.choose(file);
    };
    document.addEventListener('paste', onPaste);
    return () => document.removeEventListener('paste', onPaste);
  }, [r]);

  const [over, setOver] = useState(false);
  const dropProps = {
    onDragOver: (e: React.DragEvent) => {
      if (!Array.from(e.dataTransfer.items).some((i) => i.type.startsWith('image/'))) return;
      e.preventDefault();
      e.dataTransfer.dropEffect = 'copy';
      setOver(true);
    },
    onDragLeave: (e: React.DragEvent) => {
      if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setOver(false);
    },
    onDrop: (e: React.DragEvent) => {
      setOver(false);
      const { file, more } = firstPhoto(e.dataTransfer.files);
      if (!file) return;
      e.preventDefault();
      void r.choose(file, more);
    },
  };

  const add = useCallback(
    async (open: boolean) => {
      const id = await r.add(open);
      if (id && open) {
        onClose();
        plan?.openItem(id);
      }
      return id;
    },
    [r, onClose, plan],
  );

  const addAndTakeAnother = () => {
    // The camera opens in this press (a browser opens it only from one); the card is added meanwhile.
    pending.current = add(false);
    camera.current?.click();
  };

  const openRunCard = (id: string) => {
    close();
    plan?.openItem(id);
  };

  // Ctrl or ⌘ Enter anywhere in the review adds the card.
  const onKeyDown = (e: React.KeyboardEvent) => {
    if (r.step === 'review' && e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
      e.preventDefault();
      void add(e.shiftKey);
    }
  };

  const providerName =
    line?.kind === 'key' && view.using === 'key' ? PROVIDER_NAMES[line.provider] : 'Built-in AI';
  const readBy = r.provider
    ? r.provider === 'built-in'
      ? 'Read by Built-in AI'
      : `Read by ${view.key?.label ?? 'Your Key'} · ${PROVIDER_NAMES[r.provider as keyof typeof PROVIDER_NAMES] ?? r.provider}`
    : null;

  const source =
    signedIn && aiOn ? (
      <div className="flex flex-col gap-2">
        {builtIn ? <AiCreditsNotice tier={tier} spent={credits.spent} /> : null}
        <AiSource
          line={line}
          act={act}
          allowance={
            tier.on
              ? undefined
              : `Uses one of your ${ASK_BUILT_IN_PER_PERSON_PER_DAY} built-in AI questions a day`
          }
        />
        {builtIn ? <AiCreditsLine tier={tier} cost={CREDIT} /> : null}
        <p
          data-card-photo-privacy=""
          className="m-0 text-[12px] leading-snug text-slate-500 dark:text-slate-400"
        >
          Your photo is sent to {providerName} to suggest the card, made small and without its
          location. Nothing else on the plan is sent.{' '}
          <LearnMore href={`${CARD_PHOTO_HELP}#privacy`} />
        </p>
      </div>
    ) : null;

  const inputs = (
    <>
      <input
        ref={picker}
        type="file"
        accept="image/*"
        hidden
        data-card-photo-picker=""
        onChange={(e) => {
          void pick(e.target.files);
          e.target.value = '';
        }}
      />
      <input
        ref={camera}
        type="file"
        accept="image/*"
        capture="environment"
        hidden
        data-card-photo-camera=""
        onChange={(e) => {
          void pick(e.target.files);
          e.target.value = '';
        }}
      />
    </>
  );

  return (
    <Dialog
      open
      onClose={close}
      titleId={titleId}
      size="2xl"
      phoneSheet={false}
      closeOnBack
      initialFocus="container"
      className={`flex flex-col overflow-hidden sm:w-[45rem] ${phone ? 'bg-slate-950' : 'max-h-[min(52rem,92dvh)]'}`}
    >
      <div
        data-card-photo-dialog={r.step}
        className="flex min-h-0 flex-1 flex-col"
        onKeyDown={onKeyDown}
        {...dropProps}
      >
        {inputs}
        <span className="sr-only" aria-live="polite" role="status">
          {r.step === 'reading' ? (r.slow ? 'Still reading' : 'Reading the photo') : ''}
        </span>
        {!signedIn ? (
          <SignInBody titleId={titleId} where={where} onClose={close} />
        ) : phone ? (
          <PhoneBody
            r={r}
            at={at}
            titleId={titleId}
            where={where}
            online={online}
            types={types}
            source={source}
            readBy={readBy}
            credits={<AiCreditsNotice tier={tier} spent={credits.spent} />}
            titleBox={titleBox}
            onClose={close}
            onTake={() => camera.current?.click()}
            onChoose={() => picker.current?.click()}
            onAdd={(open) => void add(open)}
            onAddAnother={addAndTakeAnother}
            onOpenRunCard={openRunCard}
          />
        ) : (
          <DesktopBody
            r={r}
            titleId={titleId}
            where={where}
            online={online}
            over={over}
            types={types}
            source={source}
            readBy={readBy}
            credits={<AiCreditsNotice tier={tier} spent={credits.spent} />}
            titleBox={titleBox}
            onClose={close}
            onChoose={() => picker.current?.click()}
            onAdd={(open) => void add(open)}
            onOpenRunCard={openRunCard}
          />
        )}
      </div>
    </Dialog>
  );
}

function SignInBody({
  titleId,
  where,
  onClose,
}: {
  titleId: string;
  where: string;
  onClose: () => void;
}) {
  const href = useMemo(
    () =>
      authHrefWithReturn(
        '/sign-in/',
        `${window.location.pathname}${window.location.search}${window.location.hash}`,
      ),
    [],
  );
  return (
    <>
      <div className="relative h-24 border-b border-violet-200 bg-brand-50 dark:border-violet-900 dark:bg-brand-500/10">
        <PhotoScrim
          titleId={titleId}
          title="Add from Photo"
          where={where}
          onClose={onClose}
          light
        />
      </div>
      <DescribeSignIn>{CARD_PHOTO_SIGN_IN}</DescribeSignIn>
      <DialogFooter>
        <Button variant="secondary" size="sm" onClick={onClose}>
          Cancel
        </Button>
        <Button variant="primary" size="sm" onClick={() => window.location.assign(href)}>
          Sign In
        </Button>
      </DialogFooter>
    </>
  );
}

type BodyProps = {
  r: PhotoRun;
  titleId: string;
  where: string;
  online: boolean;
  types: readonly ItemTypeDef[];
  source: React.ReactNode;
  readBy: string | null;
  credits: React.ReactNode;
  titleBox: React.RefObject<HTMLInputElement | null>;
  onClose: () => void;
  onChoose: () => void;
  onAdd: (open: boolean) => void;
  onOpenRunCard: (id: string) => void;
};

function DesktopBody({
  r,
  titleId,
  where,
  online,
  over,
  types,
  source,
  readBy,
  credits,
  titleBox,
  onClose,
  onChoose,
  onAdd,
  onOpenRunCard,
}: BodyProps & { over: boolean }) {
  const withPhoto = (r.step === 'reading' || r.step === 'review') && r.preview;
  return (
    <>
      {withPhoto ? (
        <div
          className={`relative shrink-0 overflow-hidden bg-slate-900 ${r.step === 'reading' ? 'h-[300px]' : 'h-[240px]'} ${over ? 'ring-4 ring-inset ring-brand-500' : ''}`}
        >
          <img
            src={r.preview ?? undefined}
            alt="The photo for this card"
            className="absolute inset-0 size-full object-contain"
          />
          {r.step === 'reading' ? <ScanLine /> : null}
          <PhotoScrim titleId={titleId} title="Add from Photo" where={where} onClose={onClose} />
          <div className="absolute inset-x-3.5 bottom-3.5 flex items-center gap-2">
            {r.step === 'reading' ? (
              <Pill role="status">
                <span className="text-violet-300">
                  <SpinnerIcon />
                </span>
                {r.slow ? 'Still reading… this can take up to 20 seconds.' : 'Reading the photo…'}
              </Pill>
            ) : (
              <KeepPill r={r} label="Keep Photo on Card" />
            )}
            <Pill className="ml-auto" onClick={r.changePhoto}>
              Change Photo
            </Pill>
          </div>
        </div>
      ) : (
        <div
          className={`relative shrink-0 border-b border-violet-200 bg-brand-50 pb-6 dark:border-violet-900/70 dark:bg-brand-500/10 ${
            r.step === 'next' ? 'min-h-[240px]' : 'min-h-[260px]'
          }`}
        >
          <PhotoScrim
            titleId={titleId}
            title="Add from Photo"
            where={where}
            onClose={onClose}
            light
          />
          {r.preparing ? (
            <div className="flex h-[200px] items-center justify-center pt-10 text-[13px] text-slate-600 dark:text-slate-300">
              <SpinnerIcon />
              <span className="ml-2">Preparing the photo…</span>
            </div>
          ) : (
            <DropZone
              over={over}
              lead={r.step === 'next' ? r.added : null}
              said={r.bandSaid}
              next={r.step === 'next'}
              onChoose={onChoose}
            />
          )}
        </div>
      )}
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pb-3.5 pt-3">
        {r.step === 'capture' || r.step === 'next' ? (
          !online ? (
            <OfflineNote />
          ) : (
            source
          )
        ) : r.step === 'reading' ? (
          <Skeleton />
        ) : r.review ? (
          <Review
            r={r}
            types={types}
            credits={credits}
            titleBox={titleBox}
            phone={false}
            onChoose={onChoose}
            onAdd={onAdd}
          />
        ) : null}
      </div>
      {r.step === 'next' ? (
        <PhotoRunStrip run={r.run} phone={false} onOpen={onOpenRunCard} />
      ) : null}
      <DialogFooter>
        {r.step === 'reading' ? (
          <>
            <Button variant="ghost" size="sm" className="mr-auto" onClick={r.fillIn}>
              Fill In Myself
            </Button>
            <Button variant="secondary" size="sm" onClick={onClose}>
              Cancel
            </Button>
            <Button variant="primary" size="sm" disabled>
              Add Card
            </Button>
          </>
        ) : r.step === 'review' ? (
          <ReviewActions r={r} readBy={readBy} onClose={onClose} onAdd={onAdd} />
        ) : r.step === 'next' ? (
          <Button variant="secondary" size="sm" onClick={onClose}>
            Close
          </Button>
        ) : (
          <Button variant="secondary" size="sm" onClick={onClose}>
            Cancel
          </Button>
        )}
      </DialogFooter>
    </>
  );
}

function ReviewActions({
  r,
  readBy,
  onClose,
  onAdd,
}: {
  r: PhotoRun;
  readBy: string | null;
  onClose: () => void;
  onAdd: (open: boolean) => void;
}) {
  const titled = !!(r.review && reviewTitle(r.review));
  return (
    <>
      <span className="mr-auto flex min-w-0 flex-col text-[12px]">
        {r.addSaid ? (
          <span role="alert" className="text-rose-700 dark:text-rose-300">
            {r.addSaid}
          </span>
        ) : !titled ? (
          <span className="text-slate-500 dark:text-slate-400">{NEEDS_TITLE}</span>
        ) : readBy ? (
          <span className="truncate text-slate-500 dark:text-slate-400">{readBy}</span>
        ) : null}
      </span>
      <Button variant="secondary" size="sm" onClick={onClose}>
        Cancel
      </Button>
      <Button
        variant="secondary"
        size="sm"
        aria-label="Add and Open"
        title="Add and Open"
        disabled={!titled || r.adding}
        onClick={() => onAdd(true)}
      >
        <ExpandIcon />
      </Button>
      <Button
        variant="primary"
        size="sm"
        busy={r.adding}
        disabled={!titled}
        onClick={() => onAdd(false)}
      >
        {r.adding ? 'Adding…' : 'Add Card'}
      </Button>
    </>
  );
}

function KeepPill({ r, label }: { r: PhotoRun; label: string }) {
  if (r.home.kind === 'none')
    return (
      <Pill role="switch" ariaChecked={false} disabled onClick={() => {}}>
        <SwitchMark on={false} />
        Photo won’t be kept
      </Pill>
    );
  return (
    <Pill role="switch" ariaChecked={r.keep} onClick={() => r.setKeep(!r.keep)}>
      <SwitchMark on={r.keep} />
      {label}
    </Pill>
  );
}

function OfflineNote() {
  return (
    <Callout tone="warning" role="status">
      You’re offline. Add from Photo needs a connection.
    </Callout>
  );
}

function Skeleton() {
  return (
    <div aria-hidden className="flex flex-col">
      {['70%', '90%', '40%', '25%'].map((w, i) => (
        <div
          key={i}
          className="grid grid-cols-[24px_96px_minmax(0,1fr)] items-center gap-2.5 border-b border-slate-100 py-3 last:border-b-0 dark:border-slate-800"
        >
          <span className="size-[18px] animate-pulse rounded bg-slate-200 motion-reduce:animate-none dark:bg-slate-700" />
          <span className="h-2.5 w-14 rounded bg-slate-200 dark:bg-slate-700" />
          <span
            className="h-2.5 animate-pulse rounded-md bg-slate-200 motion-reduce:animate-none dark:bg-slate-700"
            style={{ width: w }}
          />
        </div>
      ))}
    </div>
  );
}

/** The review's note, callout, type chip and checklist (both layouts). */
function Review({
  r,
  types,
  credits,
  titleBox,
  phone,
  onChoose,
  onAdd,
}: {
  r: PhotoRun;
  types: readonly ItemTypeDef[];
  credits: React.ReactNode;
  titleBox: React.RefObject<HTMLInputElement | null>;
  phone: boolean;
  onChoose: () => void;
  onAdd: (open: boolean) => void;
}) {
  const review = r.review!;
  const suggested = review.rows.some((row) => row.suggested);
  const kept = r.home.kind !== 'none';
  return (
    <div className="flex flex-col gap-2">
      {r.callout ? (
        <PhotoCalloutView r={r} phone={phone} credits={credits} onChoose={onChoose} />
      ) : null}
      <div className="flex items-center gap-2 text-[12px] text-slate-600 dark:text-slate-300">
        {suggested ? (
          <>
            <span className="text-violet-600 dark:text-violet-300">
              <SparkleIcon size={14} aria-hidden />
            </span>
            <span>
              <b className="text-slate-900 dark:text-slate-50">Suggested by AI</b>
              {phone
                ? null
                : ' Untick what’s wrong, click to change. Nothing is added until Add Card.'}
            </span>
          </>
        ) : (
          <span>
            {kept && r.keep
              ? 'Fill in the card. The photo is kept on the card.'
              : 'Fill in the card.'}
          </span>
        )}
        <TypeChip types={types} value={r.typeId} onPick={r.pickType} />
      </div>
      {r.home.kind === 'none' ? (
        <p className="m-0 text-[12px] text-slate-600 dark:text-slate-300">
          {r.type.label} cards can’t hold photos, so this one won’t be kept. An Editor can turn on
          Attachments in Card Types.
        </p>
      ) : null}
      <PhotoChecklist
        rows={review.rows}
        type={r.type}
        phone={phone}
        titleRef={titleBox}
        onToggle={r.toggle}
        onChange={r.change}
        onEnter={onAdd}
      />
      {r.home.kind === 'turn-on' && r.keep ? (
        <p className="m-0 text-[12px] text-slate-600 dark:text-slate-300">
          {r.type.label} cards will gain Attachments to hold the photo.
        </p>
      ) : null}
    </div>
  );
}

function TypeChip({
  types,
  value,
  onPick,
}: {
  types: readonly ItemTypeDef[];
  value: string;
  onPick: (id: string) => void;
}) {
  const type = types.find((t) => t.id === value);
  return (
    <label className="relative ml-auto inline-flex shrink-0 items-center gap-1.5 rounded-md border border-slate-200 bg-white px-2 py-0.5 text-[12px] font-medium text-slate-700 focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-brand-700 pointer-coarse:min-h-9 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200">
      <span aria-hidden className="size-3.5 rounded" style={{ backgroundColor: type?.color }} />
      {type?.label}
      <ChevronDownIcon size={11} />
      <select
        aria-label={`Card type: ${type?.label ?? ''}`}
        value={value}
        className="absolute inset-0 cursor-pointer opacity-0"
        onChange={(e) => onPick(e.target.value)}
      >
        {types.map((t) => (
          <option key={t.id} value={t.id}>
            {t.label}
          </option>
        ))}
      </select>
    </label>
  );
}

function PhotoCalloutView({
  r,
  phone,
  credits,
  onChoose,
}: {
  r: PhotoRun;
  phone: boolean;
  credits: React.ReactNode;
  onChoose: () => void;
}) {
  const c = r.callout!;
  switch (c.kind) {
    case 'credits':
      return <>{credits}</>;
    case 'unavailable':
      return (
        <Callout tone="info" role="status">
          {c.text}
        </Callout>
      );
    case 'offline':
      return (
        <Callout tone="warning" role="alert" action={{ label: 'Retry', onSelect: r.retry }}>
          {c.text}
        </Callout>
      );
    case 'failed':
      return (
        <Callout tone="warning" role="alert" action={{ label: 'Try Again', onSelect: r.retry }}>
          {c.text}
        </Callout>
      );
    case 'limit':
      return (
        <Callout
          tone="warning"
          role="alert"
          action={{ label: 'Setup Key', onSelect: openAiSettings }}
        >
          {c.text}
        </Callout>
      );
    case 'key':
      return (
        <Callout tone="error" role="alert" action={{ label: 'Fix Key', onSelect: openAiSettings }}>
          {c.text}
        </Callout>
      );
    case 'unreadable':
      return (
        <Callout
          tone="info"
          role="alert"
          action={{
            label: phone ? 'Retake' : 'Choose Another',
            onSelect: phone ? r.changePhoto : onChoose,
          }}
        >
          {c.text}
        </Callout>
      );
  }
}

function PhoneBody({
  r,
  titleId,
  where,
  online,
  types,
  source,
  readBy,
  credits,
  titleBox,
  onClose,
  onTake,
  onChoose,
  onAdd,
  onAddAnother,
  onOpenRunCard,
}: BodyProps & {
  at: CardPhotoAt;
  onTake: () => void;
  onAddAnother: () => void;
}) {
  const [full, setFull] = useState(false);
  const drag = useRef<number | null>(null);
  const top = (
    <div className="absolute inset-x-0 top-0 z-[2]">
      <PhotoScrim titleId={titleId} title="Add from Photo" where={where} onClose={onClose} />
    </div>
  );
  const sheet =
    'absolute inset-x-0 bottom-0 z-[3] flex flex-col rounded-t-[22px] bg-white shadow-[0_-10px_30px_rgba(2,6,23,0.35)] dark:bg-slate-900';
  const handle = (
    <button
      type="button"
      aria-label={full ? 'Show the photo' : 'Show the whole review'}
      className="touch-target relative mx-auto mt-2 block h-1.5 w-10 shrink-0 rounded-full bg-slate-300 dark:bg-slate-600"
      onClick={() => setFull((f) => !f)}
      onPointerDown={(e) => {
        drag.current = e.clientY;
      }}
      onPointerUp={(e) => {
        if (drag.current === null) return;
        const moved = e.clientY - drag.current;
        drag.current = null;
        if (moved < -40) setFull(true);
        if (moved > 40) setFull(false);
      }}
    />
  );
  const photo = r.preview ? (
    <img
      src={r.preview}
      alt="The photo for this card"
      className="absolute inset-0 size-full object-contain"
    />
  ) : null;
  const big = 'min-h-[60px] w-full justify-center text-[16px]';

  if (r.step === 'reading')
    return (
      <div className="relative min-h-0 flex-1 bg-slate-950">
        <div className="absolute inset-x-0 top-0 bottom-[172px] overflow-hidden">
          {photo}
          <ScanLine />
          <div className="absolute inset-x-0 bottom-9 flex justify-center">
            <Pill role="status">
              <span className="text-violet-300">
                <SpinnerIcon />
              </span>
              {r.slow ? 'Still reading… up to 20 seconds.' : 'Reading the photo…'}
            </Pill>
          </div>
        </div>
        {top}
        <div className={`${sheet} h-[172px]`}>
          {handle}
          <div aria-hidden className="flex flex-col gap-2.5 px-4 pt-2.5">
            <span className="h-4 w-4/5 animate-pulse rounded-md bg-slate-200 motion-reduce:animate-none dark:bg-slate-700" />
            <span className="h-2.5 w-1/2 animate-pulse rounded-md bg-slate-200 motion-reduce:animate-none dark:bg-slate-700" />
          </div>
          <div className="mt-auto flex items-center gap-2 border-t border-slate-100 px-4 py-3 dark:border-slate-800">
            <Button variant="ghost" size="md" onClick={r.fillIn}>
              Fill In Myself
            </Button>
            <Button variant="secondary" size="md" className="ml-auto" onClick={r.changePhoto}>
              Retake
            </Button>
            <Button variant="secondary" size="md" onClick={onClose}>
              Cancel
            </Button>
          </div>
        </div>
      </div>
    );

  if (r.step === 'review' && r.review)
    return (
      <div className="relative min-h-0 flex-1 bg-slate-950">
        {full ? null : (
          <div className="absolute inset-x-0 top-0 bottom-[60%] overflow-hidden">
            {photo}
            <div className="absolute bottom-9 left-3 flex gap-2">
              <KeepPill r={r} label="Keep Photo" />
              <Pill onClick={r.changePhoto}>Retake</Pill>
            </div>
          </div>
        )}
        {full ? null : top}
        <div className={`${sheet} ${full ? 'top-0 rounded-none' : 'h-[60%]'}`}>
          {full ? (
            <div className="flex items-center gap-2.5 border-b border-slate-100 py-2.5 pl-4 pr-2 dark:border-slate-800">
              {r.preview ? (
                <img src={r.preview} alt="" className="h-[42px] w-14 rounded-lg object-cover" />
              ) : null}
              <div className="min-w-0 flex-1">
                <h2
                  id={titleId}
                  className="m-0 text-[16px] font-bold text-slate-900 dark:text-slate-50"
                >
                  Add from Photo
                </h2>
                <p className="m-0 truncate text-[12px] text-slate-500 dark:text-slate-400">
                  {where}
                </p>
              </div>
              <Button variant="ghost" size="md" aria-label="Close" onClick={onClose}>
                <CloseIcon size={16} />
              </Button>
            </div>
          ) : null}
          {handle}
          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-2 pt-1">
            <Review
              r={r}
              types={types}
              credits={credits}
              titleBox={titleBox}
              phone
              onChoose={onChoose}
              onAdd={onAdd}
            />
            {readBy ? (
              <p className="m-0 pt-2.5 text-[12px] text-slate-500 dark:text-slate-400">{readBy}</p>
            ) : null}
          </div>
          <div className="flex flex-col gap-1.5 border-t border-slate-100 px-4 py-3 dark:border-slate-800">
            {r.addSaid ? (
              <p role="alert" className="m-0 text-[13px] text-rose-700 dark:text-rose-300">
                {r.addSaid}
              </p>
            ) : null}
            <div className="flex items-center gap-2">
              <Button variant="secondary" size="md" onClick={onClose}>
                Cancel
              </Button>
              <div className="ml-auto flex flex-1 items-stretch">
                <Button
                  variant="primary"
                  size="md"
                  busy={r.adding}
                  disabled={!reviewTitle(r.review)}
                  className="flex-1 justify-center rounded-r-none"
                  onClick={() => onAdd(false)}
                >
                  {r.adding ? 'Adding…' : 'Add Card'}
                </Button>
                <Button
                  variant="primary"
                  size="md"
                  aria-label="Add Card and Take Another"
                  disabled={!reviewTitle(r.review) || r.adding}
                  className="rounded-l-none border-l border-l-white/35"
                  onClick={onAddAnother}
                >
                  <CameraIcon size={18} />
                </Button>
              </div>
            </div>
          </div>
        </div>
      </div>
    );

  // Capture, first use, and the next photo of the run.
  return (
    <div className="relative min-h-0 flex-1 bg-slate-950">
      {top}
      {r.step === 'next' && r.added ? (
        <p
          role="status"
          className="absolute inset-x-4 top-24 z-[2] m-0 rounded-xl bg-emerald-50 px-3.5 py-3 text-[14px] font-semibold text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-200"
        >
          {r.added}
        </p>
      ) : (
        <div className="absolute inset-x-10 top-[18%] flex h-[34%] flex-col items-center justify-center gap-2.5 rounded-[22px] border-2 border-dashed border-violet-300/60 text-violet-300">
          {r.preparing ? <SpinnerIcon size={24} /> : <CameraIcon size={36} />}
          <p className="m-0 max-w-[220px] text-center text-[15px] text-slate-200">
            {r.preparing ? 'Preparing the photo…' : 'Fill the frame with the object, in good light'}
          </p>
        </div>
      )}
      <div className={sheet}>
        {handle}
        <div className="flex flex-col gap-3 px-4 pb-6 pt-2.5">
          {r.bandSaid ? (
            <p role="alert" className="m-0 text-[13px] text-rose-700 dark:text-rose-300">
              {r.bandSaid}
            </p>
          ) : null}
          {r.step === 'next' ? <PhotoRunStrip run={r.run} phone onOpen={onOpenRunCard} /> : null}
          {!online ? <OfflineNote /> : null}
          <Button variant="primary" size="md" className={big} onClick={onTake}>
            <CameraIcon size={18} />
            {r.step === 'next' ? 'Take Another' : 'Take Photo'}
          </Button>
          <Button variant="secondary" size="md" className={big} onClick={onChoose}>
            Choose Photo
          </Button>
          {r.step === 'next' ? (
            <Button variant="secondary" size="md" className={big} onClick={onClose}>
              Close
            </Button>
          ) : (
            source
          )}
        </div>
      </div>
    </div>
  );
}
