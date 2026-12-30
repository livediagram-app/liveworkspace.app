// What a sync does to one diagram (docs/specs/027-repositories/github-diagrams.md "States", "No lost work"). The
// installation read GitHub; this compares what it read, by blob and commit and never by time, with what the diagram
// holds, and makes the moves the table allows. Running it again with the same facts changes nothing, so a delivery
// that comes twice, late or out of order is harmless.
import type { GithubFileProblemKind, GithubKeepState } from '@livediagram/api-schema';
import { EDIT_SNAPSHOTS_MAX } from '../../github/github-config';
import { readDocumentMeta } from '../document-content';
import type { DocumentRoom } from '../document-room';
import { documentShares } from '../tab-shares';
import { BY_GITHUB, dropSnapshot, historyAuthor, putContent } from './keep-apply';
import { readKeptFile, type KeptFile } from './keep-content';
import { keepEnvOf } from './keep-env';
import { KEPT_NAMES } from './keep-names';
import {
  endReview,
  isLocking,
  moveReview,
  noteAhead,
  rebase,
  setClash,
  setProblem,
  stateOf,
  stopLocking,
  takeMain,
  type FileChange,
  type Keep,
  type KeepProblem,
} from './keep-state';

export type SyncMain = {
  commit: string;
  // The file's blob, or null when there is none to read (`problem` says why).
  blob: string | null;
  problem: Extract<GithubFileProblemKind, 'deleted' | 'duplicate' | 'file_too_large'> | null;
  change: FileChange | null;
};

export type SyncPull = {
  number: number;
  title: string;
  state: 'open' | 'closed' | 'merged';
  head: string;
  blob: string | null;
  // Null while GitHub works it out.
  clash: boolean | null;
};

/** What a sync read, all of it from GitHub and the index in this pass. */
export type SyncFacts = {
  installationId: number;
  repository: { id: number; fullName: string; private: boolean; branch: string };
  path: string;
  dir: string;
  connector: { id: string; name: string };
  main: SyncMain;
  pull: SyncPull | null;
};

/** The blobs a diagram asked to be read, by id: null for one too large or not text. */
export type SyncTexts = Record<string, string | null>;

export type SyncAnswer =
  | {
      status: 'ok';
      state: GithubKeepState;
      name: string;
      pull: number | null;
      pullHead: string | null;
    }
  // Read these blobs and ask again.
  | { status: 'need'; blobs: string[] }
  // Its pull request is being made: ask again soon.
  | { status: 'busy' }
  | { status: 'refused'; reason: 'other_repository' | 'shared_tab' | 'file_problem' | 'no_access' };

type Read = { ok: true; value: KeptFile } | { ok: false; problem: KeepProblem };

function readBlobText(
  documentId: string,
  blob: string,
  text: string | null,
  change: FileChange | null,
): Read {
  if (text === null)
    return { ok: false, problem: { kind: 'file_too_large', line: null, blob, change } };
  const read = readKeptFile(text, documentId);
  return read.ok
    ? read
    : { ok: false, problem: { kind: read.kind, line: read.line, blob, change } };
}

