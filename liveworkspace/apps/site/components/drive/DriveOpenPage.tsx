'use client';

// /drive/open: the Drive UI integration's Open URL for every app's files (liveworkspace/docs/specs/005-drive/drive.md "Open with").
// Google passes `state={"ids":[…],"action":"open",…}`; the service reads the file and answers: open the item in its
// app, offer Import as a copy (a copy made in Drive, a file shared with them, one from another environment), say it
// isn't ours, or that no sync of theirs reaches it, with the way to My Work's Google Drive card. Signed out, they sign in first.
// Opening and Importing are wait screens (drive.md "The wait screens"): the read, then the open; or the copy, then
// the open of the copy.
import { useEffect, useState } from 'react';
import { parseDriveOpenState } from '@liveworkspace/drive/client';
import type { AppName } from '@liveworkspace/sites';
import { driveClient } from '@/lib/drive/client';
import { defaultReturn, importFailedBody, openView, type OpenView } from '@/lib/drive/pages';
import { IMPORT_AT, importSteps, itemNoun, OPEN_AT, openSteps } from '@/lib/drive/progress';
import { workspaceOrigin } from '@/lib/explorer/page-app';
import {
  DriveMessage,
  DriveShell,
  PrimaryButton,
  PrimaryLink,
  SecondaryLink,
  SignInFirst,
  useHere,
  useSignedIn,
} from './DrivePage';
import { DriveWait, useSlow } from './DriveProgress';
import { useOwnSpaceName } from '@liveworkspace/ui/own-space';

type Copy = { app: AppName; name: string };
type Step =
  | { kind: 'opening' }
  | ({ kind: 'importing' } & Copy)
  | ({ kind: 'imported' } & Copy)
  | ({ kind: 'import-failed'; body: string } & Copy)
  | OpenView;

