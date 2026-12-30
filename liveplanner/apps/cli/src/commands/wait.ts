// `wait <project> --for comment|change` (docs/specs/015-api/blueprints/cli.md "The room stream", CLI33, CLI80): listens
// until a comment is added, or until a change settles for WAIT_SETTLE_MS, then prints it. `--timeout` ends with a
// line saying nothing came; Ctrl-C ends with exit 1; the project moved to the Trash with exit 3.

import {
  projectOf,
  resolveTab,
  tabPath,
  threadLinesNow,
  type VerbContext,
} from '@liveplanner/agent-verbs';
import { revOfEtag, type ProjectCommentsResponse } from '@liveplanner/api-schema';
import { threadListingLines } from '@liveplanner/project-views';
import type { CliIo } from '@liveworkspace/cli-kit/io';
import { CliError } from '../output/cli-error';
import { EXIT } from '@liveworkspace/cli-kit/exit-codes';
import { cardCommentsSeen } from '../room/card-comments';
import {
  cardCommentLine,
  cardLines,
  classifyRoomOp,
  isComment,
  newCardComments,
  onTab,
  type ChangeEvent,
  type RoomEvent,
} from '../room/room-events';
import { openRoomStream } from '@liveworkspace/cli-kit/app/room-stream';
import { oneLine } from '@liveworkspace/cli-kit/one-line';

export const WAIT_SETTLE_MS = 2_000;

export type WaitInput = {
  project: string;
  for: 'comment' | 'change';
  tab?: string;
  timeout?: number;
};
export type StreamResult = { lines: string[]; exit: number };

export const trashedError = () =>
  new CliError({
    exit: EXIT.notFound,
    code: 'trashed',
    message: 'the plan was moved to the Trash',
    hint: 'liveplanner project restore <project>',
  });

const quoted = (text: string) => JSON.stringify(text);

// The thread a new comment landed in, as `comment ls` prints it, or `thread ls` for a card's; the comment alone when
// the thread is gone.
async function commentLines(
  ctx: VerbContext,
  projectId: string,
  event: Extract<RoomEvent, { kind: 'comment' | 'card-comment' }>,
): Promise<string[]> {
  if (event.kind === 'card-comment') {
    const lines = await threadLinesNow(ctx.api, projectId, event.threadId);
    return lines ?? [cardCommentLine(event)];
  }
  const { threads } = await ctx.api.json<ProjectCommentsResponse>(
    `/projects/${encodeURIComponent(projectId)}/comments?status=all`,
  );
  const thread = threads.find((t) => t.tabId === event.tabId && t.elementId === event.elementId);
  return thread
    ? threadListingLines(thread)
    : [
        `comment on ${oneLine(event.elementId)} by ${oneLine(event.authorName)}: ${quoted(event.text)}`,
      ];
}

// `tab "<name>" changed · rev <a>→<b> · diff: …`, `<a>` the latest read copy's revision; without one, the hint
// is left out (CLI33).
async function changeLines(
  ctx: VerbContext,
  input: WaitInput,
  project: { id: string; tabs: { id: string; name: string }[] },
  event: ChangeEvent,
): Promise<string[]> {
  if (event.kind === 'cards') return cardLines(event);
  if (event.kind === 'card-types') return ['card types changed'];
  if (event.kind === 'project') return [`project ${quoted(event.name)} changed`];
  const name = project.tabs.find((t) => t.id === event.tabId)?.name ?? event.tabId;
  const { etag } = await ctx.api.text(tabPath(project.id, event.tabId));
  const now = revOfEtag(etag);
  const read = (await ctx.copies?.latest(project.id, event.tabId))?.rev;
  if (now === null) return [`tab ${quoted(name)} changed`];
  const head = `tab ${quoted(name)} changed · rev `;
  if (read === undefined || read === now) return [`${head}${now}`];
  return [
    `${head}${read}→${now} · diff: liveplanner tab diff ${quoted(input.project)} --tab ${quoted(name)} --since ${read}`,
  ];
}

export async function waitFor(
  io: CliIo,
  ctx: VerbContext,
  apiBase: string,
  input: WaitInput,
): Promise<StreamResult> {
  const project = await projectOf(ctx, input.project);
  const tabId =
    input.tab === undefined ? null : resolveTab(project.tabs, input.tab, input.project, ctx.log).id;
  const seen =
    input.for === 'comment' ? await cardCommentsSeen(ctx, project.id) : new Set<string>();
  return new Promise<StreamResult>((resolve, reject) => {
    let first: ChangeEvent | null = null;
    let cancelSettle: (() => void) | null = null;
    // Set by the first ending; every timer and listener that could end it again is cancelled with it.
    let done = false;
    const cleanups: (() => void)[] = [];
    const finish = (result: Promise<StreamResult> | StreamResult) => {
      done = true;
      cancelSettle?.();
      cleanups.forEach((c) => c());
      stream.stop();
      Promise.resolve(result).then(resolve, reject);
    };
    // The change it heard, printed.
    const heard = (event: ChangeEvent) =>
      finish(changeLines(ctx, input, project, event).then((lines) => ({ lines, exit: EXIT.done })));
    const stream = openRoomStream({
      io,
      api: ctx.api,
      apiBase,
      collection: 'projects',
      itemId: project.id,
      log: ctx.log,
      notice: ctx.notice,
      onOp: (op) => {
        for (const event of [...classifyRoomOp(op), ...newCardComments(op, seen)]) {
          if (done || !onTab(event, tabId)) continue;
          ctx.log(`room event ${event.kind}`);
          if (input.for === 'comment' && isComment(event))
            return finish(
              commentLines(ctx, project.id, event).then((lines) => ({ lines, exit: EXIT.done })),
            );
          if (input.for === 'change' && !isComment(event)) {
            first ??= event;
            cancelSettle?.();
            const settled = first;
            cancelSettle = io.timer(WAIT_SETTLE_MS, () => heard(settled));
          }
        }
      },
      onReconnected: () =>
        ctx.notice(
          `reconnected; what changed meanwhile: liveplanner tab diff ${quoted(input.project)}`,
        ),
    });
    // The stream ending on its own: a settling change is cancelled too, or its timer read the tab and printed after the
    // command had already failed.
    const fail = (err: unknown) => {
      done = true;
      cancelSettle?.();
      cleanups.forEach((c) => c());
      reject(err);
    };
    stream.ended.then((end) => {
      if (end === 'trashed') fail(trashedError());
    }, fail);
    cleanups.push(io.onInterrupt(() => finish({ lines: [], exit: EXIT.rejected })));
    if (input.timeout !== undefined) {
      const seconds = input.timeout;
      cleanups.push(
        io.timer(seconds * 1000, () =>
          // A change still settling is one that came: it is printed, never "nothing new".
          first
            ? heard(first)
            : finish({ lines: [`nothing new in ${seconds} s`], exit: EXIT.done }),
        ),
      );
    }
  });
}
