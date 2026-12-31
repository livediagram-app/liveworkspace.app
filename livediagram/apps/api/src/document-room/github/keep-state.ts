// Where a diagram kept in GitHub stands, and every move it can make (docs/specs/027-repositories/github-diagrams.md
// "States"). Pure: each move takes the Keep and answers the next one, or null for a move the table does not hold. The
// rows of that table are the functions below, and nothing else changes a Keep.
import type {
  GithubFileProblemKind,
  GithubKeepNotice,
  GithubKeepState,
} from '@livediagram/api-schema';
import { LOCKING_MAX_MS, UNLOCK_IDLE_MS } from '../../github/github-config';

/** A version of the mirror file on a branch: the commit it was read at and the file's blob. Compared, never dated. */
export type FileVersion = { commit: string; blob: string };

/** Who last changed main's file, for the panel's words. */
export type FileChange = { commit: string; by: string | null; at: number | null };

export type KeepHolder = {
  id: string;
  name: string;
  login: string;
  // The room's stand-in for them (person-tag.ts), so their socket is known without an owner id in it.
  tag: string;
  since: number;
  activeAt: number;
  // The version the edit started from: main's, or the waiting pull request's.
  base: FileVersion;
};

export type KeepPull = {
  number: number;
  title: string;
  branch: string;
  // The branch's commit and the file on it, as last read or written.
  head: string;
  blob: string;
  by: { id: string; name: string; login: string };
  openedAt: number;
  clash: boolean;
};

export type KeepProblem = {
  kind: GithubFileProblemKind;
  line: number | null;
  // The blob it was found in, so the same one is not read again; null for a file that is not there.
  blob: string | null;
  change: FileChange | null;
};

/** One person's unsaved edits in History: the snapshot, whose they are, and when they came. */
export type LateVersion = { id: string; by: string; at: number };

export type Keep = {
  installationId: number;
  repositoryId: number;
  repository: string;
  private: boolean;
  branch: string;
  // The mirror file's path in the repository.
  path: string;
  // The mirror's directory, where INDEX.md is.
  dir: string;
  // The person whose connection keeps it, who may manage it.
  connector: { id: string; name: string };
  // Main's version as this diagram last took it (its text is `github_text` kind `main`).
  main: FileVersion;
  mainChange: FileChange | null;
  // Main's file has moved on since `main`, seen while someone edits or a pull request waits.
  ahead: FileChange | null;
  problem: KeepProblem | null;
  holder: KeepHolder | null;
  // The pull request is being made until then.
  lockingUntil: number | null;
  pull: KeepPull | null;
  notice: GithubKeepNotice | null;
  // The version in History taken before main's last change was put in, replaced by the next such one so a busy
  // repository never pushes a person's own snapshots out.
  mirrorSnapshot: string | null;
  // The versions in History holding edits that were not merged, oldest first; EDIT_SNAPSHOTS_MAX are kept.
  editSnapshots: string[];
  // When the last person who could edit no longer could, stamped by the store at every such move, and the versions in
  // History holding what somebody had not saved by then (keep-late.ts).
  shutAt?: number;
  late?: LateVersion[];
  // What the diagram holds may not be the version this row names: it was open to edits while the App's settings were
  // missing, or stopped halfway through its first lock. The next sync compares the two.
  unsure?: true;
};

export function stateOf(keep: Keep): GithubKeepState {
  if (keep.holder) return 'editing';
  if (keep.pull) return keep.pull.clash ? 'clash' : 'review';
  return keep.problem ? 'file_problem' : 'locked';
}

/** Whether the pull request is being made now: nobody edits. */
export const isLocking = (keep: Keep, now: number): boolean =>
  keep.holder !== null && keep.lockingUntil !== null && keep.lockingUntil > now;

/** Whether this person may change the diagram's content at this moment. The one rule every write path asks. */
export const mayEdit = (keep: Keep, personId: string | null, now: number): boolean =>
  personId !== null && keep.holder?.id === personId && !isLocking(keep, now) && !isIdle(keep, now);

/** Whether `after` shuts out somebody `before` let edit: any lock, however it came about. */
export const shutsOut = (before: Keep | null, after: Keep): boolean => {
  const open = (keep: Keep) => keep.holder !== null && keep.lockingUntil === null;
  return (before === null || open(before)) && !open(after);
};

/** An hour with nothing from the holder. */
export const isIdle = (keep: Keep, now: number): boolean =>
  keep.holder !== null && !isLocking(keep, now) && keep.holder.activeAt + UNLOCK_IDLE_MS <= now;