export async function syncKeep(
  room: DocumentRoom,
  documentId: string,
  facts: SyncFacts,
  texts: SyncTexts,
): Promise<SyncAnswer> {
  const held = room.keep.get();
  if (!held) return startKeep(room, documentId, facts, texts);
  if (held.repositoryId !== facts.repository.id)
    return { status: 'refused', reason: 'other_repository' };
  const now = Date.now();
  if (isLocking(held, now)) return { status: 'busy' };
  let keep: Keep = {
    ...held,
    installationId: facts.installationId,
    repository: facts.repository.fullName,
    private: facts.repository.private,
    branch: facts.repository.branch,
    path: facts.path,
    dir: facts.dir,
    connector: facts.connector,
  };
  // The time to make a pull request ran out: the diagram is its holder's again.
  if (keep.lockingUntil !== null) keep = stopLocking(keep, now) ?? { ...keep, lockingUntil: null };

  const pull = facts.pull?.number === keep.pull?.number ? facts.pull : null;
  const ended = pull !== null && pull.state !== 'open' ? pull : null;
  const { main } = facts;
  const settles = keep.holder === null && (keep.pull === null || ended !== null);
  const fresh =
    main.blob !== null &&
    main.blob !== keep.main.blob &&
    // A file already found wrong is not read again.
    keep.problem?.blob !== main.blob;
  const moved =
    pull?.state === 'open' &&
    pull.blob !== null &&
    pull.blob !== keep.pull!.blob &&
    keep.holder === null
      ? pull.blob
      : null;

  const need = [...(settles && fresh ? [main.blob!] : []), ...(moved ? [moved] : [])].filter(
    (blob) => texts[blob] === undefined,
  );
  if (need.length > 0) return { status: 'need', blobs: need };

  // Compared once, never assumed: anything written meanwhile goes to History.
  if (keep.unsure) {
    const text = keep.holder ? null : room.keep.text(keep.pull ? 'review' : 'main');
    const file = text === null ? null : fileOf(text, documentId);
    const put = file
      ? await putContent(room, documentId, file.content, KEPT_NAMES.githubOff)
      : null;
    if (put?.ok && put.changed) keep = await keepEdit(room, documentId, keep, put.snapshot);
    const { unsure, ...sure } = keep;
    if (put === null || put.ok) keep = sure;
    else keep = tooLarge({ ...sure, unsure }, main);
  }

  // The pull request's own moves.
  if (pull?.state === 'open') {
    if (moved) {
      const read = readBlobText(documentId, moved, texts[moved]!, null);
      // Someone else's push that livediagram can't read stays on GitHub; the version here stays.
      if (read.ok) {
        const put = await putContent(
          room,
          documentId,
          read.value.content,
          KEPT_NAMES.reviewMoved,
          historyAuthor(keep.pull!.by),
        );
        if (put.ok) {
          keep = moveReview(keep, pull.head, moved) ?? keep;
          room.keep.setText('review', texts[moved]!);
          if (put.changed) keep = await keepEdit(room, documentId, keep, put.snapshot);
        }
      }
    } else if (pull.blob === keep.pull!.blob && !keep.holder) {
      keep = moveReview(keep, pull.head, pull.blob) ?? keep;
    }
    if (pull.clash !== null) keep = setClash(keep, pull.clash) ?? keep;
    if (keep.pull) keep = { ...keep, pull: { ...keep.pull, title: pull.title } };
  }

  // Main's file.
  let want: { file: KeptFile; text: string } | null = null;
  if (main.blob === null) {
    keep = setProblem(keep, {
      kind: main.problem ?? 'deleted',
      line: null,
      blob: null,
      change: main.change,
    });
  } else if (settles && fresh) {
    const read = readBlobText(documentId, main.blob, texts[main.blob]!, main.change);
    if (read.ok) want = { file: read.value, text: texts[main.blob]! };
    else keep = setProblem(keep, read.problem);
  } else if (main.blob === keep.main.blob || main.blob === keep.holder?.base.blob) {
    const same = main.blob === keep.main.blob;
    const next = rebase(keep, { commit: main.commit, blob: main.blob });
    // The edit started from a version main has since taken: that text is main's now.
    if (next && !same) room.keep.setText('main', room.keep.text('base'));
    keep = setProblem(next ?? keep, null);
  } else if (!settles) {
    if (fresh && main.change) keep = noteAhead(keep, main.change) ?? keep;
    keep = setProblem(keep, null);
  }

  // A review that ended, and main's version taken, by a diagram nobody holds.
  if (ended && keep.pull) {
    const notice = {
      id: `${ended.state}:${ended.number}`,
      kind: ended.state === 'merged' ? ('merged' as const) : ('closed' as const),
      at: now,
      pull: ended.number,
    };
    if (keep.holder) {
      keep = endReview(keep, notice) ?? keep;
    } else {
      const text = want?.text ?? room.keep.text('main');
      const file = want?.file ?? (text === null ? null : fileOf(text, documentId));
      // A merge whose file can't be read leaves what is on screen, which is what was merged.
      const stays = ended.state === 'merged' && !want && keep.problem !== null;
      if (file && !stays) {
        const put = await putContent(
          room,
          documentId,
          file.content,
          ended.state === 'merged' ? KEPT_NAMES.merged : KEPT_NAMES.closed,
          historyAuthor(keep.pull.by),
        );
        if (put.ok && put.changed) keep = await keepEdit(room, documentId, keep, put.snapshot);
        if (!put.ok) keep = tooLarge(keep, main);
      }
      keep = endReview(keep, notice) ?? keep;
      room.keep.setText('review', null);
    }
    if (want && !isTooLarge(keep)) keep = took(room, keep, main, want.text);
  } else if (want) {
    const put = await putContent(
      room,
      documentId,
      want.file.content,
      KEPT_NAMES.mainChanged,
      BY_GITHUB,
    );
    if (put.ok) {
      if (put.changed) {
        // One such version is kept: the last, so a busy repository leaves people's own snapshots alone.
        if (keep.mirrorSnapshot) await dropSnapshot(room, documentId, keep.mirrorSnapshot);
        keep = {
          ...keep,
          mirrorSnapshot: put.snapshot,
          notice: { id: `main:${main.commit}`, kind: 'main_changed', at: now },
        };
      }
      keep = took(room, keep, main, want.text);
    } else keep = tooLarge(keep, main);
  }

  save(room, held, keep);
  return {
    status: 'ok',
    state: stateOf(keep),
    name: (await readDocumentMeta(room.requireEnv(), documentId))?.name ?? '',
    pull: keep.pull?.number ?? null,
    pullHead: keep.pull?.head ?? null,
  };
}

