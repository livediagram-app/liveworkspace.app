'use client';

// /drive/connect?return=<page> (liveworkspace/docs/specs/005-drive/drive.md "Connecting"): where every Connect and Reconnect, from any
// app or from liveworkspace.app, leaves for. Signed in, it asks the service for a signed consent state for the return
// page, keeps the page against it in this tab (a cancel at Google brings back the state alone), and goes to Google. Its
// wait screen (drive.md "The wait screens") shows the connect's first two steps: the secure link, then Google opening.
import { useEffect, useState } from 'react';
import { DRIVE_RETURN_PARAM } from '@liveworkspace/drive/client';
import { driveClient } from '@/lib/drive/client';
import { isWelcomeReturn, rememberConsent, safeReturn } from '@/lib/drive/pages';
import { CONNECT_AT, connectSteps, type WaitAt } from '@/lib/drive/progress';
import { appOfHost, workspaceOrigin } from '@/lib/explorer/page-app';
import { WELCOME_PATH } from '@/lib/onboarding';
import {
  DriveShell,
  PrimaryButton,
  SecondaryLink,
  SignInFirst,
  useHere,
  useSignedIn,
} from './DrivePage';
import { DriveWait, useSlow } from './DriveProgress';

/** liveworkspace's own pages and every app's, in this environment. */
function isOurOrigin(url: URL): boolean {
  return (
    url.origin === workspaceOrigin() ||
    url.origin === window.location.origin ||
    appOfHost(url.host) !== null
  );
}

export function DriveConnectPage() {
  const here = useHere();
  const signedIn = useSignedIn();
  const [failed, setFailed] = useState(false);
  // The secure link came: the browser is leaving for Google.
  const [toGoogle, setToGoogle] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const returnTo = here
    ? safeReturn(
        new URLSearchParams(here.search).get(DRIVE_RETURN_PARAM),
        workspaceOrigin(),
        isOurOrigin,
      )
    : null;

  useEffect(() => {
    if (signedIn !== 'in' || !returnTo) return;
    let live = true;
    void driveClient.state(returnTo).then((result) => {
      if (!live) return;
      if (!result.ok) {
        setFailed(true);
        return;
      }
      rememberConsent(() => sessionStorage, result.data.state, returnTo);
      setToGoogle(true);
      window.location.assign(result.data.authUrl);
    });
    return () => {
      live = false;
    };
  }, [signedIn, returnTo, attempt]);

  const at = toGoogle ? CONNECT_AT.google : CONNECT_AT.link;
  const slow = useSlow(signedIn === 'out' || failed ? null : `${attempt}:${at}`);
  if (signedIn === 'out' && here) {
    return (
      <DriveShell>
        <SignInFirst
          here={here.path}
          title="Sign in to connect Google Drive"
          body="Google Drive connects to your liveworkspace account. We’ll bring you right back."
        />
      </DriveShell>
    );
  }
  const steps = connectSteps(returnTo !== null && isWelcomeReturn(returnTo, WELCOME_PATH));
  const where: WaitAt = { at, status: failed ? 'fail' : slow ? 'slow' : 'run' };
  const back = returnTo ? <SecondaryLink href={returnTo}>Back</SecondaryLink> : null;
  return (
    <DriveShell wait>
      {failed ? (
        <DriveWait
          scene={{ kind: 'connect' }}
          steps={steps}
          where={where}
          title="Google Drive couldn’t be connected"
          body="Couldn’t reach Google. Check your connection and try again."
          actions={
            <>
              <PrimaryButton
                onClick={() => {
                  setFailed(false);
                  setAttempt((n) => n + 1);
                }}
              >
                Try again
              </PrimaryButton>
              {back}
            </>
          }
        />
      ) : (
        <DriveWait
          scene={{ kind: 'connect' }}
          steps={steps}
          where={where}
          title="Connecting Google Drive"
          body={
            slow
              ? toGoogle
                ? 'Google is taking longer than usual to open. It’s still loading.'
                : 'This is taking longer than usual. It’s still trying.'
              : toGoogle
                ? 'Opening Google. Choose your account there and allow access.'
                : 'Getting a secure link to Google.'
          }
          actions={slow ? back : undefined}
        />
      )}
    </DriveShell>
  );
}
