// One repository read from GitHub and each of its diagrams told (docs/specs/027-repositories/blueprints/
// github-diagrams.md "A sync"). A webhook only says "look again", so everything acted on is read here, in this order:
// the waiting pull requests, then main's head, so a merge seen as merged is in the head read after it. A failure to
// read anything moves nothing and is tried again.
import { parseLinkFile, PULL_FILE_SUFFIX, type LinkFile } from '@livediagram/repository-link';
import type { GithubLinkState, GithubNotKeptReason } from '@livediagram/api-schema';
import { cutText } from '@livediagram/document';
import type { SyncAnswer, SyncFacts, SyncMain, SyncPull } from '../document-room/github/keep-sync';
import type { ConnectorAccess } from './connector-access';
import {
  GITHUB_FILE_MAX_BYTES,
  GITHUB_FILES_MAX,
  LINK_FILE_MAX_BYTES,
  SYNC_SOON_TRIES,
} from './github-config';
import {
  compareCommits,
  readBlob,
  readBranch,
  readCommit,
  readFileBlob,
  readLastChange,
  readPull,
  readRepository,
  readTree,
  type Answer,
  type GithubCaller,
  type GithubFailure,
  type TreeEntry,
} from './github-rest';
import type { DocumentRow, InstallationStore, RepositoryRow } from './installation-store';

const LINK_FILE = 'livediagram.toml';
const DIR_DEPTH_MAX = 20;
const LINK_ERROR_MAX = 300;
const TREE = '040000';
// A regular file. A symbolic link (120000) or a submodule (160000) is never followed.
const FILES = new Set(['100644', '100755']);

/** A read that failed: nothing it would have decided is decided. */
export class SyncFailure extends Error {
  readonly why: GithubFailure | 'index' | 'subscription';
  constructor(why: GithubFailure | 'index' | 'subscription') {
    super(`repository not read: ${why}`);
    this.name = 'SyncFailure';
    this.why = why;
  }
}

function must<T>(answer: Answer<T>): T {
  if (!answer.ok) throw new SyncFailure(answer.why);
  return answer.value;
}

export type SyncDeps = {
  store: InstallationStore;
  installationId: number;
  caller: GithubCaller;
  // This livediagram's origin: a link file naming another host is another livediagram's.
  origin: string;
  access: (personId: string) => ConnectorAccess;
  room: (documentId: string) => {
    githubSync(facts: SyncFacts, texts: Record<string, string | null>): Promise<SyncAnswer>;
    githubRelease(repositoryId: number): Promise<void>;
  };
};

/** `soon`: ask again in a moment, something was still settling. */
export type SyncOutcome = { soon: boolean };

type Link =
  { ok: true; link: LinkFile; dir: string } | { ok: false; state: GithubLinkState; error?: string };

