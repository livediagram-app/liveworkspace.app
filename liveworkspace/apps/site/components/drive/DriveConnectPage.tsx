'use client';

// /drive/connect?return=<page> (liveworkspace/docs/specs/005-drive/drive.md "Connecting"): where every Connect and Reconnect, from any
// app or from liveworkspace.app, leaves for. Signed in, it asks the service for a signed consent state for the return
// page, keeps the page against it in this tab (a cancel at Google brings back the state alone), and goes to Google. Its
// wait screen (drive.md "The wait screens") shows the connect's first two steps: the secure link, then Google opening.
import { useEffect, useState } from 'react';
import { DRIVE_RETURN_PARAM, driveTeamConsentOf } from '@liveworkspace/drive/client';
import { driveClient } from '@/lib/drive/client';
import {
  isWelcomeReturn,
  MY_WORK_NEEDS_PRO_BODY,
  NEEDS_PRO_BODY,
  rememberConsent,
  safeReturn,
} from '@/lib/drive/pages';
import { CONNECT_AT, connectSteps, type WaitAt } from '@/lib/drive/progress';
import { appOfHost, workspaceOrigin } from '@/lib/explorer/page-app';
import { WELCOME_PATH } from '@/lib/onboarding';
import {
  DriveShell,
  PrimaryButton,
  PrimaryLink,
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
  // Why the state was refused: null for a plain failure (Try again), else a refusal that trying again won't
  // change.
  const [failed, setFailed] = useState(false);
  const [refusal, setRefusal] = useState<'team_taken' | 'not_admin' | 'needs_pro' | null>(null);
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
  // A team's Connect (drive.md "A team's mirror"): the team and its folder's name, from the team's card.
  const search = here?.search ?? '';
  const teamId = driveTeamConsentOf(search)?.teamId ?? null;
  const folderName = driveTeamConsentOf(search)?.folderName ?? null;

  useEffect(() => {
    if (signedIn !== 'in' || !returnTo) return;
    let live = true;
    const asked =
      teamId && folderName
        ? driveClient.state(returnTo, { teamId, folderName })
        : driveClient.state(returnTo);
    void asked.then((result) => {
      if (!live) return;
      if (!result.ok) {
        setFailed(true);
        setRefusal(
          result.error === 'team_already_connected'
            ? 'team_taken'
            : result.error === 'not_team_admin'
              ? 'not_admin'
              : result.error === 'team_needs_pro' || result.error === 'needs_pro'
                ? 'needs_pro'
                : null,
        );
        return;
      }
      rememberConsent(() => sessionStorage, result.data.state, returnTo);
      setToGoogle(true);
      window.location.assign(result.data.authUrl);
    });
    return () => {
      live = false;
    };
  }, [signedIn, returnTo, attempt, teamId, folderName]);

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
  const steps = connectSteps(
    returnTo !== null && isWelcomeReturn(returnTo, WELCOME_PATH),
    teamId !== null,
  );
  const where: WaitAt = { at, status: failed ? 'fail' : slow ? 'slow' : 'run' };
  const back = returnTo ? <SecondaryLink href={returnTo}>Back</SecondaryLink> : null;
  if (refusal && returnTo) {
    return (
      <DriveShell wait>
        <DriveWait
          scene={{ kind: 'connect' }}
          steps={steps}
          where={where}
          title={
            refusal === 'team_taken'
              ? 'Google Drive is already set up for this team'
              : refusal === 'needs_pro'
                ? 'Google Drive sync comes with Pro'
                : 'Only the team’s admins can do this'
          }
          body={
            refusal === 'team_taken'
              ? 'Another admin has connected the team’s Google Drive folder. A team has one connection: see it on the team’s page.'
              : refusal === 'needs_pro'
                ? teamId
                  ? NEEDS_PRO_BODY
                  : MY_WORK_NEEDS_PRO_BODY
                : 'Only the team’s admins can connect Google Drive for it.'
          }
          actions={
            teamId ? (
              <PrimaryLink href={returnTo}>Back to the team</PrimaryLink>
            ) : (
              <>
                <PrimaryLink href="/pricing">See Pro</PrimaryLink>
                {back}
              </>
            )
          }
        />
      </DriveShell>
    );
  }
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
