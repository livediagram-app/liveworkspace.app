'use client';

// Connect File from the tab bar's Connect a File, and liveknowledge's sidebar (liveworkspace/docs/specs/004-index/
// connected-tabs.md "From the tab bar", "The Connect File wizard"; Work Tracker 1814, owner 2026-12-15 Direction A): a
// short wizard in one centred dialog (a tall sheet on a phone) under the dialog hero header, held at one height so no
// step moves it. Two doors first: Create Something New (the default) leads to a gallery of every app's kinds, then a
// light name and template step, then the making; Connect an Existing File is the start screen's Connect list,
// unchanged. From the second step on the header's Back goes one step back; Escape closes from any step. Making runs
// through the index's `POST /items/:id/beside` (the kind's app's own template door), and a file whose tab never goes
// in, or whose making was cancelled, is taken away again (makeBeside), so closing always leaves nothing behind.
import { useId, useRef, useState } from 'react';
import {
  besideName,
  maybeMade,
  newAttempt,
  type BesideKind,
  type IndexClient,
  type Level,
} from '@liveworkspace/index-client';
import { Button } from '@liveworkspace/ui';
import { HeroDialogHeader } from '@liveworkspace/ui/dialog-hero';
import { workbenchHelp } from '../primitives/WorkbenchHelp';
import { connectFileHeroArt } from '@liveworkspace/ui/dialog-hero-art/connect-file';
import { Dialog } from '../dialogs/Dialog';
import { indexClient } from '../../lib/index-client';
import { workbench } from '../../bindings';
import { makeBeside } from './connect-file';
import {
  CONNECT_TITLE,
  CREATE_TITLE,
  DOORS_TITLE,
  createButton,
  createErrorWords,
  doorsLine,
  galleryLine,
  nameStepLine,
  nameStepTitle,
  startingTemplate,
  suggestedKind,
} from './connect-create-words';
import { DoorsStep, GalleryStep, MakingStep, NameStep } from './connect-create';
import { CONNECT_DEFAULT_INK, inkStyle } from './ConnectPicker';
import {
  CONNECT_FILE_LINE,
  ConnectFilePanel,
  type ConnectFilePanelProps,
} from './ConnectFilePanel';

export type ConnectFileDialogProps = ConnectFilePanelProps & {
  onClose: () => void;
  // The line under Connect an Existing File: the start screen's by default; liveknowledge's sidebar says where the
  // row goes.
  connectLine?: string;
  client?: Pick<
    IndexClient,
    'listItems' | 'makeConnection' | 'makeBeside' | 'takeBackConnection' | 'deleteItem'
  >;
};

export type WizardStep = 'doors' | 'gallery' | 'name' | 'making' | 'connect';

// The step Back goes to from each; none from the first, or while making.
const BACK: Readonly<Partial<Record<WizardStep, WizardStep>>> = {
  gallery: 'doors',
  name: 'gallery',
  connect: 'doors',
};

