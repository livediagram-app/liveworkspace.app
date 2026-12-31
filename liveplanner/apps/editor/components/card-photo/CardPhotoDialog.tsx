'use client';

// Add from Photo's dialog (docs/specs/026-plan/card-from-photo.md "The flow", Direction 3 "Photo First"): the photo
// is the header and the drop zone; reading sweeps a scan line over it; the review is a checklist of suggestions; each
// card added joins the run strip. On a desktop a 720 px dialog (pick, drop or paste; no webcam); on a phone the photo
// fills the screen and the review rises in a bottom sheet, with Add Card a split button whose camera half adds and
// takes another. Loaded on the first press (CardPhotoButton), never with the board.
import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { isComposingKey } from '@liveplanner/ui';
import { ASK_BUILT_IN_PER_PERSON_PER_DAY } from '@liveworkspace/ask';
import { askAiView, useAskAiChoice } from '@liveworkspace/ask/composer';
import { AiSource, PROVIDER_NAMES, useAiSource } from '@liveworkspace/settings-ui/ai-source';
import { useAiEnabled } from '@liveworkspace/settings-ui/ai-enabled';
import { Dialog } from '@liveworkspace/workbench/components/dialogs/Dialog';
import {
  accountDoor,
  useEditorAiScope,
} from '@liveworkspace/workbench/components/ai/ai-source-scope';
import { useIsMobileViewport } from '@liveworkspace/workbench/hooks/ui/useIsMobileViewport';
import { useLatest } from '@liveworkspace/workbench/hooks/ui/useLatest';
import { useOnline } from '@liveworkspace/workbench/hooks/ui/useOnline';
import { blobToDataUrl } from '@liveworkspace/workbench/lib/blob-data-url';
import { applyCardTypeChanges, type ItemTypeDef } from '@liveplanner/items';
import { usePlan } from '@/components/plan/PlanContext';
import { useOwnTier } from '@/components/tier/plan-tier';
import { AiCreditsLine, AiCreditsNotice } from '@/components/tier/TierParts';
import { useAiCredits } from '@/components/tier/use-ai-credits';
import { apiUploadImage } from '@/lib/api/images';
import { LearnMore } from '@/components/tour/LearnMore';
import { readPhoto } from './card-photo-client';
import { CARD_PHOTO_SEEN_KEY } from './CardPhotoButton';
import { firstPhoto } from './card-photo-copies';
import { photoHome } from './card-photo-review';
import { useCardPhotoRun } from './useCardPhotoRun';
import {
  CARD_PHOTO_HELP,
  CREDIT,
  type CardPhotoAt,
  openAiSettings,
  trackSource,
  loadCodec,
} from './card-photo-words';
import { SignInBody, DesktopBody } from './CardPhotoDesktop';
import { PhoneBody } from './CardPhotoPhone';

export { CARD_PHOTO_HELP, CARD_PHOTO_SIGN_IN, type CardPhotoAt } from './card-photo-words';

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
    spaceId: scope.spaceId,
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

  // Ctrl or ⌘ Enter anywhere in the review adds the card, with what is being typed: a value's field gives it up when it
  // is left, so it is left first, drawn, and the add read again with it. A refused add leaves the caret where it was.
  const latestAdd = useLatest(add);
  const onKeyDown = (e: React.KeyboardEvent) => {
    if (isComposingKey(e)) return;
    if (r.step === 'review' && e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
      e.preventDefault();
      const field = document.activeElement;
      flushSync(() => {
        if (field instanceof HTMLElement) field.blur();
      });
      void latestAdd.current(e.shiftKey);
      if (field instanceof HTMLElement && field.isConnected) field.focus({ preventScroll: true });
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