export async function syncRepository(
  deps: SyncDeps,
  row: RepositoryRow,
  opts: { full: boolean; soonTries: number },
): Promise<SyncOutcome> {
  const { store, caller } = deps;
  const remote = must(await readRepository(caller, row.id));
  const repo: RepositoryRow = {
    ...row,
    fullName: remote.fullName,
    private: remote.private,
    branch: remote.branch,
  };
  const held = store.documents(repo.id);
  const patient = opts.soonTries < SYNC_SOON_TRIES;
  let soon = false;

  const pulls = new Map<string, SyncPull>();
  for (const doc of held) {
    if (doc.state === null || doc.pull === null) continue;
    const pull = await readWaiting(deps, repo, doc);
    if (pull) pulls.set(doc.documentId, pull);
    // GitHub works out whether it conflicts in its own time.
    if (pull?.state === 'open' && pull.clash === null && patient) soon = true;
  }

  const branch = await readBranch(caller, repo.fullName, repo.branch);
  if (!branch.ok && branch.why !== 'missing') throw new SyncFailure(branch.why);
  // No branch at all: an empty repository, which keeps nothing.
  const head = branch.ok ? branch.value : null;

  // A head older than the one already applied is GitHub answering late.
  if (head && repo.head && head !== repo.head && patient && repo.branch === row.branch) {
    const stands = await compareCommits(caller, repo.fullName, repo.head, head);
    if (stands.ok && stands.value === 'behind') return { soon: true };
  }
  // Merged, but main has not moved since: its head is on its way.
  const merging = [...pulls.values()].some((p) => p.state === 'merged');
  if (merging && head === repo.head && patient) return { soon: true };

  const pullMoved = held.some((d) => {
    const pull = pulls.get(d.documentId);
    return pull !== undefined && seenOf(pull) !== d.pullSeen;
  });
  if (!opts.full && head !== null && head === row.head && !pullMoved) {
    store.saveRepository(repo);
    return { soon };
  }

  const release = async (doc: DocumentRow) => {
    if (doc.state !== null) await deps.room(doc.documentId).githubRelease(repo.id);
    store.dropDocument(repo.id, doc.documentId);
  };

  const root = head
    ? must(
        await readTree(
          caller,
          repo.fullName,
          must(await readCommit(caller, repo.fullName, head)).tree,
        ),
      )
    : { entries: [], truncated: false };
  const found = await readLink(deps, repo, root.entries, root.truncated);
  if (!found.ok) {
    // A file that can't be read is a mistake to put right, not a decision to unlock.
    if (found.state !== 'unreadable') for (const doc of held) await release(doc);
    store.saveRepository({
      ...repo,
      head,
      link: found.state,
      linkError: found.error ? cutText(found.error, LINK_ERROR_MAX) : null,
    });
    return { soon };
  }

  const tree = await mirrorEntries(deps, repo, root.entries, found.dir);
  if (tree === 'too_many') {
    store.saveRepository({ ...repo, head, link: 'too_many_files', linkError: null });
    return { soon };
  }
  const { byDocument, byPath, texts, broken } = await readFiles(deps, repo, tree);

  const covers = new Set(found.link.covers.documents);
  // Each listed diagram costs a question to the index, so a list past the cap is not walked.
  if (covers.size > GITHUB_FILES_MAX) {
    store.saveRepository({ ...repo, head, link: 'too_many_files', linkError: null });
    return { soon };
  }
  const folder = found.link.covers.folder;
  const candidates = new Set([
    ...covers,
    ...held.map((d) => d.documentId),
    ...(folder ? byDocument.keys() : []),
  ]);
  const heldBy = new Map(held.map((d) => [d.documentId, d]));
  let failed: SyncFailure | null = null;

  for (const documentId of candidates) {
    const before = heldBy.get(documentId) ?? null;
    try {
      const paths = byDocument.get(documentId) ?? [];
      const known = before?.path && byPath.has(before.path) ? before.path : null;
      const path = paths[0] ?? known ?? before?.path ?? '';
      const not = async (
        reason: GithubNotKeptReason,
        personId: string | null = null,
        space: string | null = null,
      ) =>
        store.saveDocument(repo.id, {
          documentId,
          path,
          personId,
          // Only for the person it belongs to: nobody else's page names it.
          name: personId ? await deps.access(personId).nameOf(documentId) : null,
          state: null,
          reason,
          pull: null,
          pullSeen: null,
          space,
        });

      const who = await keeperOf(deps, repo.id, documentId, before?.personId ?? null, {
        listed: covers.has(documentId),
        folder,
      });
      if (who === 'uncovered') {
        if (before) await release(before);
        continue;
      }
      if (who === 'trashed') continue;
      if (who === 'no_access') {
        if (before && before.state !== null) await deps.room(documentId).githubRelease(repo.id);
        await not('no_access');
        continue;
      }
      const included = await deps.access(who.personId).included(documentId);
      // Not known: nothing new locks, and one already kept goes on as it was, so nobody who pays is kept from unlocking it.
      if (included === null && (before === null || before.state === null))
        throw new SyncFailure('subscription');
      if (included?.yes === false) {
        if (before && before.state !== null) await deps.room(documentId).githubRelease(repo.id);
        await not('needs_pro', who.personId, included.space);
        continue;
      }
      if (paths.length === 0 && (before === null || before.state === null)) {
        await not(broken ? 'file_problem' : 'no_file', who.personId);
        continue;
      }

      const main = await mainOf(deps, repo, head!, paths, known, byPath, before?.path ?? '');
      const facts: SyncFacts = {
        installationId: deps.installationId,
        repository: {
          id: repo.id,
          fullName: repo.fullName,
          private: repo.private,
          branch: repo.branch,
        },
        path,
        dir: found.dir,
        connector: { id: who.personId, name: who.name },
        main,
        pull: pulls.get(documentId) ?? null,
      };
      const answer = await tell(deps, repo, documentId, facts, texts);
      if (answer.status === 'refused') {
        await not(answer.reason, who.personId);
        continue;
      }
      if (answer.status === 'busy') {
        soon = true;
        continue;
      }
      const pull = pulls.get(documentId);
      // A pull request this pass did not know of: read it now rather than in an hour.
      if (answer.pull !== null && answer.pull !== pull?.number) soon = true;
      store.saveDocument(repo.id, {
        documentId,
        path,
        personId: who.personId,
        name: answer.name,
        state: answer.state,
        reason: null,
        pull: answer.pull,
        // Only once the diagram took it: a branch that moved while someone edits is looked at again.
        pullSeen:
          pull && answer.pull === pull.number && answer.pullHead === pull.head
            ? seenOf(pull)
            : null,
        space: null,
      });
    } catch (err) {
      // One diagram's trouble never stops the others; the pass as a whole is tried again.
      failed = err instanceof SyncFailure ? err : new SyncFailure('index');
      console.warn('[github-diagrams] sync', {
        documentId,
        why: err instanceof SyncFailure ? err.why : err instanceof Error ? err.name : 'error',
      });
    }
  }
  // The head is taken only by a pass that finished, so one that did not starts over.
  store.saveRepository({
    ...repo,
    head: failed ? row.head : head,
    link: 'in_charge',
    linkError: null,
  });
  if (failed) throw failed;
  return { soon };
}