export function ConnectFileDialog({
  onClose,
  onConnected,
  onGoTo,
  connectLine = CONNECT_FILE_LINE,
  client = indexClient,
  ...panel
}: ConnectFileDialogProps) {
  const { hostId, hostKind, hostManaged, hostApp, hostTitle, grant, newTabId, addTab, offer } =
    panel;
  const titleId = useId();
  const formId = useId();
  const suggested = suggestedKind(hostApp, offer);
  const [step, setStep] = useState<WizardStep>('doors');
  // Which way the last move went, for the body's slide.
  const [forward, setForward] = useState(true);
  const [door, setDoor] = useState<'create' | 'connect'>('create');
  const [focusedKind, setFocusedKind] = useState<BesideKind>(suggested);
  const [kind, setKind] = useState<BesideKind | null>(null);
  const [name, setName] = useState('');
  const [template, setTemplate] = useState('');
  const [level, setLevel] = useState<Level>('edit');
  // A new file is the person's own, so a tab back costs nothing: both ways starts on wherever it may be.
  const [both, setBoth] = useState(hostManaged);
  const [optionsOpen, setOptionsOpen] = useState(false);
  const [stage, setStage] = useState<0 | 1 | 2 | 3>(0);
  const [error, setError] = useState<string | null>(null);
  // Set once the person closes while a file is being made: what was made is taken away, and nothing opens.
  const cancelled = useRef(false);
  // The new tab's id names the attempt: tried again, the index finds the file an unheard try made (attempt.ts).
  const [attempt] = useState(() => newAttempt(newTabId));

  const go = (next: WizardStep, ahead = true) => {
    setForward(ahead);
    setStep(next);
  };
  const back = BACK[step];
  const close = () => {
    cancelled.current = true;
    onClose();
  };

  const pick = (chosen: BesideKind) => {
    setKind(chosen);
    const host = hostTitle?.trim();
    setName(host ? besideName(host, chosen.noun) : `New ${chosen.label}`);
    setTemplate(startingTemplate(chosen, offer));
    setError(null);
    go('name');
  };

  const create = async () => {
    const asked = name.trim();
    if (!kind || !asked || step === 'making') return;
    cancelled.current = false;
    setError(null);
    setStage(0);
    go('making');
    let retake: (() => Promise<unknown>) | null = null;
    try {
      const held = await grant();
      // The grant is the index's, so a missing one is the index out of reach.
      if (!held) throw new Error('no grant');
      const again = attempt.begun();
      const tabId = attempt.id();
      const asks = {
        client,
        hostId,
        grant: held,
        tabId,
        ask: { kind: kind.id, template, name: asked },
        level,
        both: both && hostManaged,
      };
      retake = () =>
        makeBeside({
          ...asks,
          again: true,
          addTab: () => Promise.reject(new Error('cancelled')),
        });
      const made = await makeBeside({
        ...asks,
        again,
        addTab: async (answer) => {
          attempt.done();
          retake = null;
          // Closed while the index made it: the tab never goes in, and makeBeside takes the file away.
          if (cancelled.current) throw new Error('cancelled');
          setStage(1);
          await addTab(answer, tabId);
          setStage(2);
        },
      });
      workbench.track('Tab', 'Added', both && hostManaged ? 'ConnectedBoth' : 'Connected');
      if (cancelled.current) return;
      setStage(3);
      onClose();
      onConnected(tabId, made);
    } catch (failure) {
      if (cancelled.current) {
        // Closed, and the index's answer never came: asked for once more, so a file it made is taken away.
        if (maybeMade(failure)) void retake?.().catch(() => undefined);
        return;
      }
      setError(createErrorWords(failure, kind, hostKind));
      go('name', false);
    }
  };

  const header =
    step === 'doors'
      ? { title: DOORS_TITLE, subtitle: doorsLine(hostTitle) }
      : step === 'gallery'
        ? { title: CREATE_TITLE, subtitle: galleryLine(hostManaged) }
        : step === 'connect'
          ? { title: CONNECT_TITLE, subtitle: connectLine }
          : {
              title: kind ? nameStepTitle(kind) : CREATE_TITLE,
              subtitle:
                step === 'making'
                  ? 'Making it and connecting it as a tab'
                  : kind
                    ? nameStepLine(kind)
                    : '',
            };

  const footer =
    step === 'doors'
      ? {
          hint: 'Arrow keys choose · Enter continues',
          go: 'Continue',
          onGo: () => (door === 'create' ? go('gallery') : go('connect')),
        }
      : step === 'gallery'
        ? { hint: 'Arrow keys move · Enter picks', go: 'Continue', onGo: () => pick(focusedKind) }
        : step === 'name' && kind
          ? { hint: 'Enter creates', go: error ? 'Try Again' : createButton(kind), submit: true }
          : step === 'making'
            ? { hint: '', go: 'Creating', busy: true }
            : null;

  return (
    <Dialog open onClose={close} titleId={titleId} size="xl" phoneSheet="tall">
      <HeroDialogHeader
        art={connectFileHeroArt}
        titleId={titleId}
        title={header.title}
        subtitle={header.subtitle}
        help={workbenchHelp('connectFile')}
        onClose={close}
        {...(back ? { onBack: () => go(back, false), backLabel: 'Back' } : {})}
      />
      {/* One height for every step: 38rem, short of the window's height less the header and the panel's margin, so
          the footer never leaves the screen; on a phone the tall sheet's, the body filling what the header leaves. */}
      <div
        data-connect-wizard={step}
        className={`flex h-[min(38rem,80vh,calc(100dvh-8.5rem))] flex-col text-[var(--cp-text)] max-sm:h-auto max-sm:min-h-0 max-sm:flex-1 ${CONNECT_DEFAULT_INK}`}
        style={inkStyle(undefined)}
      >
        <div
          key={step}
          className={`flex min-h-0 flex-1 flex-col overflow-y-auto px-5 pt-5 pb-5 max-sm:px-4 max-sm:pt-4 max-sm:pb-4 ${
            forward ? 'animate-view-forward' : 'animate-view-back'
          } motion-reduce:animate-none`}
        >
          {step === 'doors' ? (
            <DoorsStep
              hostKind={hostKind}
              suggested={suggested}
              chosen={door}
              onChoose={setDoor}
              onCreate={() => go('gallery')}
              onConnect={() => go('connect')}
            />
          ) : step === 'gallery' ? (
            <GalleryStep
              hostKind={hostKind}
              suggested={suggested}
              onFocusKind={setFocusedKind}
              onPick={pick}
            />
          ) : step === 'name' && kind ? (
            <NameStep
              formId={formId}
              kind={kind}
              hostKind={hostKind}
              hostTitle={hostTitle}
              hostManaged={hostManaged}
              name={name}
              onName={setName}
              template={template}
              onTemplate={setTemplate}
              level={level}
              onLevel={setLevel}
              both={both}
              onBoth={setBoth}
              optionsOpen={optionsOpen}
              onOptionsOpen={setOptionsOpen}
              error={error}
              onSubmit={() => void create()}
            />
          ) : step === 'making' && kind ? (
            <MakingStep kind={kind} name={name.trim()} stage={stage} />
          ) : (
            <ConnectFilePanel
              {...panel}
              client={client}
              labelledBy={titleId}
              onCreateNew={() => go('gallery')}
              onConnected={(tabId, made) => {
                onClose();
                onConnected(tabId, made);
              }}
              onGoTo={(tabId) => {
                onClose();
                onGoTo(tabId);
              }}
            />
          )}
        </div>
        {footer ? (
          <div className="flex shrink-0 items-center gap-2 border-t border-[var(--cp-border)] px-5 py-3 max-sm:px-4">
            <span className="flex-1 text-[12px] text-[var(--cp-muted)] max-sm:hidden">
              {footer.hint}
            </span>
            <Button variant="secondary" size="sm" className="max-sm:flex-1" onClick={close}>
              Cancel
            </Button>
            <Button
              size="sm"
              className="max-sm:flex-1"
              busy={'busy' in footer && footer.busy}
              disabled={'submit' in footer && !name.trim()}
              {...('submit' in footer
                ? { type: 'submit' as const, form: formId }
                : 'onGo' in footer
                  ? { onClick: footer.onGo }
                  : {})}
            >
              {footer.go}
            </Button>
          </div>
        ) : null}
      </div>
    </Dialog>
  );
}