const isTooLarge = (keep: Keep): boolean => keep.problem?.kind === 'too_large';

const tooLarge = (keep: Keep, main: SyncMain): Keep =>
  setProblem(keep, { kind: 'too_large', line: null, blob: main.blob, change: main.change });

function took(room: DocumentRoom, keep: Keep, main: SyncMain, text: string): Keep {
  const next = takeMain(keep, { commit: main.commit, blob: main.blob! }, main.change);
  if (!next) return keep;
  room.keep.setText('main', text);
  return next;
}

/** A stored version, which was read once before it was stored. */
export function fileOf(text: string, documentId: string): KeptFile | null {
  const read = readKeptFile(text, documentId);
  return read.ok ? read.value : null;
}

/** One more version of unmerged edits in History, the oldest past the count let go. */
export async function keepEdit(
  room: DocumentRoom,
  documentId: string,
  keep: Keep,
  snapshot: string,
): Promise<Keep> {
  const all = [...keep.editSnapshots, snapshot];
  const gone = all.slice(0, Math.max(0, all.length - EDIT_SNAPSHOTS_MAX));
  for (const id of gone) await dropSnapshot(room, documentId, id);
  return { ...keep, editSnapshots: all.slice(gone.length) };
}

/** Written, and told to every open editor, only when something changed. */
export function save(room: DocumentRoom, before: Keep | null, after: Keep): void {
  if (before && JSON.stringify(before) === JSON.stringify(after)) return;
  room.keep.set(after);
  const [from, to] = [before ? stateOf(before) : 'none', stateOf(after)];
  if (from !== to)
    console.info('[github-diagrams] moved', { documentId: room.documentId, from, to });
  room.github.changed();
}

// Not kept to Locked: every rule of "When a diagram is locked" the installation could not check itself.
async function startKeep(
  room: DocumentRoom,
  documentId: string,
  facts: SyncFacts,
  texts: SyncTexts,
): Promise<SyncAnswer> {
  const env = keepEnvOf(room);
  const { main } = facts;
  const meta = room.hasSchema() ? await readDocumentMeta(env, documentId) : null;
  if (!meta) return { status: 'refused', reason: 'no_access' };
  if (main.blob === null) return { status: 'refused', reason: 'file_problem' };
  if ((await documentShares.count(env, documentId)).tabs > 0)
    return { status: 'refused', reason: 'shared_tab' };
  const text = texts[main.blob];
  if (text === undefined) return { status: 'need', blobs: [main.blob] };
  const read = readBlobText(documentId, main.blob, text, main.change);
  if (!read.ok) return { status: 'refused', reason: 'file_problem' };
  const keep: Keep = {
    installationId: facts.installationId,
    repositoryId: facts.repository.id,
    repository: facts.repository.fullName,
    private: facts.repository.private,
    branch: facts.repository.branch,
    path: facts.path,
    dir: facts.dir,
    connector: facts.connector,
    main: { commit: main.commit, blob: main.blob },
    mainChange: main.change,
    ahead: null,
    problem: null,
    holder: null,
    lockingUntil: null,
    pull: null,
    notice: null,
    mirrorSnapshot: null,
    editSnapshots: [],
  };
  // Locked first, so no edit lands between the version kept in History and the one put in its place.
  room.keep.setText('main', text);
  room.keep.set({ ...keep, unsure: true });
  const put = await putContent(
    room,
    documentId,
    read.value.content,
    KEPT_NAMES.firstLock,
    historyAuthor(facts.connector),
  );
  if (!put.ok) {
    room.keep.clear();
    return { status: 'refused', reason: 'file_problem' };
  }
  room.keep.set(put.changed ? await keepEdit(room, documentId, keep, put.snapshot) : keep);
  console.info('[github-diagrams] moved', { from: 'none', to: 'locked', replaced: put.changed });
  room.github.changed();
  return { status: 'ok', state: 'locked', name: meta.name, pull: null, pullHead: null };
}
