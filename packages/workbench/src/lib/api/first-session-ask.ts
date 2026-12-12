// The page's first session ask, every editor's accounts bridge's one copy (liveworkspace/docs/specs/003-accounts/
// accounts.md "An answer that never came"): asked until the api says signed in or signed out (askTokenUntilKnown, with
// its timeout, its jittered waits capped at 15 s and its asks again the moment the page comes back), each unknown
// answer warned and handed to the bridge (which shows "Can't reach your account" meanwhile), and the wait counted once
// per page when it was not a plain, prompt one: `Error·Warning·AccountWait.<Reason>.<Asks>` (Work Tracker 1750). The
// counts say how often a page waits on its account, why, and for how many asks.

import {
  askTokenUntilKnown,
  unknownReasonOf,
  type TokenAnswer,
  type UnknownReason,
  type Wake,
} from '@liveworkspace/auth-client/token-answer';
import { workbench } from '../../bindings';
import { ACCOUNT_STALL_MS } from '../account-stall';

type Known<Session> = Exclude<TokenAnswer<Session>, { kind: 'unknown' }>;

/** Why the wait was counted: the last failed ask's reason, a session that had ended, or a first answer that came but
 *  slowly. */
export type AccountWaitReason = 'Timeout' | 'Network' | 'Server' | 'SignedOut' | 'Slow';
/** How many asks it took: one, two to four, five or more. */
export type AccountWaitAsks = 'One' | 'Few' | 'Many';

const REASON: Record<UnknownReason, AccountWaitReason> = {
  timeout: 'Timeout',
  network: 'Network',
  server: 'Server',
};

// Every type the event can carry, written out so the telemetry dashboard's scan reads each one.
export const ACCOUNT_WAIT_TYPES = {
  'Timeout.One': 'AccountWait.Timeout.One',
  'Timeout.Few': 'AccountWait.Timeout.Few',
  'Timeout.Many': 'AccountWait.Timeout.Many',
  'Network.One': 'AccountWait.Network.One',
  'Network.Few': 'AccountWait.Network.Few',
  'Network.Many': 'AccountWait.Network.Many',
  'Server.One': 'AccountWait.Server.One',
  'Server.Few': 'AccountWait.Server.Few',
  'Server.Many': 'AccountWait.Server.Many',
  'SignedOut.One': 'AccountWait.SignedOut.One',
  'SignedOut.Few': 'AccountWait.SignedOut.Few',
  'SignedOut.Many': 'AccountWait.SignedOut.Many',
  'Slow.One': 'AccountWait.Slow.One',
  'Slow.Few': 'AccountWait.Slow.Few',
  'Slow.Many': 'AccountWait.Slow.Many',
} as const satisfies Record<`${AccountWaitReason}.${AccountWaitAsks}`, string>;

export function asksBucket(asks: number): AccountWaitAsks {
  if (asks <= 1) return 'One';
  return asks <= 4 ? 'Few' : 'Many';
}

type VisibilityDoc = Pick<Document, 'addEventListener' | 'removeEventListener' | 'visibilityState'>;

const pageDocument = (): VisibilityDoc | null =>
  typeof document === 'undefined' ? null : document;

// Where there is no document (a test, a worker), one that never hides.
const NO_DOCUMENT: VisibilityDoc = {
  visibilityState: 'visible',
  addEventListener: () => {},
  removeEventListener: () => {},
};

export type FirstSessionDeps = {
  /** Each unknown answer, as it comes: the bridge shows the account as unreachable. */
  onUnreachable: () => void;
  now?: () => number;
  doc?: VisibilityDoc | null;
  /** Test seams, passed to askTokenUntilKnown. */
  wait?: (ms: number) => Promise<void>;
  wake?: Wake;
  random?: () => number;
};

/** Ask for the page's first session answer until it is known, counting the wait once when it was not plain. */
export async function askFirstSession<Session>(
  ask: () => Promise<TokenAnswer<Session>>,
  deps: FirstSessionDeps,
): Promise<Known<Session>> {
  const now = deps.now ?? Date.now;
  const doc = (deps.doc === undefined ? pageDocument() : deps.doc) ?? NO_DOCUMENT;
  const started = now();
  let unknown = 0;
  let last: UnknownReason | null = null;
  let sent = false;

  const send = (reason: AccountWaitReason, asks: number) => {
    if (sent) return;
    sent = true;
    workbench.track('Error', 'Warning', ACCOUNT_WAIT_TYPES[`${reason}.${asksBucket(asks)}`]);
  };
  const slow = () => now() - started > ACCOUNT_STALL_MS;
  // Left or hidden before the answer came (a Refresh, a closed tab, the app put away): counted with what it knew,
  // when the person saw the wait (an unknown answer, or the notice's 5 s). The telemetry client sends what is queued
  // as the page is hidden or left.
  const hidden = () => {
    if (doc.visibilityState !== 'hidden') return;
    if (last) send(REASON[last], unknown);
    else if (slow()) send('Slow', 1);
  };
  doc.addEventListener('visibilitychange', hidden);
  try {
    const answer = await askTokenUntilKnown(ask, {
      onUnknown: (reason) => {
        console.warn(`[auth] token answer unknown (${reason}), asking again`);
        unknown += 1;
        last = unknownReasonOf(reason);
        deps.onUnreachable();
      },
      wait: deps.wait,
      wake: deps.wake,
      random: deps.random,
    });
    const asks = unknown + 1;
    if (answer.kind === 'signed-out') send('SignedOut', asks);
    else if (last) send(REASON[last], asks);
    else if (slow()) send('Slow', asks);
    return answer;
  } finally {
    doc.removeEventListener('visibilitychange', hidden);
  }
}