const seenOf = (p: SyncPull): string => `${p.state}:${p.head}:${p.clash}:${p.title}`;

async function readWaiting(
  deps: SyncDeps,
  repo: RepositoryRow,
  doc: DocumentRow,
): Promise<SyncPull | null> {
  const pull = await readPull(deps.caller, repo.fullName, doc.pull!);
  if (!pull.ok) {
    if (pull.why !== 'missing') throw new SyncFailure(pull.why);
    // Gone from GitHub altogether: as good as closed.
    return {
      number: doc.pull!,
      title: '',
      state: 'closed',
      head: '',
      blob: null,
      clash: null,
    };
  }
  const { value } = pull;
  const same = doc.pullSeen?.startsWith(`${value.state}:${value.head}:`) === true;
  const blob =
    value.state === 'open' && !same
      ? must(await readFileBlob(deps.caller, repo.fullName, doc.path, value.head))
      : null;
  return {
    number: value.number,
    title: value.title,
    state: value.state,
    head: value.head,
    blob,
    clash: value.mergeable === null ? null : !value.mergeable,
  };
}

const isFile = (e: TreeEntry): boolean => e.type === 'blob' && FILES.has(e.mode);

async function readLink(
  deps: SyncDeps,
  repo: RepositoryRow,
  root: readonly TreeEntry[],
  truncated: boolean,
): Promise<Link> {
  const entry = root.find((e) => e.path === LINK_FILE);
  if (!entry) {
    if (truncated) throw new SyncFailure('down');
    return { ok: false, state: 'no_link_file' };
  }
  if (!isFile(entry))
    return { ok: false, state: 'unreadable', error: 'livediagram.toml is not a regular file' };
  const text = must(await readBlob(deps.caller, repo.fullName, entry.sha, LINK_FILE_MAX_BYTES));
  if (text === null)
    return { ok: false, state: 'unreadable', error: 'livediagram.toml is too large or not text' };
  let link: LinkFile;
  try {
    link = parseLinkFile(text, LINK_FILE);
  } catch (err) {
    return { ok: false, state: 'unreadable', error: messageOf(err) };
  }
  if (!link.mirror.inCharge) return { ok: false, state: 'not_in_charge' };
  if (link.host !== null && link.host !== deps.origin) return { ok: false, state: 'other_host' };
  const dir = link.mirror.dir === '.' ? '' : link.mirror.dir;
  const parts = dir === '' ? [] : dir.split('/');
  if (parts.length > DIR_DEPTH_MAX || parts.some((p) => p === '' || p === '.' || p === '..'))
    return { ok: false, state: 'unreadable', error: 'mirror.dir is outside the repository' };
  return { ok: true, link, dir };
}

function messageOf(err: unknown): string {
  const failure = (err as { failure?: { message?: unknown } }).failure;
  if (typeof failure?.message === 'string') return failure.message;
  return 'livediagram.toml could not be read';
}

// The mirror files under `dir`, each at its path from the repository's root.
async function mirrorEntries(
  deps: SyncDeps,
  repo: RepositoryRow,
  root: readonly TreeEntry[],
  dir: string,
): Promise<TreeEntry[] | 'too_many'> {
  let entries = root;
  let at: TreeEntry | undefined;
  for (const part of dir === '' ? [] : dir.split('/')) {
    at = entries.find((e) => e.path === part && e.type === 'tree' && e.mode === TREE);
    if (!at) return [];
    entries = must(await readTree(deps.caller, repo.fullName, at.sha)).entries;
  }
  const all = at
    ? must(await readTree(deps.caller, repo.fullName, at.sha, true))
    : { entries: root, truncated: false };
  // A list GitHub cut short would read a file past the cut as deleted.
  if (all.truncated) return 'too_many';
  const files = all.entries.filter((e) => isFile(e) && e.path.endsWith(PULL_FILE_SUFFIX));
  if (files.length > GITHUB_FILES_MAX) return 'too_many';
  return files.map((e) => ({ ...e, path: dir === '' ? e.path : `${dir}/${e.path}` }));
}

