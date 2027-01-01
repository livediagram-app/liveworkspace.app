'use client';

// Whatever is open over a person's page, one at a time.
import { SyncFirst } from '../person/SyncFirst';
import { useAutomationsDoor } from '@liveworkspace/automations-ui';
import { downloadBlob } from '@liveworkspace/ui/download-blob';
import { Dialog } from '@liveworkspace/workbench/components/dialogs/Dialog';
import dynamic from 'next/dynamic';
import { useEffect, useId, useRef, type ReactNode } from 'react';
import { useOfflineMoves } from '@/hooks/persistence/useOfflineMoves';
import { PERSON_FILE, personFile, timelineText } from '@livepeople/person-file';
import { track } from '@/lib/telemetry';
import { Press, Quiet } from '../person/bits';
import { CatchupDrawer } from '../person/CatchupDrawer';
import { usePersonPage } from '../person/context';
import { usePersonSnapshots } from '../person/usePersonSnapshots';
import { DetailsDialog } from '../person/DetailsDialog';
import { ConnectDialog, CreateFileDialog } from '../person/FileDialogs';
import { FormHead } from '../person/Form';
import { exportHeroArt } from '@liveworkspace/ui/dialog-hero-art/export';
import { ActionDialog } from '@/components/person/ActionDialog';
import { EditJourney, StepAction } from '../person/JourneyDialog';
import { StartJourney } from '../person/StartJourney';
import { RecordDialog } from '../person/RecordDialog';
import {
  AddReminder,
  DeleteRecord,
  DeleteReview,
  MoveToTrash,
  StartReview,
  SummaryDialog,
} from '../person/SmallDialogs';
import { StylePanel } from '../person/StylePanel';

const ShareHost = dynamic(() => import('../person/ShareHost').then((m) => m.ShareHost), {
  ssr: false,
});
const SnapshotsDialog = dynamic(
  () => import('@liveworkspace/snapshots/ui').then((m) => m.SnapshotsDialog),
  { ssr: false },
);

export function Overlays() {
  const { over, open, as, offline } = usePersonPage();
  const close = () => open(null);
  switch (over?.kind) {
    case undefined:
      return null;
    case 'catchup':
      return <CatchupDrawer key={over.id} recordId={over.id} onClose={close} />;
    case 'record':
      return <RecordDialog key={over.id} kind={over.record} recordId={over.id} onClose={close} />;
    case 'details':
      return (
        <DetailsDialog
          {...(over.plan ? { plan: true } : {})}
          {...(over.tab ? { first: over.tab } : {})}
          onClose={close}
        />
      );
    case 'action':
      return <ActionDialog id={over.id} onClose={close} />;
    case 'delete-record':
      return <DeleteRecord id={over.id} onClose={close} />;
    case 'delete-review':
      return <DeleteReview id={over.id} onClose={close} />;
    case 'summary':
      return <SummaryDialog recordId={over.id} onClose={close} />;
    case 'journey':
      // The page turned to it instead.
      return null;
    case 'start-journey':
      return (
        <StartJourney {...(over.template ? { template: over.template } : {})} onClose={close} />
      );
    case 'edit-journey':
      return <EditJourney id={over.id} onClose={close} />;
    case 'step-action':
      return <StepAction id={over.id} step={over.step} onClose={close} />;
    case 'review':
      return <StartReview onClose={close} />;
    case 'style':
      return <StylePanel onClose={close} />;
    case 'share':
      return <Share onClose={close} />;
    case 'connect':
      // The files are an account's, so someone signed out has none to pick from.
      return as.who.id ? (
        <ConnectDialog onClose={close} />
      ) : (
        <SyncFirst tool="Connect File" onClose={close} />
      );
    case 'create-file':
      return offline ? (
        <SyncFirst tool="Create New File" onClose={close} />
      ) : (
        <CreateFileDialog onClose={close} />
      );
    case 'reminder':
      return <AddReminder onClose={close} />;
    case 'history':
      return <History onClose={close} />;
    case 'automations':
      return <OpenAutomations onOpened={close} />;
    case 'export':
      return <Export onClose={close} />;
    case 'take-offline':
      return <TakeOffline onAsked={close} />;
    case 'trash':
      return <MoveToTrash onClose={close} />;
  }
}

/** Someone kept only here has to be in the account before anyone else can open them. */
function Share({ onClose }: { onClose: () => void }) {
  const { offline } = usePersonPage();
  return offline ? <SyncFirst tool="Share" onClose={onClose} /> : <ShareHost onClose={onClose} />;
}

function History({ onClose }: { onClose: () => void }) {
  const door = usePersonSnapshots();
  return door ? <SnapshotsDialog door={door} onClose={onClose} /> : null;
}

/** Its question is a dialog of its own, which outlasts this one. */
function TakeOffline({ onAsked }: { onAsked: () => void }) {
  const { person } = usePersonPage();
  const { takeOffline } = useOfflineMoves();
  const asked = useRef(false);
  useEffect(() => {
    if (asked.current) return;
    asked.current = true;
    void takeOffline(person);
    onAsked();
  });
  return null;
}

function OpenAutomations({ onOpened }: { onOpened: () => void }) {
  const door = useAutomationsDoor();
  useEffect(() => {
    door?.open();
    onOpened();
  });
  return null;
}

function Export({ onClose }: { onClose: () => void }) {
  const { person } = usePersonPage();
  const titleId = useId();
  const save = (text: string, type: string, ending: string) => {
    track('Document', 'Exported', ending === '.md' ? 'Markdown' : 'File');
    downloadBlob(new Blob([text], { type }), `${person.name}${ending}`);
    onClose();
  };
  const choice = (title: string, line: ReactNode, press: () => void) => (
    <button
      type="button"
      onClick={press}
      className="flex w-full cursor-pointer flex-col gap-1 rounded-xl border border-edge px-4 py-3.5 text-left hover:bg-inner focus-visible:outline-2 focus-visible:outline-own-ink"
    >
      <span className="text-[15px] font-semibold text-ink">{title}</span>
      <span className="text-sm text-muted">{line}</span>
    </button>
  );
  return (
    <Dialog open onClose={onClose} titleId={titleId} size="md">
      <FormHead
        titleId={titleId}
        title={`Export ${person.name}`}
        art={exportHeroArt}
        help="exportPerson"
        subtitle="Both hold everything, private notes included. Keep them somewhere safe."
        onClose={onClose}
      />
      <div className="flex flex-col gap-3 p-6 max-sm:p-4">
        {choice('livepeople File', 'Everything in one file, to keep as a copy.', () =>
          save(personFile(person), PERSON_FILE.type, PERSON_FILE.ending),
        )}
        {choice('Timeline as Markdown', 'Every record in words, to read or print.', () =>
          save(timelineText(person), 'text/markdown', '.md'),
        )}
        <Quiet>A review has its own Export, on the Performance tab.</Quiet>
      </div>
      <footer className="flex justify-end border-t border-edge px-6 py-3.5 max-sm:px-4">
        <Press look="plain" onClick={onClose}>
          Cancel
        </Press>
      </footer>
    </Dialog>
  );
}
