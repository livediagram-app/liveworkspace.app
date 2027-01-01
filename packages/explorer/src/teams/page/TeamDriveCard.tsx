'use client';

// A space's Google Drive card, on its page's People tab, My Work's included (liveworkspace/docs/specs/005-drive/drive.md
// "The space's card"): one connection for the whole space, under a picture of files on their way into a Drive folder
// whose ground says how the sync stands. Not connected, it offers its admins the folder's name and
// Connect (saying so when the last sync stopped because whoever connected it left); set up, every admin sees who
// connected it, the folder, and its sync, with Pause, Rename Folder and Disconnect; paused, why, with Resume for an
// admin's pause and Reconnect for the admin whose grant Google refused. A member sees whose Drive the files are copied
// to, and nothing to press. It is part of Pro ("Pro"): a space on Free sees the card on Upgrade to Pro's own
// ground, with the outline Pro badge and Upgrade to Pro in place of Connect, and a sync whose space went back to Free is
// paused, with Upgrade to Pro and Disconnect. In the People tab's chunk: nothing else draws it.
import { isOwnSpace, spacesHere } from '@liveworkspace/ui/own-space';
import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from 'react';
import {
  Button,
  ConfirmDialog,
  isComposingKey,
  Spinner,
  TextInput,
  usePageRestore,
} from '@liveworkspace/ui';
import { myWorkOwner } from '@liveworkspace/api-schema/my-work';
import { personScope, teamScope } from '@liveworkspace/subscription';
import {
  ProBadge,
  spacesOf,
  UPGRADE_LABEL,
  useSubscription,
  useUpgrade,
} from '@liveworkspace/subscription-ui';
import {
  driveTeamFolderName,
  DRIVE_TEAM_FOLDER_NAME_MAX,
  readTeamFolderName,
} from '@liveworkspace/drive';
import {
  driveConnectUrl,
  driveOutcomeOf,
  DRIVE_OUTCOME_PARAM,
  teamDriveReturn,
} from '@liveworkspace/drive/client';
import { useDriveReread, useDriveSync } from '../../drive/drive-context';
import { SKELETON } from '../../ui/classes';
import { focusLost } from '../../ui/useFocusAfterRemoval';
import { CircleCheckIcon, TriangleAlertIcon } from '../../ui/icons';
import { CARD_BUTTON, CARD_EDGE, CARD_TEXT, PictureCard } from '../../ui/picture-ground';
import { useSpaceFree } from '../plan-badge';
import { DriveFlowArt } from './people-art';
import type { ExplorerDriveHost, TeamDriveClient } from '../../drive/useDriveMarks';
import {
  canReconnect,
  connectedByText,
  memberDriveText,
  teamDriveBusy,
  teamDriveCopy,
  teamDriveError,
  teamDriveExpected,
  teamDriveMood,
  teamDriveNeedsPro,
  teamDrivePicture,
  teamDriveRowOf,
  teamDriveSeen,
  teamDriveStatusOptions,
  TEAM_DRIVE_INTRO,
  TEAM_DRIVE_PRO_INTRO,
  TEAM_DRIVE_SINCE_STEPS_MS,
  TEAM_DRIVE_STOPPED,
  TEAM_DRIVE_UNREAD,
  type MemberDriveConnection,
  type TeamDriveMood,
  type TeamDrivePicture,
  type TeamDriveRow,
  type TeamDriveStatus,
} from '../../drive/team-drive-copy';

// How often the card reads again while a pass or a first copy runs, and how many reads it waits for a connection just
// made to show.
const REFRESH_MS = 5_000;
const ARRIVAL_READS = 6;
const SINCE_TICK_MS = 30_000;

const LABEL = 'text-[13px] font-medium text-slate-700 dark:text-slate-200';
// A button among others: its own width, so three stand in a row.
const ROW_BUTTON = 'h-9 whitespace-nowrap px-2.5! text-[13px]! max-sm:h-11';

const MOODS: Record<TeamDriveMood, string> = {
  warn: 'text-amber-800 dark:text-amber-200',
  live: 'text-indigo-700 dark:text-indigo-300',
  good: 'text-emerald-700 dark:text-emerald-300',
  plain: 'text-slate-600 dark:text-slate-300',
};
const MOOD_GLYPHS: Record<TeamDriveMood, ReactNode> = {
  warn: <TriangleAlertIcon size={13} />,
  live: <Spinner size={12} />,
  good: <CircleCheckIcon size={13} />,
  plain: null,
};

