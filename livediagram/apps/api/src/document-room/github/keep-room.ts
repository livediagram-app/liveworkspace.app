// A diagram kept in GitHub, as its room runs it (docs/specs/027-repositories/github-diagrams.md; blueprint "The
// guard", "A sync"): unlock, lock and give up, each checked with GitHub as the person asking, what a sync does, the
// hour that releases an unlock nobody touches, and who may write what meanwhile. The states and moves are
// keep-state.ts's; everything here runs one at a time on this diagram's own queue.
import {
  GITHUB_KEEP_CHANGED_OP,
  GITHUB_PULL_TITLE_MAX,
  type GithubKeepError,
  type GithubKeepSummary,
  type GithubKeepView,
} from '@livediagram/api-schema';
import { cutText, type Tab } from '@livediagram/document';
import type { SnapshotAuthor } from '@liveworkspace/snapshots/server';
import {
  ACTIVITY_WRITE_MS,
  githubKeepConfig,
  githubOrigin,
  type GithubKeepConfig,
} from '../../github/github-config';
import { readRepository, type GithubCaller } from '../../github/github-rest';
import { githubInstallation } from '../../github/installation-client';
import { personStore } from '../../person-client';
import { personTagFor } from '@liveworkspace/api-kit/person-tag';
import { reportServerEvent } from '../../server-telemetry';
import type { DocumentEnv } from '../../types';
import type { DocumentRoom } from '../document-room';
import { historyAuthor, putContent, readHeld } from './keep-apply';
import { changesOf, sameContent, writeKeptFile } from './keep-content';
import { keepEnvOf } from './keep-env';
import { keepLate, type LateEdits, type LateKept } from './keep-late';
import { KEPT_NAMES } from './keep-names';
import { makePull } from './keep-pull';
import {
  isIdle,
  isLocking,
  lateReview,
  letGo,
  mayEdit,
  nextDue,
  sendForReview,
  startLocking,
  stateOf,
  stopLocking,
  touch,
  unlock,
  type Keep,
  type KeepPull,
} from './keep-state';
import {
  fileOf,
  keepEdit,
  save,
  syncKeep,
  type SyncAnswer,
  type SyncFacts,
  type SyncTexts,
} from './keep-sync';
import { keepViewFor, type KeepViewer } from './keep-view';

export type KeepPerson = { id: string; name: string };

export type KeepRefused = {
  ok: false;
  error: GithubKeepError;
  message: string;
  login?: string;
  holder?: string;
};
export type KeepMoved = { ok: true; changed: boolean } | KeepRefused;

const refused = (
  error: GithubKeepError,
  message: string,
  more: { login?: string; holder?: string } = {},
): KeepRefused => ({ ok: false, error, message, ...more });

const UNAVAILABLE = "GitHub didn't answer. Nothing was changed. Try again in a moment.";
export const KEPT_MESSAGE =
  'This diagram is kept in GitHub, so it is read only here. Open it in livediagram and unlock it to edit it.';

type Pushes = { ok: true; caller: GithubCaller; login: string; repository: string } | KeepRefused;

export class RoomGithub {
  private readonly room: DocumentRoom;
  private queue: Promise<unknown> = Promise.resolve();

  constructor(room: DocumentRoom) {
    this.room = room;
  }

  private inTurn<T>(work: () => Promise<T>): Promise<T> {
    const run = this.queue.then(work);
    this.queue = run.catch(() => undefined);
    return run;
  }

  private get config(): GithubKeepConfig | null {
    return this.room.roomEnv ? githubKeepConfig(this.room.roomEnv) : null;
  }

  // ---------- What the rest of the room asks ----------------------------------------------------------------------

  summary(): GithubKeepSummary | undefined {
    const keep = this.room.keep.get();
    return keep ? { state: stateOf(keep) } : undefined;
  }

  /** Whether content may be written now by this person; true for a diagram that is not kept. */
  mayWrite(personId: string | null): boolean {
    const keep = this.room.keep.get();
    return !keep || mayEdit(keep, personId, Date.now());
  }

  /** Whether this socket is the holder's, editing. */
  holdsSocket(personTag: string | null | undefined): boolean {
    const keep = this.room.keep.get();
    if (!keep?.holder || !personTag || keep.holder.tag !== personTag) return false;
    return mayEdit(keep, keep.holder.id, Date.now());
  }