/** When the room should look again by itself, or null. */
export function nextDue(keep: Keep): number | null {
  if (!keep.holder) return null;
  return keep.lockingUntil ?? keep.holder.activeAt + UNLOCK_IDLE_MS;
}

/** The version a diagram nobody holds shows, and what an edit starts from: the pull request's, else main's. */
export const shownVersion = (keep: Keep): FileVersion =>
  keep.pull ? { commit: keep.pull.head, blob: keep.pull.blob } : keep.main;

// ---------- Moves -------------------------------------------------------------------------------------------------

/** Locked, In review or Clash to Editing. */
export function unlock(
  keep: Keep,
  person: Pick<KeepHolder, 'id' | 'name' | 'login' | 'tag'>,
  now: number,
): Keep | null {
  if (keep.holder || stateOf(keep) === 'file_problem') return null;
  return {
    ...keep,
    holder: { ...person, since: now, activeAt: now, base: shownVersion(keep) },
    lockingUntil: null,
    notice: null,
  };
}

/** The holder did something. */
export const touch = (keep: Keep, now: number): Keep | null =>
  keep.holder ? { ...keep, holder: { ...keep.holder, activeAt: now } } : null;

/** The pull request starts being made: edits stop, and only the same holder may finish it. */
export function startLocking(keep: Keep, personId: string, now: number): Keep | null {
  if (keep.holder?.id !== personId || isLocking(keep, now)) return null;
  return { ...keep, lockingUntil: now + LOCKING_MAX_MS };
}

/** It could not be made: the holder edits on. */
export const stopLocking = (keep: Keep, now: number): Keep | null =>
  keep.holder ? { ...keep, lockingUntil: null, holder: { ...keep.holder, activeAt: now } } : null;

/** Editing to In review. */
export function sendForReview(keep: Keep, pull: KeepPull): Keep | null {
  if (!keep.holder || keep.lockingUntil === null) return null;
  return { ...keep, holder: null, lockingUntil: null, pull, notice: null };
}

/** Editing to Locked, or to In review when a pull request waits: nothing changed, given up, or idle. */
export function letGo(keep: Keep, notice: GithubKeepNotice | null = null): Keep | null {
  if (!keep.holder) return null;
  return { ...keep, holder: null, lockingUntil: null, notice };
}

/** In review or Clash to Locked, merged or closed; while someone edits, only the pull request goes. */
export function endReview(keep: Keep, notice: GithubKeepNotice): Keep | null {
  return keep.pull ? { ...keep, pull: null, notice: keep.holder ? keep.notice : notice } : null;
}

/** In review to Clash and back. */
export function setClash(keep: Keep, clash: boolean): Keep | null {
  return keep.pull && keep.pull.clash !== clash ? { ...keep, pull: { ...keep.pull, clash } } : null;
}

/** The pull request's branch moved on GitHub: its version is what the diagram shows, unless someone is editing. */
export function moveReview(keep: Keep, head: string, blob: string): Keep | null {
  return keep.pull && !keep.holder ? { ...keep, pull: { ...keep.pull, head, blob } } : null;
}

/** Main's version taken, when nobody holds the diagram and no pull request waits. */
export function takeMain(keep: Keep, main: FileVersion, change: FileChange | null): Keep | null {
  if (keep.holder || keep.pull) return null;
  return { ...keep, main, mainChange: change, ahead: null, problem: null };
}

/** Main's file changed while someone edits or a pull request waits: noted, nothing replaced. */
export function noteAhead(keep: Keep, change: FileChange): Keep | null {
  if (!keep.holder && !keep.pull) return null;
  return { ...keep, ahead: change };
}

/** Main's file is the very one the edit started from, or the one this diagram already took, at a later commit: the
 *  edit then starts from there, so what else changed on main is no part of its pull request. */
export function rebase(keep: Keep, main: FileVersion): Keep | null {
  const own = keep.holder !== null && !keep.pull && keep.holder.base.blob === main.blob;
  if (!own && main.blob !== keep.main.blob) return null;
  return {
    ...keep,
    main,
    holder: own ? { ...keep.holder!, base: main } : keep.holder,
    ahead: null,
  };
}

/** A pull request made after the time to make it ran out: it is recorded, and the holder edits on from it. */
export const lateReview = (keep: Keep, pull: KeepPull): Keep =>
  keep.holder
    ? {
        ...keep,
        pull,
        lockingUntil: null,
        holder: { ...keep.holder, base: { commit: pull.head, blob: pull.blob } },
      }
    : { ...keep, pull };

/** The file on main can't be read, or can again. Only a diagram that is Locked shows it; the rest keep the note. */
export const setProblem = (keep: Keep, problem: KeepProblem | null): Keep => ({ ...keep, problem });