export function DriveOpenPage() {
  const ownName = useOwnSpaceName();
  const here = useHere();
  const signedIn = useSignedIn();
  const [step, setStep] = useState<Step>({ kind: 'opening' });
  const file = here ? parseDriveOpenState(here.search) : null;
  const fileId = file?.fileId ?? null;

  useEffect(() => {
    if (signedIn !== 'in' || !fileId) return;
    let live = true;
    void driveClient.open(fileId).then((result) => {
      if (!live) return;
      const view = openView(result);
      setStep(view);
      if (view.kind === 'go') window.location.replace(view.to);
    });
    return () => {
      live = false;
    };
  }, [signedIn, fileId]);

  const importCopy = async (copy: Copy) => {
    if (!fileId) return;
    setStep({ kind: 'importing', ...copy });
    const result = await driveClient.importFile(fileId);
    if (result.ok) {
      setStep({ kind: 'imported', ...copy });
      window.location.assign(result.data.url);
    } else {
      setStep({ kind: 'import-failed', body: importFailedBody(result.error), ...copy });
    }
  };

  const explorer = `${workspaceOrigin()}/explorer`;
  const waiting = signedIn !== 'out' && (step.kind === 'opening' || step.kind === 'importing');
  const slow = useSlow(waiting ? step.kind : null);
  const toExplorer = <SecondaryLink href={explorer}>Go to Explorer</SecondaryLink>;

  const opening = (
    <DriveWait
      scene={{ kind: 'file', app: null, copy: false }}
      steps={openSteps(null)}
      where={{ at: OPEN_AT.read, status: slow ? 'slow' : 'run' }}
      title="Opening from Google Drive"
      body={
        slow
          ? 'Google Drive is taking longer than usual to answer. It’s still trying.'
          : 'Reading the file from Google Drive.'
      }
      actions={slow ? toExplorer : undefined}
    />
  );

  const body = () => {
    if (!here) return opening;
    if (!file) return <CannotOpen explorer={explorer} />;
    if (signedIn === 'out') {
      return (
        <SignInFirst
          here={here.path}
          title="Sign in to open this file"
          body="Files from Google Drive open in your liveworkspace account. We’ll bring you right back."
        />
      );
    }
    switch (step.kind) {
      case 'go':
        return (
          <DriveWait
            scene={{ kind: 'file', app: step.app, copy: false }}
            steps={openSteps(step.app)}
            where={{ at: OPEN_AT.open, status: 'done' }}
            title={`Opening in ${step.app}`}
            body={`Taking you to the ${itemNoun(step.app)} in ${step.app}.`}
          />
        );
      case 'importing':
        return (
          <DriveWait
            scene={{ kind: 'file', app: step.app, copy: true }}
            steps={importSteps(step.app)}
            where={{ at: IMPORT_AT.copy, status: slow ? 'slow' : 'run' }}
            title={`Importing ${step.name}`}
            body={
              slow
                ? 'Bigger files take a little longer. It keeps copying if you leave, and the copy will be in Explorer.'
                : `Making a copy in ${step.app}. The original in Google Drive stays as it is.`
            }
            actions={slow ? toExplorer : undefined}
          />
        );
      case 'imported':
        return (
          <DriveWait
            scene={{ kind: 'file', app: step.app, copy: true }}
            steps={importSteps(step.app)}
            where={{ at: IMPORT_AT.open, status: 'done' }}
            title="Copy made"
            body={`Opening ${step.name} in ${step.app}.`}
          />
        );
      case 'import-failed':
        return (
          <DriveWait
            scene={{ kind: 'file', app: step.app, copy: true }}
            steps={importSteps(step.app)}
            where={{ at: IMPORT_AT.copy, status: 'fail' }}
            title="The copy couldn’t be made"
            body={step.body}
            actions={<PrimaryLink href={explorer}>Go to Explorer</PrimaryLink>}
          />
        );
      case 'failed':
        return (
          <DriveWait
            scene={{ kind: 'file', app: null, copy: false }}
            steps={openSteps(null)}
            where={{ at: OPEN_AT.read, status: 'fail' }}
            title="This file couldn’t be opened just now"
            body="Couldn’t reach Google Drive. Try again in a moment."
            actions={
              <>
                <PrimaryButton onClick={() => window.location.reload()}>Try again</PrimaryButton>
                {toExplorer}
              </>
            }
          />
        );
      case 'allow_access':
        return (
          <DriveMessage
            state="no-sync"
            title="No sync of yours reaches this file"
            body={`Files open from Drive when they’re in a space whose Google Drive sync you connected. Connect ${ownName}’s, or open the file from Explorer.`}
          >
            <PrimaryLink href={defaultReturn(workspaceOrigin())}>
              Open Google Drive Sync
            </PrimaryLink>
            {toExplorer}
          </DriveMessage>
        );
      case 'import': {
        const noun = itemNoun(step.app);
        const copy = { app: step.app, name: step.name };
        return (
          <DriveMessage
            state="import"
            title={step.name}
            body={
              step.copy
                ? `This is a copy made in Google Drive. Import it as a new ${noun} to open it here; the original stays as it is.`
                : `This ${noun} isn’t in your work. Import a copy to open it here.`
            }
          >
            <PrimaryButton onClick={() => void importCopy(copy)}>Import as a copy</PrimaryButton>
            <SecondaryLink href={explorer}>Not now</SecondaryLink>
          </DriveMessage>
        );
      }
      case 'not_ours':
        return <CannotOpen explorer={explorer} />;
      default:
        return opening;
    }
  };

  // The wait screens draw their own card; the messages keep the join pages' one.
  const waitScreen =
    !here ||
    (file !== null &&
      signedIn !== 'out' &&
      !['allow_access', 'import', 'not_ours'].includes(step.kind));
  return <DriveShell wait={waitScreen}>{body()}</DriveShell>;
}

function CannotOpen({ explorer }: { explorer: string }) {
  return (
    <DriveMessage
      state="not-ours"
      title="This file can’t be opened here"
      body="It isn’t a file from a liveworkspace app, or liveworkspace can’t read it."
    >
      <PrimaryLink href={explorer}>Go to Explorer</PrimaryLink>
    </DriveMessage>
  );
}