  /** The holder did something: written down at most once a minute. */
  active(): void {
    const keep = this.room.keep.get();
    const now = Date.now();
    if (!keep?.holder || isLocking(keep, now) || isIdle(keep, now)) return;
    if (now - keep.holder.activeAt < ACTIVITY_WRITE_MS) return;
    this.room.keep.set(touch(keep, now)!);
  }

  /** Every open editor reads the diagram's standing again. */
  changed(): void {
    this.room.broadcastSystemOp({ kind: GITHUB_KEEP_CHANGED_OP });
    this.room.armAlarm();
  }

  dueAt(): number | null {
    const keep = this.room.keep.get();
    return keep ? nextDue(keep) : null;
  }

  async view(documentId: string, viewer: KeepViewer): Promise<GithubKeepView | null> {
    const keep = this.room.keep.get();
    const config = this.config;
    if (!keep || !config) return null;
    const { keep: store } = this.room;
    return keepViewFor(this.room.requireEnv(), store, keep, documentId, config.app.web, viewer);
  }

  // ---------- Unlock ----------------------------------------------------------------------------------------------

  async unlock(documentId: string, person: KeepPerson): Promise<KeepMoved> {
    const first = this.room.keep.get();
    if (!first) return { ok: true, changed: false };
    const held = this.heldBy(first, person);
    if (held) return held;
    const pushes = await this.pushes(first, person, 'Unlocking');
    if (!pushes.ok) return pushes;
    // Main read again first, so an edit starts from what the repository holds now. Outside this diagram's turn: the
    // sync takes one.
    const installation = githubInstallation(this.room.requireEnv(), first.installationId);
    const synced = installation ? await installation.syncNow(first.repositoryId) : 'down';
    if (synced === 'down') return refused('github_unavailable', UNAVAILABLE);
    const tag = await personTagFor(documentId, person.id);
    return this.inTurn(async () => {
      const stale = this.room.keep.get();
      // An hour gone by with the alarm still to come: released first, its edits in History.
      if (stale?.holder && isIdle(stale, Date.now()))
        await this.release(documentId, stale, KEPT_NAMES.idle, 'idle');
      const keep = this.room.keep.get();
      if (!keep) return { ok: true, changed: false };
      const taken = this.heldBy(keep, person);
      if (taken) return taken;
      // Another repository keeps it since: that one was not asked about.
      if (keep.repositoryId !== first.repositoryId)
        return refused('github_unavailable', UNAVAILABLE);
      const next = unlock(keep, { ...person, login: pushes.login, tag }, Date.now());
      if (!next)
        return refused(
          'github_file_problem',
          "The file on GitHub can't be read, so unlocking is off until it is fixed.",
        );
      this.room.keep.setText('base', this.room.keep.text(keep.pull ? 'review' : 'main'));
      save(this.room, keep, next);
      this.report((env) => reportServerEvent(env, 'Github', 'Unlocked'));
      return { ok: true, changed: true };
    });
  }

  private heldBy(keep: Keep, person: KeepPerson): KeepMoved | null {
    if (!keep.holder || isIdle(keep, Date.now())) return null;
    if (keep.holder.id === person.id) return { ok: true, changed: false };
    return refused(
      'github_held',
      `${keep.holder.name} is editing this diagram. One person edits at a time.`,
      { holder: keep.holder.name },
    );
  }