// Which diagram each file holds: a blob already read is not read again.
async function readFiles(deps: SyncDeps, repo: RepositoryRow, entries: readonly TreeEntry[]) {
  const known = deps.store.files(repo.id);
  const next = new Map<string, string | null>();
  const byDocument = new Map<string, string[]>();
  const byPath = new Map<string, TreeEntry>();
  const texts: Record<string, string | null> = {};
  let broken = false;
  for (const entry of entries) {
    byPath.set(entry.path, entry);
    let id = known.get(entry.sha);
    if (id === undefined) id = next.get(entry.sha);
    if (id === undefined) {
      const text =
        entry.size > GITHUB_FILE_MAX_BYTES
          ? null
          : must(await readBlob(deps.caller, repo.fullName, entry.sha, GITHUB_FILE_MAX_BYTES));
      id = text === null ? null : documentIdIn(text);
      // The last one read is kept for the diagram it is for; the rest are read again if asked, so memory stays bounded.
      for (const sha of Object.keys(texts)) delete texts[sha];
      texts[entry.sha] = text;
    }
    next.set(entry.sha, id);
    if (id === null) broken = true;
    else byDocument.set(id, [...(byDocument.get(id) ?? []), entry.path]);
  }
  deps.store.saveFiles(repo.id, next);
  return { byDocument, byPath, texts, broken };
}

const DOCUMENT_ID_MAX = 200;

/** The id a file says it holds, or null: the diagram's room judges the rest. */
function documentIdIn(text: string): string | null {
  try {
    const id = (JSON.parse(text) as { document?: { id?: unknown } } | null)?.document?.id;
    return typeof id === 'string' && id !== '' && id.length <= DOCUMENT_ID_MAX ? id : null;
  } catch {
    return null;
  }
}

type Keeper = { personId: string; name: string } | 'no_access' | 'uncovered' | 'trashed';

// Who keeps a diagram: the person whose connection already does while they still may, else the first who connected
// and may manage it now. Anything not known stops here: nothing new locks and nothing unlocks on a guess.
async function keeperOf(
  deps: SyncDeps,
  repoId: number,
  documentId: string,
  current: string | null,
  covered: { listed: boolean; folder: string | null },
): Promise<Keeper> {
  if (!covered.listed && covered.folder === null) return 'uncovered';
  const people = deps.store.connectionsOf(repoId);
  people.sort((a, b) => Number(b.personId === current) - Number(a.personId === current));
  let manageable = false;
  for (const person of people) {
    const access = deps.access(person.personId);
    const manages = await access.manages(documentId);
    if (manages === 'unknown') throw new SyncFailure('index');
    if (manages === 'trashed') return 'trashed';
    if (manages === 'no') continue;
    manageable = true;
    if (!covered.listed) {
      const inside = await access.inFolder(documentId, covered.folder!);
      if (inside === null) throw new SyncFailure('index');
      if (!inside) continue;
    }
    return { personId: person.personId, name: person.name };
  }
  return manageable ? 'uncovered' : 'no_access';
}

async function mainOf(
  deps: SyncDeps,
  repo: RepositoryRow,
  head: string,
  paths: readonly string[],
  known: string | null,
  byPath: ReadonlyMap<string, TreeEntry>,
  last: string,
): Promise<SyncMain> {
  const path = paths[0] ?? known;
  const change = must(await readLastChange(deps.caller, repo.fullName, path ?? last, head));
  if (paths.length > 1) return { commit: head, blob: null, problem: 'duplicate', change };
  if (path === null || path === undefined)
    return { commit: head, blob: null, problem: 'deleted', change };
  return { commit: head, blob: byPath.get(path)!.sha, problem: null, change };
}

// The room told, and given each version it asks for: at most main's and the pull request's.
async function tell(
  deps: SyncDeps,
  repo: RepositoryRow,
  documentId: string,
  facts: SyncFacts,
  read: Record<string, string | null>,
): Promise<Exclude<SyncAnswer, { status: 'need' }>> {
  const room = deps.room(documentId);
  let texts: Record<string, string | null> = {};
  for (let round = 0; round < 3; round += 1) {
    const answer = await room.githubSync(facts, texts);
    if (answer.status !== 'need') return answer;
    texts = {};
    for (const blob of answer.blobs) {
      const text = read[blob];
      texts[blob] =
        text !== undefined
          ? text
          : must(await readBlob(deps.caller, repo.fullName, blob, GITHUB_FILE_MAX_BYTES));
    }
  }
  throw new SyncFailure('down');
}