function StatusWords({
  status,
  shown = true,
  className = '',
}: {
  status: TeamDriveStatus;
  /** False for one that only holds its width: its glyph is a gap, so no spinner turns unseen. */
  shown?: boolean;
  className?: string;
}) {
  const mood = teamDriveMood(status);
  const glyph = MOOD_GLYPHS[mood];
  return (
    <span
      aria-hidden={shown ? undefined : true}
      className={`inline-flex items-center gap-1.5 ${MOODS[mood]} ${
        shown ? '' : glyph ? 'invisible pl-[19px]' : 'invisible'
      } ${className}`}
    >
      {shown ? glyph : null}
      {status.text}
    </span>
  );
}

function DriveBox({
  picture,
  status,
  phase,
  children,
}: {
  picture: TeamDrivePicture;
  status: ReactNode;
  phase: string;
  children: ReactNode;
}) {
  const { tone, stopped } = picture;
  const offer = tone === 'offer';
  return (
    <PictureCard
      id="team-drive"
      title="Google Drive"
      tone={tone}
      artClass={offer ? 'h-[138px]' : 'h-28'}
      art={
        <DriveFlowArt
          stopped={stopped}
          large={offer}
          ink={
            offer
              ? 'text-white/70'
              : stopped
                ? 'text-amber-500'
                : 'text-indigo-400 dark:text-indigo-300'
          }
        />
      }
      data-team-drive={phase}
      status={status}
      // The ⋯ menu's Google Drive Sync rings the card (ring-arrived.ts): it may scroll to it.
      tabIndex={-1}
    >
      {children}
    </PictureCard>
  );
}

// The status at the top right, as wide as the widest of its phase (nothing moves within a phase).
function Status({ options, current }: { options: TeamDriveStatus[]; current: TeamDriveStatus }) {
  // The one shown is drawn as it is now: "Paused" warns, but not when an admin chose it.
  const others = options.filter((o) => o.text !== current.text);
  const all = [...others, current];
  return (
    <span
      data-team-drive-status
      aria-live="polite"
      className="ml-auto grid text-xs font-medium tabular-nums"
    >
      {all.map((option) => (
        <StatusWords
          key={option.text}
          status={option}
          shown={option.text === current.text}
          className="justify-self-end [grid-area:1/1]"
        />
      ))}
    </span>
  );
}

function useSinceNow(lastSyncedAt: number | null): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (lastSyncedAt === null) return;
    const tick = window.setInterval(() => setNow(Date.now()), SINCE_TICK_MS);
    const steps = TEAM_DRIVE_SINCE_STEPS_MS.map((step) => {
      const wait = lastSyncedAt + step - Date.now();
      return wait > 0 ? window.setTimeout(() => setNow(Date.now()), wait) : null;
    });
    return () => {
      window.clearInterval(tick);
      steps.forEach((t) => (t === null ? undefined : window.clearTimeout(t)));
    };
  }, [lastSyncedAt]);
  return now;
}

// Back from /drive/connected: what it said, read once after the first paint (the server's render never knows the
// address, so the first paint must match it) and taken out of the address so a reload doesn't say it again.
function useReturnOutcome() {
  const [read] = useState(() =>
    typeof window === 'undefined' ? null : driveOutcomeOf(window.location.search),
  );
  // Null while hydrating (the server's answer), the address's once the client renders on its own.
  const outcome = useSyncExternalStore(
    noSubscription,
    () => read,
    () => null,
  );
  useEffect(() => {
    if (!outcome) return;
    const url = new URL(window.location.href);
    url.searchParams.delete(DRIVE_OUTCOME_PARAM);
    window.history.replaceState(
      window.history.state,
      '',
      `${url.pathname}${url.search}${url.hash}`,
    );
  }, [outcome]);
  return outcome;
}

const noSubscription = () => () => {};