  // Asked of GitHub every time, as the person: their own token, and the repository by its id, so a name another
  // repository has since taken is never the one written to.
  private async pushes(
    keep: Keep,
    person: KeepPerson,
    doing: 'Unlocking' | 'Locking',
  ): Promise<Pushes> {
    const config = this.config;
    if (!config) return refused('github_unavailable', UNAVAILABLE);
    const store = personStore(this.room.requireEnv(), person.id);
    const token = await store.githubToken();
    if (token.status === 'down') return refused('github_unavailable', UNAVAILABLE);
    const signIn = () =>
      refused(
        'github_sign_in',
        'Sign in to GitHub once, so livediagram can ask whether you can push to this repository.',
      );
    if (token.status === 'none') return signIn();
    const caller = { app: config.app, token: token.token };
    const read = await readRepository(caller, keep.repositoryId);
    if (!read.ok && read.why === 'signed_out') {
      await store.dropGithubIdentity();
      return signIn();
    }
    if (!read.ok && read.why === 'down') return refused('github_unavailable', UNAVAILABLE);
    if (!read.ok || !read.value.push) {
      console.info('[github-diagrams] refused', {
        documentId: this.room.documentId,
        why: 'no_push',
      });
      return refused(
        'github_no_push',
        `${doing} needs push access to the repository, and GitHub says ${token.login} doesn't have it.`,
        { login: token.login },
      );
    }
    return { ok: true, caller, login: token.login, repository: read.value.fullName };
  }

  // ---------- Lock ------------------------------------------------------------------------------------------------

  /** The holder's change sent as a pull request; with nothing changed, only locked. */
  async lock(
    documentId: string,
    person: KeepPerson,
    title: string,
    asReader: (tab: Tab) => Tab,
  ): Promise<KeepMoved> {
    const first = this.room.keep.get();
    if (!first) return { ok: true, changed: false };
    const not = this.notTheirs(first, person);
    if (not) return not;
    const pushes = await this.pushes(first, person, 'Locking');
    if (!pushes.ok) return pushes;
    return this.inTurn(() => this.lockNow(documentId, person, title, asReader, pushes));
  }

  private notTheirs(keep: Keep, person: KeepPerson): KeepRefused | null {
    const now = Date.now();
    if (keep.holder?.id !== person.id || isIdle(keep, now))
      return refused('github_not_holder', "You aren't editing this diagram any more.");
    return isLocking(keep, now)
      ? refused('github_busy', 'The pull request is being made. Give it a moment.')
      : null;
  }

  private async lockNow(
    documentId: string,
    person: KeepPerson,
    title: string,
    asReader: (tab: Tab) => Tab,
    pushes: Extract<Pushes, { ok: true }>,
  ): Promise<KeepMoved> {
    const { room } = this;
    const before = room.keep.get();
    if (!before) return { ok: true, changed: false };
    const not = this.notTheirs(before, person);
    if (not) return not;
    const baseText = room.keep.text('base');
    const base = baseText === null ? null : fileOf(baseText, documentId);
    if (!base)
      return refused('github_file_problem', "The version this edit started from can't be read.");
    // Nobody writes from here on, so what is read is what is sent.
    save(room, before, startLocking(before, person.id, Date.now())!);
    const back = () => {
      const now = room.keep.get();
      if (now?.holder?.id === person.id) save(room, now, stopLocking(now, Date.now())!);
    };
    try {
      const held = await readHeld(keepEnvOf(room), documentId);
      if (sameContent(base.content, held.content)) {
        const now = room.keep.get();
        const next = now?.holder?.id === person.id ? letGo(now) : null;
        if (now && next) {
          save(room, now, next);
          room.keep.setText('base', null);
        }
        this.note(before, documentId, before.pull?.number ?? null);
        this.report((env) => reportServerEvent(env, 'Github', 'Locked', 'NoChange'));
        return { ok: true, changed: false };
      }
      const file = await writeKeptFile(base, held.content, held.rows, documentId, asReader);
      const changes = changesOf(base.content, held.content);
      const made = await makePull(pushes.caller, {
        keep: { ...before, repository: pushes.repository },
        holder: before.holder!,
        documentId,
        title: pullTitle(title, held.content.name),
        changes,
        file,
        origin: githubOrigin(room.requireEnv()),
      });
      if (!made.ok) {
        back();
        console.warn('[github-diagrams] lock', { documentId, why: made.why });
        if (made.why === 'signed_out') {
          await personStore(room.requireEnv(), person.id).dropGithubIdentity();
          return refused('github_sign_in', 'GitHub signed you out. Sign in again, then lock.');
        }
        return made.why === 'down'
          ? refused('github_unavailable', UNAVAILABLE)
          : refused(
              'github_refused',
              "GitHub wouldn't take the change. Check that you can still push and that the repository's rules let you make branches. Your edits are still here.",
            );
      }
      const pull: KeepPull = {
        number: made.value.pull.number,
        title: made.value.pull.title,
        branch: made.value.branch,
        head: made.value.head,
        blob: made.value.blob,
        // One already waiting stays whoever opened it's, whoever adds to it.
        ...(before.pull?.number === made.value.pull.number
          ? { by: before.pull.by, openedAt: before.pull.openedAt }
          : { by: { ...person, login: pushes.login }, openedAt: Date.now() }),
        clash: false,
      };
      const now = room.keep.get();
      // Released while GitHub was writing: the pull request stands on its own there.
      if (now) {
        const next =
          now.holder?.id === person.id ? (sendForReview(now, pull) ?? lateReview(now, pull)) : null;
        if (next) {
          room.keep.setText('review', file.text);
          room.keep.setText('base', next.holder ? file.text : null);
          save(room, now, next);
        }
      }
      this.note(before, documentId, pull.number);
      console.info('[github-diagrams] lock', { documentId, pull: pull.number });
      this.report((env) =>
        before.pull
          ? reportServerEvent(env, 'Github', 'Locked', 'Updated')
          : reportServerEvent(env, 'Github', 'Locked', 'Opened'),
      );
      return { ok: true, changed: true };
    } catch (err) {
      back();
      throw err;
    }
  }

