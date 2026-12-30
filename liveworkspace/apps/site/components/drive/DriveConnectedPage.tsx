'use client';

// /drive/connected: Google's redirect URI (liveworkspace/docs/specs/005-drive/drive.md "Connecting"). The code and the state go to the
// service, which checks the state, redeems the code and keeps the sealed refresh token; then the browser goes back to
// the page the connect started from, with Settings open on Cloud Sync. A cancel at Google comes back the same way,
// calmly. A consent from another Google account than the one Cloud Sync uses asks first (Switch Google Account?). A
// connect started on the welcome goes back to its Connect step when it fails, which says so there. Its wait screen
// (drive.md "The wait screens") carries on the connect's steps from /drive/connect: saving, then back.
import { useEffect, useState } from 'react';
import { isTeamDriveReturn, withDriveOutcome } from '@liveworkspace/drive/client';
import { driveClient } from '@/lib/drive/client';
import {
  connectedQuery,
  connectedView,
  defaultReturn,
  isWelcomeReturn,
  MY_WORK_NEEDS_PRO_BODY,
  NEEDS_PRO_BODY,
  planConnected,
  takeConsent,
  type ConnectedView,
} from '@/lib/drive/pages';
import { CONNECT_AT, connectSteps, type WaitAt } from '@/lib/drive/progress';
import { workspaceOrigin } from '@/lib/explorer/page-app';
import { WELCOME_PATH } from '@/lib/onboarding';
import {
  DriveMessage,
  DriveShell,
  PrimaryLink,
  SecondaryLink,
  SignInFirst,
  useHere,
  useSignedIn,
} from './DrivePage';
import { DriveWait, useSlow } from './DriveProgress';
import { DriveSwitchDialog } from './DriveSwitchDialog';

// Google's way back is read once per address: React may run an effect twice in development, and the session settling
// (checking, then in) runs it again. A second read would find the remembered return page already taken and send a
// cancel to the Explorer over the first's way back (Work Tracker 1776); a code redeems once.
const handled = new Set<string>();

// The remembered return page, taken once per address (taking it empties the tab's store) and kept for every render
// after: the wait screen names it from the first paint, and the redeem's effect reads the same.
const taken = new Map<string, string | null>();
function rememberedFor(search: string): string | null {
  if (!taken.has(search)) {
    taken.set(
      search,
      takeConsent(() => sessionStorage, connectedQuery(search).state),
    );
  }
  return taken.get(search) ?? null;
}

// `done`: connected, the browser on its way back.
type Step = { kind: 'working' } | { kind: 'done' } | ConnectedView;

type FailedReason = Extract<ConnectedView, { kind: 'failed' }>['reason'];

/** What a failed connect says, naming where to connect again from: Cloud Sync, or the team's page. */
function failedBody(reason: FailedReason, where: string, team: boolean): string {
  switch (reason) {
    case 'invalid_state':
      return `This connection wasn’t started here, or it took too long. Connect again from ${where}.`;
    case 'no_refresh_token':
      return `Google didn’t give lasting access. Connect again from ${where}.`;
    case 'refused':
      return `Google didn’t accept the connection. Try again from ${where}.`;
    case 'offline':
      return `Couldn’t reach liveworkspace. Check your connection, then connect again from ${where}.`;
    case 'team_taken':
      return 'Another admin connected Google Drive for this team first. Their connection is the team’s one connection.';
    case 'not_admin':
      return 'Only the team’s admins can connect Google Drive for it.';
    case 'needs_pro':
      return team ? NEEDS_PRO_BODY : MY_WORK_NEEDS_PRO_BODY;
  }
}