export function TeamDriveCard({
  teamId,
  teamName,
  admin,
  planOf = teamId,
  roster = '',
  host,
}: {
  teamId: string;
  teamName: string;
  /** Whether the viewer runs the space: a member is only told whose Drive its files are copied to. */
  admin: boolean;
  /** Whose plan the space is on: itself, or null for the person's own. */
  planOf?: string | null;
  /** Who is in the space, and as what: a change there may have stopped or paused the sync. */
  roster?: string;
  host: ExplorerDriveHost & { team: TeamDriveClient };
}) {
  const client = host.team;
  const upgrade = useUpgrade();
  const load = useSubscription();
  const outcome = useReturnOutcome();
  const [row, setRow] = useState<TeamDriveRow>({ kind: 'checking' });
  const [reads, setReads] = useState(0);
  const [connecting, setConnecting] = useState(false);
  // Connect leaves for Google busy; Back brings the page out of the browser's cache as it was left, so the button is
  // let go there, or it stayed busy and took no second press (busy-buttons.md).
  usePageRestore(() => setConnecting(false));
  const [error, setError] = useState<string | null>(null);
  // The change under way: its button is busy, the others wait.
  const [doing, setDoing] = useState<'pause' | 'rename' | 'disconnect' | null>(null);
  const busy = doing !== null;
  const [confirming, setConfirming] = useState(false);
  const [retrying, setRetrying] = useState(false);
  const [renaming, setRenaming] = useState(false);
  const [folder, setFolder] = useState(() => driveTeamFolderName(teamName));
  const [newName, setNewName] = useState('');
  const folderId = useId();
  const renameId = useId();
  const hintId = useId();
  const renameField = useRef<HTMLInputElement>(null);
  // A press that takes its own buttons away (Disconnect, Save, Cancel) hands the keyboard to what took their place.
  const handOver = useRef<'connect' | 'rename' | null>(null);
  useEffect(() => {
    const to = handOver.current;
    if (to === null) return;
    handOver.current = null;
    if (!focusLost()) return;
    const next = document.querySelector<HTMLElement>(
      to === 'connect'
        ? '[data-team-drive="not-connected"] button[type="submit"]'
        : '[data-team-drive-rename]',
    );
    next?.focus();
  });
  const endRename = () => {
    handOver.current = 'rename';
    setRenaming(false);
  };

  // Only the newest read lands: an older one answering late would undo a newer answer (a Disconnect's, say).
  const turn = useRef(0);
  useEffect(
    () => () => {
      turn.current += 1;
    },
    [],
  );
  const read = useCallback(
    async (check = false) => {
      const mine = ++turn.current;
      let result = check ? await client.checkTeam(teamId) : await client.teamConnection(teamId);
      // A check on a team with no connection is refused without saying its plan: the plain read does.
      if (!result.ok && result.error === 'not_connected')
        result = await client.teamConnection(teamId);
      if (mine !== turn.current) return;
      setReads((n) => n + 1);
      setRow((previous) => {
        if (result.ok) return teamDriveRowOf(result.data);
        if (result.error === 'drive_not_configured') return { kind: 'off' };
        // Check now refused (not connected, or another admin disconnected it meanwhile): the plain read says.
        if (result.error === 'not_connected') return { kind: 'not_connected' };
        if (previous.kind === 'connected') return { ...previous, unreachable: true };
        return { kind: 'unreachable' };
      });
    },
    [client, teamId],
  );

  // Opening the card: for an admin a pass now when connected (the service skips it within 30 s of the last), else the
  // plain read. The same when the people beside it change, and then once more: the check only queues the pass that
  // finds whoever connected it is no longer an admin.
  const rosterRead = useRef(roster);
  useEffect(() => {
    const changed = rosterRead.current !== roster;
    rosterRead.current = roster;
    void read(admin);
    if (!changed) return;
    const timer = window.setTimeout(() => void read(), REFRESH_MS);
    return () => window.clearTimeout(timer);
  }, [read, admin, roster]);

  // The page's pill, marks and sync icon follow what the card shows, the moment it changes.
  const reread = useDriveReread();
  const seen = teamDriveSeen(row);
  const lastSeen = useRef<string | null>(null);
  useEffect(() => {
    if (seen === null) return;
    if (lastSeen.current !== null && lastSeen.current !== seen) void reread();
    lastSeen.current = seen;
  }, [seen, reread]);

  // Back from Google says Connecting… until that connection shows; after that, disconnected is just not connected.
  const [landed, setLanded] = useState(false);
  if (row.kind === 'connected' && !landed) setLanded(true);
  const connect = {
    connecting,
    returned: outcome === 'connected' && !landed,
    cancelled: outcome === 'cancelled',
    error,
  };
  const keepReading =
    teamDriveBusy(row, connect) && (row.kind === 'connected' || reads < ARRIVAL_READS);
  useEffect(() => {
    if (!keepReading) return;
    const timer = window.setTimeout(() => void read(), REFRESH_MS);
    return () => window.clearTimeout(timer);
  }, [keepReading, read, reads]);

  const connection = row.kind === 'connected' ? row.connection : null;
  const now = useSinceNow(connection?.lastSyncedAt ?? null);
  // What the page's own marks say of the space's sync, and its plan, while the card's first read is out.
  const marked = useDriveSync()?.spaces.get(teamId) ?? null;
  const free = useSpaceFree(planOf);
  if (row.kind === 'off') return null;
  if (row.kind === 'checking' && !admin)
    return marked ? (
      <MemberCard
        connection={{
          view: 'member',
          connected: true,
          paused: marked.paused,
          connectedBy: marked.connectedBy,
        }}
      />
    ) : null;
  // A member's card waits for the answer: with no sync there is nothing to tell them.
  if (row.kind === 'member')
    return row.connection ? <MemberCard connection={row.connection} /> : null;
  if (!admin) return null;
  const copy = teamDriveCopy(row, connect, now);
  const { phase, status, problem } = copy;
  const folderName = readTeamFolderName(folder);
  const needsPro = teamDriveNeedsPro(row);
  // The upgrade dialog, this space chosen, pointed at this row (the pricing page where none is mounted).
  const upgradeTeam = () => {
    // As the subscription names the space; a My Work that isn't an ordinary space is still its owner's.
    const named = isOwnSpace(spacesHere(), teamId) ? null : teamId;
    const space =
      load.status === 'ready' ? spacesOf(load.me).find((s) => s.teamId === named) : undefined;
    const owner = myWorkOwner(teamId);
    upgrade.openUpgrade({
      owner: space?.owner ?? (owner ? personScope(owner) : teamScope(teamId)),
      limit: 'driveSync',
    });
  };
  const upgradeButton = (
    <Button
      variant="primary"
      onClick={upgradeTeam}
      className={phase === 'pro' ? CARD_BUTTON : ROW_BUTTON}
    >
      {UPGRADE_LABEL}
    </Button>
  );

  // Leaving for Google, from this page's People tab with the card named, so every way back lands on it.
  const startConnect = (name: string) => {
    if (connecting) return;
    setConnecting(true);
    setError(null);
    const back = teamDriveReturn(window.location.href);
    window.location.assign(
      driveConnectUrl(host.workspaceOrigin, back, { teamId, folderName: name }),
    );
  };

  // A change answered: a read asked before it is passed over, and the reads while a pass runs go on from here (the one
  // passed over would have asked for the next).
  const settled = () => {
    turn.current += 1;
    setReads((n) => n + 1);
  };

  const disconnect = async () => {
    setConfirming(false);
    setDoing('disconnect');
    setError(null);
    turn.current += 1;
    const result = await client.disconnectTeam(teamId);
    settled();
    setDoing(null);
    // Disconnected: a space on Free is offered the upgrade, never Connect. The connection's own `included`
    // says so even when another pause won over the plan's (drive.md "Two reasons at once").
    if (result.ok || result.error === 'not_connected') {
      handOver.current = 'connect';
      setRow({
        kind: 'not_connected',
        included: !needsPro && (row.kind !== 'connected' || row.connection.included),
      });
    } else setError(teamDriveError(result.error));
  };

  const rename = async () => {
    const name = readTeamFolderName(newName);
    if (!name) return;
    setDoing('rename');
    setError(null);
    turn.current += 1;
    const result = await client.renameTeamFolder(teamId, name);
    settled();
    setDoing(null);
    if (result.ok) {
      endRename();
      setRow(teamDriveRowOf(result.data));
    } else setError(teamDriveError(result.error));
  };

  // Pause and Resume: the same button in the same place, so the focus stays on it.
  const pause = async (paused: boolean) => {
    setDoing('pause');
    setError(null);
    turn.current += 1;
    const result = await client.pauseTeam(teamId, paused);
    settled();
    setDoing(null);
    if (result.ok) setRow(teamDriveRowOf(result.data));
    else setError(teamDriveError(result.error));
  };

  const stopped = row.kind === 'not_connected' ? row.stopped : undefined;
  const retry = async () => {
    setRetrying(true);
    await read(true);
    setRetrying(false);
  };
  const expected = teamDriveExpected(marked !== null, free);
  if (row.kind === 'checking' && !connect.returned && !connecting && expected !== 'setup')
    return checkingBox(expected, status);
  const offline = row.kind === 'connected' && problem !== null && status.warn && phase !== 'paused';
  const problemLine = problem ? (
    <p
      data-team-drive-problem
      role={problem.failed ? 'alert' : 'status'}
      className={`m-0 text-pretty text-[13px] leading-normal ${
        problem.failed
          ? 'text-rose-700 dark:text-rose-300'
          : problem.calm || phase === 'not-connected'
            ? 'text-slate-600 dark:text-slate-300'
            : 'text-amber-900 dark:text-amber-200'
      }`}
    >
      {problem.text}
    </p>
  ) : null;
  return (
    <DriveBox
      phase={phase}
      picture={teamDrivePicture(row, offline)}
      status={
        phase === 'pro' ? (
          <ProBadge form="outline" size="sm" />
        ) : (
          <Status options={teamDriveStatusOptions(phase)} current={status} />
        )
      }
    >
      {phase === 'pro' ? (
        <>
          <p className={CARD_TEXT}>{TEAM_DRIVE_PRO_INTRO}</p>
          {problemLine}
          {upgradeButton}
        </>
      ) : row.kind === 'unreachable' ? (
        // What it is isn't known, so Connect, which could start a second sync, is never offered.
        <>
          <p className={CARD_TEXT} role="status">
            {TEAM_DRIVE_UNREAD}
          </p>
          <Button
            variant="secondary"
            busy={retrying}
            onClick={() => void retry()}
            className={`self-start ${ROW_BUTTON} ${CARD_EDGE}`}
          >
            Try Again
          </Button>
        </>
      ) : phase === 'not-connected' ? (
        <>
          {stopped ? (
            <p className={CARD_TEXT} data-team-drive-stopped={stopped} role="status">
              {TEAM_DRIVE_STOPPED[stopped]}
            </p>
          ) : (
            <p className={CARD_TEXT}>{TEAM_DRIVE_INTRO}</p>
          )}
          <form
            className="flex flex-col gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              if (folderName) startConnect(folderName);
            }}
          >
            <label htmlFor={folderId} className={LABEL}>
              Folder name
            </label>
            <TextInput
              id={folderId}
              value={folder}
              maxLength={DRIVE_TEAM_FOLDER_NAME_MAX}
              autoComplete="off"
              invalid={folderName === null}
              className={CARD_EDGE}
              hintId={hintId}
              disabled={connecting || row.kind === 'checking'}
              onChange={(e) => setFolder(e.target.value)}
            />
            <p
              id={hintId}
              className="m-0 text-pretty text-xs leading-normal text-slate-500 dark:text-slate-400"
            >
              {folderName === null
                ? 'Give the folder a name.'
                : 'Made in your Google Drive. You can move it anywhere there afterwards.'}
            </p>
            {problemLine}
            <Button
              type="submit"
              variant="primary"
              busy={connecting || connect.returned}
              disabled={folderName === null || row.kind === 'checking'}
              className={`mt-1 ${CARD_BUTTON}`}
            >
              {connecting || connect.returned ? <Spinner /> : null}
              Connect Google Drive
            </Button>
          </form>
        </>
      ) : connection ? (
        <>
          {renaming ? null : (
            <p className={`${CARD_TEXT} break-words`}>
              <span>{connectedByText(connection)}</span>, in{' '}
              {connection.rootFolderUrl && connection.rootFolderName ? (
                <a
                  href={connection.rootFolderUrl}
                  target="_blank"
                  rel="noreferrer noopener"
                  className="relative touch-target-y font-semibold text-slate-900 underline underline-offset-2 dark:text-slate-50"
                >
                  <bdi>{connection.rootFolderName}</bdi>
                  <span className="sr-only"> in Google Drive (opens in a new tab)</span>
                </a>
              ) : (
                <bdi className="font-semibold text-slate-900 dark:text-slate-50">
                  {connection.rootFolderName ?? folder}
                </bdi>
              )}
            </p>
          )}
          {problemLine}
          {renaming ? (
            <form
              className="flex flex-col gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                void rename();
              }}
            >
              <label htmlFor={renameId} className={LABEL}>
                New folder name
              </label>
              <TextInput
                ref={renameField}
                id={renameId}
                value={newName}
                maxLength={DRIVE_TEAM_FOLDER_NAME_MAX}
                autoComplete="off"
                className={CARD_EDGE}
                invalid={readTeamFolderName(newName) === null}
                onChange={(e) => setNewName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Escape' && !isComposingKey(e)) endRename();
                }}
              />
              <div className="mt-1 flex flex-wrap gap-2">
                <Button
                  type="submit"
                  variant="primary"
                  className={ROW_BUTTON}
                  busy={doing === 'rename'}
                  disabled={readTeamFolderName(newName) === null}
                >
                  Save
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  className={`${ROW_BUTTON} ${CARD_EDGE}`}
                  disabled={busy}
                  onClick={endRename}
                >
                  Cancel
                </Button>
              </div>
            </form>
          ) : (
            <div className="flex flex-wrap gap-2">
              {phase === 'paused' && needsPro ? upgradeButton : null}
              {phase === 'paused' && canReconnect(connection) ? (
                <Button
                  variant="primary"
                  className={ROW_BUTTON}
                  busy={connecting}
                  onClick={() =>
                    startConnect(connection.rootFolderName ?? driveTeamFolderName(teamName))
                  }
                >
                  Reconnect
                </Button>
              ) : null}
              {phase === 'connected' || connection.reason === 'admin' ? (
                <Button
                  variant={phase === 'connected' ? 'secondary' : 'primary'}
                  className={`${ROW_BUTTON} ${phase === 'connected' ? CARD_EDGE : ''}`}
                  busy={doing === 'pause'}
                  disabled={busy && doing !== 'pause'}
                  onClick={() => void pause(phase === 'connected')}
                >
                  {phase === 'connected' ? 'Pause' : 'Resume'}
                </Button>
              ) : null}
              {phase === 'connected' ? (
                <Button
                  variant="secondary"
                  data-team-drive-rename=""
                  className={`${ROW_BUTTON} ${CARD_EDGE}`}
                  disabled={busy}
                  onClick={() => {
                    setNewName(connection.rootFolderName ?? '');
                    setError(null);
                    setRenaming(true);
                    requestAnimationFrame(() => renameField.current?.select());
                  }}
                >
                  Rename Folder
                </Button>
              ) : null}
              <Button
                // Reversible, and the Drive files stay: a neutral action, with a neutral confirmation.
                variant="secondary"
                className={`${ROW_BUTTON} ${CARD_EDGE}`}
                busy={doing === 'disconnect'}
                disabled={busy && doing !== 'disconnect'}
                onClick={() => setConfirming(true)}
              >
                Disconnect
              </Button>
            </div>
          )}
        </>
      ) : null}

      <ConfirmDialog
        open={confirming}
        title={`Disconnect Google Drive for ${teamName}?`}
        message="Its work stops syncing. The folder and files already in Google Drive stay where they are, and any admin can connect again."
        confirmLabel="Disconnect"
        onConfirm={() => void disconnect()}
        onCancel={() => setConfirming(false)}
      />
    </DriveBox>
  );
}