  // ---------- Give up, idle, and gone -----------------------------------------------------------------------------

  /** The holder gives it up: back to main's version, or the waiting pull request's, their edits in History. */
  giveUp(documentId: string, person: KeepPerson): Promise<KeepMoved> {
    return this.inTurn(async () => {
      const keep = this.room.keep.get();
      if (!keep) return { ok: true, changed: false };
      const not = this.notTheirs(keep, person);
      if (not) return not;
      const done = await this.release(documentId, keep, KEPT_NAMES.gaveUp, 'gave_up');
      if (!done)
        return refused(
          'github_refused',
          'This diagram is too large to keep in History, so nothing was given up. Lock it instead.',
        );
      this.report((env) => reportServerEvent(env, 'Github', 'GaveUp'));
      return { ok: true, changed: true };
    });
  }

  /** What somebody had not saved when the diagram shut, put in History and nowhere else (keep-late.ts). */
  late(documentId: string, person: SnapshotAuthor, sent: LateEdits): Promise<LateKept> {
    const run = () => keepLate(this.room, documentId, person, sent);
    // A pull request being made holds the turn while GitHub answers, and changes no content meanwhile.
    const keep = this.room.keep.get();
    return keep && isLocking(keep, Date.now()) ? run() : this.inTurn(run);
  }

  // False when the edits could not be kept in History: they stay, and so does the hold.
  private async release(
    documentId: string,
    keep: Keep,
    named: string,
    why: 'gave_up' | 'idle' | 'closed',
  ): Promise<boolean> {
    const { room } = this;
    const { holder } = keep;
    if (!holder) return true;
    // A closed account's name goes on nothing new.
    const author = why === 'closed' ? null : historyAuthor(holder);
    // Nobody writes while the version is taken and put back.
    const closing: Keep = isLocking(keep, Date.now())
      ? keep
      : { ...keep, lockingUntil: Date.now() + RELEASING_MS };
    room.keep.set(closing);
    try {
      const text = room.keep.text(keep.pull ? 'review' : 'main');
      const file = text === null ? null : fileOf(text, documentId);
      const put = file ? await putContent(room, documentId, file.content, named, author) : null;
      if (!put?.ok) {
        room.keep.set(stopLocking(room.keep.get() ?? closing, Date.now()) ?? keep);
        console.warn('[github-diagrams] refused', { documentId, why: 'edits_not_kept' });
        return false;
      }
      const now = room.keep.get();
      if (!now?.holder || now.holder.id !== holder.id) return true;
      const at = Date.now();
      const next = letGo(
        now,
        why === 'idle' && put.changed ? { id: `idle:${holder.since}`, kind: 'idle', at } : null,
      )!;
      const kept = put.changed ? await keepEdit(room, documentId, next, put.snapshot) : next;
      room.keep.setText('base', null);
      save(room, now, kept);
      console.info('[github-diagrams] unlock', { documentId, ended: why });
      // Main may have moved while they edited.
      this.note(keep, documentId, keep.pull?.number ?? null);
      return true;
    } catch (err) {
      const now = room.keep.get();
      const back = now && stopLocking(now, holder.activeAt);
      if (back) room.keep.set(back);
      throw err;
    }
  }