export function DriveConnectedPage() {
  const here = useHere();
  const signedIn = useSignedIn();
  const [step, setStep] = useState<Step>({ kind: 'working' });
  const remembered = here ? rememberedFor(here.search) : null;

  useEffect(() => {
    if (!here) return;
    const query = connectedQuery(here.search);
    // A cancel needs no one signed in: nothing is redeemed.
    if (!query.error && signedIn !== 'in') return;
    if (handled.has(here.search)) return;
    handled.add(here.search);
    const origin = workspaceOrigin();
    const plan = planConnected(query, remembered, origin);
    if (plan.kind === 'leave') {
      // Replaces this page, so Back never lands on a spent code.
      window.location.replace(plan.to);
      return;
    }
    // Nothing to redeem: drawn from the address below.
    if (plan.kind === 'invalid') return;
    void driveClient.connect(plan.code, plan.state).then((result) => {
      // The welcome says a failure on its Connect step: back there, never stopping here.
      const view = connectedView(result, remembered ?? defaultReturn(origin), (to) =>
        isWelcomeReturn(to, WELCOME_PATH),
      );
      if (view.kind !== 'leave') {
        setStep(view);
        return;
      }
      // Connected: the last step is the page leaving. A failure the welcome says leaves the same way.
      if (result.ok && result.data.outcome === 'connected') setStep({ kind: 'done' });
      window.location.replace(view.to);
    });
    // Read once: the address and who is here, as the page opens.
  }, [here, signedIn, remembered]);

  const explorer = defaultReturn(workspaceOrigin());
  const query = here ? connectedQuery(here.search) : null;
  // An address with neither a cancel nor a code and its state.
  const invalid = query !== null && !query.error && (!query.code || !query.state);
  const cancelled = query?.error != null;
  const signInFirst = signedIn === 'out' && here !== null && !cancelled;
  // Only the save is waited on here; the dialog waits on the person, not a call.
  const slow = useSlow(
    step.kind === 'working' && !invalid && !signInFirst && !cancelled ? 'save' : null,
  );
  if (invalid) {
    return (
      <DriveShell>
        <DriveMessage
          state="invalid"
          title="Nothing to connect here"
          body="This address doesn’t carry a Google Drive connection. Connect from Settings, Account, Cloud Sync."
        >
          <PrimaryLink href={explorer}>Go to Cloud Sync</PrimaryLink>
        </DriveMessage>
      </DriveShell>
    );
  }
  if (signInFirst) {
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
  const back =
    (step.kind === 'failed' || step.kind === 'switch' ? step.returnTo : remembered) ?? explorer;
  const toWelcome = isWelcomeReturn(back, WELCOME_PATH);
  const toTeam = !toWelcome && isTeamDriveReturn(back);
  const steps = connectSteps(toWelcome, toTeam);
  const backLabel = toWelcome
    ? 'Back to the welcome'
    : toTeam
      ? 'Back to the team'
      : 'Back to Cloud Sync';
  // A cancel at Google is already on its way back, from the Google step.
  const where: WaitAt = cancelled
    ? { at: CONNECT_AT.google, status: 'run' }
    : step.kind === 'done'
      ? { at: CONNECT_AT.back, status: 'done' }
      : step.kind === 'failed'
        ? { at: CONNECT_AT.save, status: 'fail' }
        : { at: CONNECT_AT.save, status: slow ? 'slow' : 'run' };
  return (
    <DriveShell wait>
      {step.kind === 'failed' ? (
        <DriveWait
          scene={{ kind: 'connect' }}
          steps={steps}
          where={where}
          title="Google Drive couldn’t be connected"
          body={failedBody(step.reason, toTeam ? 'the team’s page' : 'Cloud Sync', toTeam)}
          actions={<PrimaryLink href={step.returnTo}>{backLabel}</PrimaryLink>}
        />
      ) : step.kind === 'done' ? (
        <DriveWait
          scene={{ kind: 'connect' }}
          steps={steps}
          where={where}
          title="Google Drive is connected"
          body={
            toWelcome
              ? 'Taking you back to the welcome.'
              : toTeam
                ? 'Taking you back to the team, where its first copy to Drive begins.'
                : 'Taking you back to Cloud Sync, where your first copy to Drive begins.'
          }
        />
      ) : (
        <DriveWait
          scene={{ kind: 'connect' }}
          steps={steps}
          where={where}
          title="Connecting Google Drive"
          body={
            cancelled
              ? 'Going back to where you started.'
              : slow
                ? 'This is taking longer than usual. Google can be slow to answer, and it’s still going.'
                : 'Saving the connection and checking which Google account it is.'
          }
          // Never Try again here: a code redeems once.
          actions={slow ? <SecondaryLink href={back}>{backLabel}</SecondaryLink> : undefined}
        />
      )}
      {step.kind === 'switch' ? (
        <DriveSwitchDialog
          client={driveClient}
          onSwitched={() => {
            setStep({ kind: 'done' });
            window.location.replace(withDriveOutcome(step.returnTo, 'connected'));
          }}
          // The connection is as it was: neither connected nor cancelled.
          onKept={() => window.location.replace(step.returnTo)}
          cloudSyncHref={step.returnTo}
        />
      ) : null}
    </DriveShell>
  );
}