/** The card while its first read is out, at the height of what the page already knows it will most likely be. No component
 *  of its own: the box stays the same one when the answer lands, with the ring round it where People opened at it. */
function checkingBox(expected: 'synced' | 'pro', status: TeamDriveStatus) {
  const pro = expected === 'pro';
  return (
    <DriveBox
      phase="checking"
      picture={pro ? { tone: 'offer', stopped: false } : { tone: 'calm', stopped: false }}
      status={
        <span data-team-drive-status aria-live="polite" className="ml-auto text-xs font-medium">
          <StatusWords status={status} />
        </span>
      }
    >
      {pro ? (
        <p className={CARD_TEXT}>{TEAM_DRIVE_PRO_INTRO}</p>
      ) : (
        <span aria-hidden className={`h-[39px] w-full ${SKELETON}`} />
      )}
      <span aria-hidden className={`h-9 w-full max-sm:h-11 ${SKELETON}`} />
    </DriveBox>
  );
}

/** A member's card: that the space's files are copied to someone's Google Drive, and whose. */
function MemberCard({ connection }: { connection: MemberDriveConnection }) {
  return (
    <DriveBox
      phase="member"
      picture={teamDrivePicture({ kind: 'member', connection }, false)}
      status={
        <span data-team-drive-status className="ml-auto text-xs font-medium">
          {connection.paused ? (
            <StatusWords status={{ text: 'Paused', warn: false }} />
          ) : (
            <span className={`inline-flex items-center gap-1.5 ${MOODS.good}`}>
              {MOOD_GLYPHS.good}
              On
            </span>
          )}
        </span>
      }
    >
      <p className={CARD_TEXT}>{memberDriveText(connection)}</p>
    </DriveBox>
  );
}