  /** What the alarm owes: an unlock idle for an hour released, and a pull request that ran out of time let go. */
  async alarm(now: number): Promise<void> {
    const keep = this.room.keep.get();
    const documentId = this.room.documentId;
    if (!keep?.holder || !documentId || (this.dueAt() ?? Infinity) > now) return;
    await this.inTurn(async () => {
      const held = this.room.keep.get();
      if (!held?.holder || isLocking(held, Date.now())) return;
      if (held.lockingUntil !== null) {
        save(this.room, held, stopLocking(held, Date.now())!);
        return;
      }
      if (!isIdle(held, Date.now())) return;
      await this.release(documentId, held, KEPT_NAMES.idle, 'idle');
    }).catch((err: unknown) => {
      console.error('[github-diagrams] idle release failed', { documentId, error: String(err) });
    });
  }

  /** A closed account holds nothing. */
  async personClosed(documentId: string, personId: string): Promise<void> {
    await this.inTurn(async () => {
      const keep = this.room.keep.get();
      if (keep?.holder?.id === personId)
        await this.release(documentId, keep, KEPT_NAMES.idle, 'closed');
      const now = this.room.keep.get();
      if (!now) return;
      const { pull, late } = now;
      const opened = pull?.by.id === personId;
      if (!opened && !late?.some((v) => v.by === personId)) return;
      this.room.keep.set({
        ...now,
        ...(opened
          ? { pull: { ...pull, by: { id: '', name: 'Someone', login: pull.by.login } } }
          : {}),
        ...(late ? { late: late.map((v) => (v.by === personId ? { ...v, by: '' } : v)) } : {}),
      });
    });
  }

  // ---------- What the installation asks --------------------------------------------------------------------------

  sync(documentId: string, facts: SyncFacts, texts: SyncTexts): Promise<SyncAnswer> {
    if (!this.config) return Promise.resolve({ status: 'busy' });
    const keep = this.room.keep.get();
    if (keep && isLocking(keep, Date.now())) return Promise.resolve({ status: 'busy' });
    return this.inTurn(() => syncKeep(this.room, documentId, facts, texts));
  }

  /** The repository keeps it no longer: an ordinary diagram again, as it is, whoever was editing it. */
  free(documentId: string, repositoryId: number): Promise<void> {
    return this.inTurn(async () => {
      const keep = this.room.keep.get();
      if (!keep || keep.repositoryId !== repositoryId) return;
      this.room.keep.clear();
      console.info('[github-diagrams] moved', { documentId, from: stateOf(keep), to: 'none' });
      this.changed();
    });
  }

  // The installation told what this diagram did, so its next read follows. A failure is caught up by the hourly one.
  /** Its repository looked at again in a moment: something about the diagram changed that a sync settles. */
  lookAgain(documentId: string): void {
    const keep = this.room.keep.get();
    if (keep) this.note(keep, documentId, keep.pull?.number ?? null);
  }

  private note(keep: Keep, documentId: string, pull: number | null): void {
    const installation = githubInstallation(this.room.requireEnv(), keep.installationId);
    if (!installation) return;
    this.room.state.waitUntil(
      installation.noted(keep.repositoryId, documentId, pull).catch((err: unknown) => {
        console.warn('[github-diagrams] sync', { documentId, error: String(err) });
      }),
    );
  }

  private report(send: (env: DocumentEnv) => Promise<unknown>): void {
    const env: DocumentEnv = this.room.requireEnv();
    this.room.state.waitUntil(send(env).catch(() => {}));
  }
}

/** Longer than a snapshot and a replace take. */
const RELEASING_MS = 30_000;

// One line, cut to length: what goes into a commit message and a pull request's title.
function pullTitle(asked: string, name: string): string {
  const line = asked.replace(/[\p{Cc}\s]+/gu, ' ').trim();
  return cutText(line || `Update ${name}`.trim(), GITHUB_PULL_TITLE_MAX);
}
