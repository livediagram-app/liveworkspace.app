'use client';

// A space's Google Drive card, on its page's People tab, My Work's included (liveworkspace/docs/specs/005-drive/drive.md
// "The space's card"): one connection for the whole space. Not connected, it offers its admins the folder's name and
// Connect (saying so when the last sync stopped because whoever connected it left); set up, every admin sees who
// connected it, the folder, and its sync, with Pause, Rename Folder and Disconnect; paused, why, with Resume for an
// admin's pause and Reconnect for the admin whose grant Google refused. A member sees whose Drive the files are copied
// to, and nothing to press. It is part of Pro ("Pro"): a space on Free sees the card with the outline Pro badge and
// Upgrade to Pro in place of Connect, and a sync whose space went back to Free is paused, with Upgrade to Pro and
// Disconnect. Its own chunk: only a People tab draws it.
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
import { lucideTriangleAlert } from '@liveworkspace/icons/lucide';
import {
  Button,
  ConfirmDialog,
  isComposingKey,
  lucideGlyph,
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
import { useDriveReread } from '../../drive/drive-context';
import { DriveCloud } from '../../drive/DriveMarkView';
import type { ExplorerDriveHost, TeamDriveClient } from '../../drive/useDriveMarks';
import {
  canReconnect,
  connectedByText,
  memberDriveText,
  teamDriveBusy,
  teamDriveCopy,
  teamDriveError,
  teamDriveNeedsPro,
  teamDriveRowOf,
  teamDriveSeen,
  teamDriveStatusOptions,
  TEAM_DRIVE_INTRO,
  TEAM_DRIVE_PRO_INTRO,
  TEAM_DRIVE_SINCE_STEPS_MS,
  TEAM_DRIVE_STOPPED,
  TEAM_DRIVE_UNREAD,
  type MemberDriveConnection,
  type TeamDriveRow,
  type TeamDriveStatus,
} from '../../drive/team-drive-copy';

// How often the card reads again while a pass or a first copy runs, and how many reads it waits for a connection just
// made to show.
const REFRESH_MS = 5_000;
const ARRIVAL_READS = 6;
const SINCE_TICK_MS = 30_000;

const WarningGlyph = lucideGlyph(lucideTriangleAlert, 12);

const SIDE_CARD =
  'flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-700 dark:bg-slate-800';
const CARD_TITLE = 'm-0 text-[15px] font-semibold text-slate-900 dark:text-slate-100';
const CARD_TEXT = 'm-0 text-[13px] leading-normal text-slate-600 dark:text-slate-300';
const LABEL = 'text-[13px] font-medium text-slate-700 dark:text-slate-200';

// The status at the top right, as wide as the widest of its phase (nothing moves within a phase).
function Status({ options, current }: { options: TeamDriveStatus[]; current: TeamDriveStatus }) {
  // The one shown is drawn as it is now: "Paused" warns, but not when an admin chose it.
  const others = options.filter((o) => o.text !== current.text);
  const all = [...others, current];
  return (
    <span
      data-team-drive-status
      aria-live="polite"
      className="ml-auto grid shrink-0 text-xs tabular-nums"
    >
      {all.map((option) => {
        const shown = option.text === current.text;
        return (
          <span
            key={option.text}
            aria-hidden={shown ? undefined : true}
            className={`inline-flex items-center gap-1 justify-self-end whitespace-nowrap [grid-area:1/1] ${
              option.warn
                ? 'text-amber-700 dark:text-amber-300'
                : 'text-slate-500 dark:text-slate-400'
            } ${shown ? '' : 'invisible'}`}
          >
            {option.warn ? <WarningGlyph /> : null}
            {option.text}
          </span>
        );
      })}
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
  roster = '',
  host,
}: {
  teamId: string;
  teamName: string;
  /** Whether the viewer runs the space: a member is only told whose Drive its files are copied to. */
  admin: boolean;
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
  if (row.kind === 'off') return null;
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
    <Button variant="primary" size="sm" onClick={upgradeTeam}>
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
    if (result.ok || result.error === 'not_connected')
      setRow({
        kind: 'not_connected',
        included: !needsPro && (row.kind !== 'connected' || row.connection.included),
      });
    else setError(teamDriveError(result.error));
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
      setRenaming(false);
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
  return (
    <section
      aria-labelledby="team-drive"
      className={SIDE_CARD}
      data-team-drive={phase}
      // The ⋯ menu's Google Drive Sync rings the card (ring-arrived.ts): it may scroll to it.
      tabIndex={-1}
    >
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
        <CardTitle
          badge={needsPro ? <ProBadge form="outline" size="sm" className="ml-0.5" /> : null}
        />
        <Status options={teamDriveStatusOptions(phase)} current={status} />
      </div>

      {phase === 'pro' ? (
        <>
          <p className={CARD_TEXT}>{TEAM_DRIVE_PRO_INTRO}</p>
          <div className="flex max-sm:flex-col [&>*]:max-sm:w-full">{upgradeButton}</div>
        </>
      ) : row.kind === 'unreachable' ? (
        // What it is isn't known, so Connect, which could start a second sync, is never offered.
        <>
          <p className={CARD_TEXT} role="status">
            {TEAM_DRIVE_UNREAD}
          </p>
          <Button
            variant="secondary"
            size="sm"
            busy={retrying}
            onClick={() => void retry()}
            className="self-start max-sm:w-full max-sm:self-stretch"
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
              hintId={hintId}
              disabled={connecting || row.kind === 'checking'}
              onChange={(e) => setFolder(e.target.value)}
            />
            <p id={hintId} className="m-0 text-xs text-slate-500 dark:text-slate-400">
              {folderName === null
                ? 'Give the folder a name.'
                : 'Made in your Google Drive. You can move it anywhere there afterwards.'}
            </p>
            <Button
              type="submit"
              variant="primary"
              size="sm"
              busy={connecting || connect.returned}
              disabled={folderName === null || row.kind === 'checking'}
              className="self-start max-sm:w-full max-sm:self-stretch"
            >
              Connect Google Drive
            </Button>
          </form>
        </>
      ) : connection ? (
        <>
          <dl className="m-0 flex flex-col gap-1.5">
            <div>
              <dt className="sr-only">Connected by</dt>
              <dd className={`${CARD_TEXT} font-medium text-slate-800 dark:text-slate-100`}>
                {connectedByText(connection)}
              </dd>
            </div>
            <div className="min-w-0">
              <dt className="sr-only">Folder</dt>
              <dd className={`${CARD_TEXT} min-w-0`}>
                {connection.rootFolderUrl && connection.rootFolderName ? (
                  <a
                    href={connection.rootFolderUrl}
                    target="_blank"
                    rel="noreferrer noopener"
                    className="relative touch-target-y break-words font-medium text-slate-800 underline underline-offset-2 dark:text-slate-100"
                  >
                    “{connection.rootFolderName}”
                    <span className="sr-only"> in Google Drive (opens in a new tab)</span>
                  </a>
                ) : (
                  <span>“{connection.rootFolderName ?? folder}”</span>
                )}{' '}
                in Google Drive
              </dd>
            </div>
          </dl>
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
                invalid={readTeamFolderName(newName) === null}
                onChange={(e) => setNewName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Escape' && !isComposingKey(e)) setRenaming(false);
                }}
              />
              <div className="flex gap-2 max-sm:flex-col">
                <Button
                  type="submit"
                  variant="primary"
                  size="sm"
                  busy={doing === 'rename'}
                  disabled={readTeamFolderName(newName) === null}
                >
                  Save
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  disabled={busy}
                  onClick={() => setRenaming(false)}
                >
                  Cancel
                </Button>
              </div>
            </form>
          ) : (
            <div className="flex flex-wrap gap-2 max-sm:flex-col">
              {phase === 'paused' && needsPro ? upgradeButton : null}
              {phase === 'paused' && canReconnect(connection) ? (
                <Button
                  variant="primary"
                  size="sm"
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
                  size="sm"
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
                  size="sm"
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
                size="sm"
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

      {problem ? (
        <p
          data-team-drive-problem
          role={problem.failed ? 'alert' : 'status'}
          className={`m-0 border-t border-slate-100 pt-2 text-xs leading-normal dark:border-slate-700 ${
            problem.failed
              ? 'text-rose-700 dark:text-rose-300'
              : problem.calm
                ? 'text-slate-600 dark:text-slate-300'
                : 'text-amber-800 dark:text-amber-200'
          }`}
        >
          {problem.text}
        </p>
      ) : null}

      <ConfirmDialog
        open={confirming}
        title={`Disconnect Google Drive for ${teamName}?`}
        message="Its work stops syncing. The folder and files already in Google Drive stay where they are, and any admin can connect again."
        confirmLabel="Disconnect"
        onConfirm={() => void disconnect()}
        onCancel={() => setConfirming(false)}
      />
    </section>
  );
}

/** A member's card: that the space's files are copied to someone's Google Drive, and whose. */
function MemberCard({ connection }: { connection: MemberDriveConnection }) {
  return (
    <section
      aria-labelledby="team-drive"
      className={SIDE_CARD}
      data-team-drive="member"
      tabIndex={-1}
    >
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
        <CardTitle />
        <span data-team-drive-status className="ml-auto text-xs text-slate-500 dark:text-slate-400">
          {connection.paused ? 'Paused' : 'On'}
        </span>
      </div>
      <p className={CARD_TEXT}>{memberDriveText(connection)}</p>
    </section>
  );
}

function CardTitle({ badge }: { badge?: ReactNode }) {
  return (
    <h2
      id="team-drive"
      className={`${CARD_TITLE} inline-flex shrink-0 items-center gap-2 whitespace-nowrap`}
    >
      <span aria-hidden className="text-slate-500 dark:text-slate-400">
        <DriveCloud state="synced" size={16} />
      </span>
      Google Drive
      {badge}
    </h2>
  );
}
