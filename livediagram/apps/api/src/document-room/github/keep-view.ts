// A kept diagram as one person may see it (docs/specs/027-repositories/github-diagrams.md "Who sees and does what"):
// a signed-in Editor sees the repository, the file and the pull request whatever the repository is; anyone else, an
// Editor by link who is signed out among them, only of a public one. Links are built from the repository's name, never taken from GitHub's answers.
import type { GithubKeepView } from '@livediagram/api-schema';
import { changesOf, sameContent } from './keep-content';
import { isIdle, isLocking, stateOf, type Keep } from './keep-state';
import { fileOf } from './keep-sync';
import { readHeld } from './keep-apply';
import type { DocumentEnv } from '../../types';
import type { KeepStore } from './keep-store';

export type KeepViewer = {
  id: string | null;
  // An Editor of the whole diagram, with an account.
  editor: boolean;
  // A person signed in here themselves: not a guest, an API token or a workbench session.
  account: boolean;
  login: string | null;
};

const pathUrl = (path: string): string => path.split('/').map(encodeURIComponent).join('/');

export async function keepViewFor(
  env: DocumentEnv,
  store: KeepStore,
  keep: Keep,
  documentId: string,
  web: string,
  viewer: KeepViewer,
): Promise<GithubKeepView> {
  const now = Date.now();
  const names = viewer.editor || !keep.private;
  const repo = `${web}/${keep.repository}`;
  // An hour gone by with the alarm still to come: already not theirs.
  const holder = isIdle(keep, now) ? null : keep.holder;
  const state = stateOf(keep);
  const branch = keep.branch.split('/').map(encodeURIComponent).join('/');
  const fileUrl = `${repo}/blob/${branch}/${pathUrl(keep.path)}`;
  const { problem, pull } = keep;
  const change = keep.ahead ?? keep.mainChange;
  return {
    state,
    locking: isLocking(keep, now),
    ...(names
      ? {
          repository: { name: keep.repository, url: repo, private: keep.private },
          branch: keep.branch,
          file: { path: keep.path, url: fileUrl },
          ...(pull
            ? {
                pull: {
                  number: pull.number,
                  title: pull.title,
                  url: `${repo}/pull/${pull.number}`,
                  by: pull.by.name,
                  byYou: pull.by.id === viewer.id,
                  openedAt: pull.openedAt,
                },
              }
            : {}),
          main: {
            // A GitHub username, sent only where the panel names them.
            by: state === 'clash' ? (change?.by ?? null) : null,
            at: change?.at ?? null,
            ahead: keep.ahead !== null,
          },
        }
      : {}),
    ...(holder
      ? { holder: { name: holder.name, since: holder.since, you: holder.id === viewer.id } }
      : {}),
    ...(problem
      ? {
          problem: {
            kind: problem.kind,
            line: problem.line,
            by: names ? (problem.change?.by ?? null) : null,
            at: problem.change?.at ?? null,
            ...(names
              ? {
                  url:
                    problem.kind === 'deleted'
                      ? problem.change
                        ? `${repo}/commit/${problem.change.commit}`
                        : repo
                      : `${fileUrl}${problem.line === null ? '' : `#L${problem.line}`}`,
                }
              : {}),
          },
        }
      : {}),
    ...(viewer.editor
      ? await changesNow(env, store, keep, documentId, holder !== null && holder.id === viewer.id)
      : {}),
    ...(keep.notice
      ? {
          notice: names
            ? keep.notice
            : // Its own id names the pull request.
              {
                id: `${keep.notice.kind}:${keep.notice.at}`,
                kind: keep.notice.kind,
                at: keep.notice.at,
              },
        }
      : {}),
    mayUnlock: viewer.editor && viewer.account,
    login: viewer.login,
  };
}

// What is on screen against main's version as this diagram last took it, and, to its holder, against the version the
// edit started from, which is what a lock sends.
async function changesNow(
  env: DocumentEnv,
  store: KeepStore,
  keep: Keep,
  documentId: string,
  theirs: boolean,
): Promise<Pick<GithubKeepView, 'changes' | 'unchanged'>> {
  if (!keep.holder && !keep.pull) return { changes: [] };
  const main = store.text('main');
  const file = main === null ? null : fileOf(main, documentId);
  const held = (await readHeld(env, documentId)).content;
  const started = theirs ? store.text('base') : null;
  const base = started === null ? null : fileOf(started, documentId);
  return {
    changes: file ? changesOf(file.content, held) : [],
    ...(base ? { unchanged: sameContent(base.content, held) } : {}),
  };
}
