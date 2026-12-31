'use client';

// The reading pane's prose (InboxReader): the byline that says who and why, and the body under the verbs (the
// thread and its comments, an action's or a card's note, a form's unseen responses, a suggested edit's change, an
// update's lines).
import type { InboxUpdate, UpdateKind } from '@liveworkspace/index-client';
import { lazy, Suspense } from 'react';
import type { InboxComment } from '../../types';
import { MEDIUM_DATE } from '@liveworkspace/ui/date-format';
import { relativeSince, useNow } from '../../time';
import { CommentIcon } from '../../ui/icons';
import { kindWords, siteOf } from '../../words';
import { CardStatusChip } from '../badges';
import { CallInviteBody } from './CallInvitePane';
import { AiChip, CardGlyph, Lead, reasonIcon, reasonTone, type EntryFacts } from './InboxRows';
import { commentSigner } from '@liveworkspace/model-core/comment-ai';
import { AsksForResponse } from '@liveworkspace/ui/ai-comment-marks';
import { LinkedText } from '@liveworkspace/ui/linked-text';
import { asKept } from '../../kept-text';
import { firstName, movedNames, type InboxEntry } from './sections';

// A suggested edit's body loads only when one is opened, off the Explorer's first load.
const SuggestionBody = lazy(() =>
  import('./SuggestionPane').then((m) => ({ default: m.SuggestionBody })),
);

/** Who and why, as the byline and the card's strip say it: "Priya mentioned you", "Ana assigned this to you". */
export function bylineSentence(entry: InboxEntry, f: EntryFacts): string {
  // A first name for a named person; "You" and "A teammate" as they are.
  const who = f.person?.name ? (firstName(f.who) ?? f.who) : f.who;
  switch (entry.kind) {
    case 'Action':
    case 'Card':
      return entry.forMe
        ? `${who} assigned this to you`
        : `You assigned this to ${firstName(entry.row.assigneeName) ?? 'a teammate'}`;
    case 'Thread':
    case 'CardThread':
      return f.reason?.kind === 'ask'
        ? `${f.who} asked for your response`
        : f.reason?.kind === 'mention'
          ? `${who} mentioned you`
          : f.reason?.kind === 'yours'
            ? `${who} commented on your ${siteKindLower(entry)}`
            : f.reason?.kind === 'agent'
              ? f.ai
                ? `${f.who} wrote for you`
                : 'Your agent wrote'
              : who === 'You'
                ? 'You replied'
                : `${who} replied`;
    case 'FormResponses':
      return f.reason?.label ?? 'New responses';
    case 'AccessRequest':
      return `${who} wants access to ${f.item}`;
    case 'Update':
      return updateSentence(entry.row, f.person?.id ?? null, who);
    case 'Suggestion':
      return `${f.who} suggested an edit`;
    case 'AutomationNotice':
      return `${who} sent you a notice`;
    case 'CallInvite':
      return `${who} invited you to a call about ${f.item}`;
    case 'Course':
      return `${who} asked you to complete a course`;
    case 'SignOff':
      return `${who} asked you to sign off`;
    case 'CardNotice':
      return `${who} moved your card`;
  }
}

/** Who and why, in a sentence: "Priya mentioned you · 25 min ago · Task". */
export function Byline({ entry, facts: f }: { entry: InboxEntry; facts: EntryFacts }) {
  const now = useNow();
  const when = now ? relativeSince(entry.at, now) : '';
  const sentence = bylineSentence(entry, f);
  return (
    <p
      data-inbox-byline=""
      className="flex flex-wrap items-center gap-x-1.5 gap-y-1 text-sm text-slate-600 dark:text-slate-300"
    >
      {f.reason ? (
        <span aria-hidden className={reasonTone(f.reason.kind)}>
          {reasonIcon(f.reason.kind, 14)}
        </span>
      ) : null}
      <span className="font-medium text-slate-800 dark:text-slate-100">{sentence}</span>
      {f.ai ? <AiChip forYou={f.ai.forYou} /> : null}
      {when ? <span aria-hidden>·</span> : null}
      {when ? <span>{when}</span> : null}
      {f.cardType ? (
        <>
          <span aria-hidden>·</span>
          <span
            data-inbox-card-type={f.cardType.type}
            className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-1.5 py-0.5 text-xs font-medium text-slate-600 dark:bg-slate-700/60 dark:text-slate-300 [&_svg]:size-3"
          >
            <span aria-hidden className="inline-flex">
              <CardGlyph type={f.cardType.type} />
            </span>
            {f.cardType.label}
          </span>
          <CardStatusChip column={f.column} />
        </>
      ) : null}
    </p>
  );
}

const siteKindLower = (e: InboxEntry) => kindWords(e.row.app).lowerOne;

/** An update's byline: who changed the page and how many changes it folds ("Priya and 2 others changed this page ·
 *  4 changes"); a review that came due, which nobody did, says so. `by` is the person the row names (never the
 *  reader), counted once among the others. */
export function updateSentence(
  u: Pick<InboxUpdate, 'actorCount' | 'count' | 'kinds' | 'actors'>,
  by: string | null,
  who: string,
): string {
  const changes = u.count > 1 ? ` · ${u.count} changes` : '';
  if (!by) {
    return u.kinds.length === 1 && u.kinds[0] === 'review_due'
      ? 'Its review came due'
      : `This page changed${changes}`;
  }
  const others = Math.max(0, u.actorCount - 1);
  const people = others === 0 ? who : `${who} and ${others} ${others === 1 ? 'other' : 'others'}`;
  return `${people} changed this page${changes}`;
}

/** Each kind of an update, in plain words, as its pane lists them. */
export function updateLines(u: Pick<InboxUpdate, 'kinds' | 'actors'>, viewerId: string | null) {
  const decider = firstName(u.actors.find((a) => a.id !== viewerId)?.name) ?? 'a teammate';
  const words: Record<UpdateKind, string> = {
    saved: 'Edited and saved',
    review_due: 'Its verification lapsed: it is due for review',
    approved: `Approved by ${decider}`,
    rejected: `Rejected by ${decider}`,
    moved: 'Moved to another place in the tree',
    deleted: 'Deleted: it is in the knowledgebase’s Trash',
  };
  return u.kinds.map((kind) => ({ kind, text: words[kind] }));
}

const SECTION_LABEL =
  'text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400';

export function Body({
  entry,
  facts: f,
  comments,
  sent,
  viewerId = null,
}: {
  entry: InboxEntry;
  facts: EntryFacts;
  comments: InboxComment[] | null | undefined;
  sent: InboxComment[];
  viewerId?: string | null;
}) {
  switch (entry.kind) {
    case 'Thread':
    case 'CardThread': {
      const r = entry.row;
      const read = comments && comments.length ? comments : null;
      // The latest comment as the row holds it, by whoever wrote it (on a mention, not who mentioned the reader).
      const latest = f.latest;
      const shown: InboxComment[] = read ?? [
        {
          id: 'latest',
          ...(r.latestAgent ? { ai: true, agent: r.latestAgent } : {}),
          authorName: latest?.mine ? null : (latest?.person.name ?? null),
          authorColor: r.latestAuthorColor || undefined,
          authorId: latest?.mine ? null : (latest?.person.id ?? null),
          mine: latest?.mine ?? false,
          text: asKept(r.latestText),
          at: r.latestAt,
        },
      ];
      const earlier = read ? 0 : Math.max(0, r.commentCount - 1);
      // Replies sent from here that the thread's read does not hold yet (none read, or read before the app had
      // them): shown and counted at once, so a reply never disappears or the count drops back.
      const unread = read ? sentMissingFrom(read, sent) : sent;
      const count = (read ? Math.max(read.length, r.commentCount) : r.commentCount) + unread.length;
      return (
        <div className="flex flex-col gap-3" data-inbox-thread="">
          <h3 className={SECTION_LABEL} data-inbox-thread-count={count}>
            Thread · {count} {count === 1 ? 'comment' : 'comments'}
          </h3>
          {earlier > 0 ? (
            <p className="flex items-center gap-2 text-sm text-slate-500 dark:text-slate-400">
              <CommentIcon size={14} />
              {earlier} earlier {earlier === 1 ? 'comment' : 'comments'}, in{' '}
              {siteOf(entry.row.app).name}
            </p>
          ) : null}
          <ol className="flex flex-col gap-3">
            {/* A read is keyed past every reply sent from here (threadBump); one it still lacks stays below it. */}
            {[...shown, ...unread].map((c) => (
              <Comment key={c.id} c={c} />
            ))}
          </ol>
        </div>
      );
    }
    case 'Action':
    case 'Card': {
      const r = entry.row;
      return (
        <div className="flex flex-col gap-2">
          {r.description ? (
            <>
              <h3 className={SECTION_LABEL}>Note</h3>
              <p className="whitespace-pre-line text-sm leading-6 text-slate-700 dark:text-slate-200">
                {r.description}
              </p>
            </>
          ) : null}
        </div>
      );
    }
    case 'AccessRequest': {
      const r = entry.row;
      const name = firstName(r.requesterName) ?? 'them';
      return (
        <div className="flex flex-col gap-3" data-inbox-access="">
          {r.note?.trim() ? (
            <>
              <h3 className={SECTION_LABEL}>Note</h3>
              <blockquote
                data-inbox-access-note=""
                className="m-0 whitespace-pre-line break-words border-l-2 border-slate-300 pl-3 text-sm leading-6 text-slate-700 dark:border-slate-600 dark:text-slate-200"
              >
                {r.note.trim()}
              </blockquote>
            </>
          ) : (
            <p className="text-sm text-slate-500 dark:text-slate-400">They left no note.</p>
          )}
          <p className="text-xs leading-5 text-slate-500 dark:text-slate-400">
            Sharing makes a pass for {name} in Share. Delete it there to take the access away.
            Declining tells them nothing.
          </p>
        </div>
      );
    }
    case 'Update': {
      const lines = updateLines(entry.row, viewerId);
      return (
        <div className="flex flex-col gap-2" data-inbox-update="">
          <h3 className={SECTION_LABEL}>What changed</h3>
          <ul className="flex flex-col gap-1.5">
            {lines.map((line) => (
              <li
                key={line.kind}
                data-inbox-update-kind={line.kind}
                className="flex items-start gap-2 text-sm leading-6 text-slate-700 dark:text-slate-200"
              >
                <span
                  aria-hidden
                  className="mt-[0.6875rem] size-1.5 shrink-0 rounded-full bg-slate-400 dark:bg-slate-500"
                />
                {line.text}
              </li>
            ))}
          </ul>
          <p className="text-xs leading-5 text-slate-500 dark:text-slate-400">
            You watch this page. Unwatch it from the page to stop hearing about it.
          </p>
        </div>
      );
    }
    case 'Suggestion':
      return (
        <Suspense fallback={null}>
          <SuggestionBody entry={entry} />
        </Suspense>
      );
    case 'CallInvite':
      return <CallInviteBody entry={entry} />;
    case 'CardNotice': {
      const r = entry.row;
      return (
        <p data-inbox-card-move="" className="text-sm leading-6 text-slate-700 dark:text-slate-200">
          {movedSentence(r)}
        </p>
      );
    }
    case 'Course': {
      // The course as it asks the reader (one-explorer-contracts.md "Inbox", "Courses"): when it is due, and how far
      // they are; Start Course or Continue is the pane's open link (InboxReader).
      const r = entry.row;
      return (
        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-sm" data-inbox-course="">
          <dt className="text-slate-500 dark:text-slate-400">Due</dt>
          <dd className="m-0 text-slate-700 dark:text-slate-200" data-inbox-course-due="">
            {r.dueAt !== undefined ? MEDIUM_DATE.format(r.dueAt) : 'No due date'}
          </dd>
          <dt className="text-slate-500 dark:text-slate-400">Progress</dt>
          <dd className="m-0 text-slate-700 dark:text-slate-200" data-inbox-course-progress="">
            {r.done > 0
              ? `${r.done} of ${r.steps} ${r.steps === 1 ? 'page' : 'pages'} done`
              : `Not started · ${r.steps} ${r.steps === 1 ? 'page' : 'pages'}`}
          </dd>
          <dt className="text-slate-500 dark:text-slate-400">In</dt>
          <dd className="m-0 text-slate-700 dark:text-slate-200">{f.item}</dd>
        </dl>
      );
    }
    case 'SignOff': {
      // A sign-off waiting on the reader (one-explorer-contracts.md "Inbox", "Sign-offs"): what they confirm and the
      // course; Open Request is the pane's open link (InboxReader), where Signed Off and Decline are.
      const r = entry.row;
      return (
        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-sm" data-inbox-sign-off="">
          <dt className="text-slate-500 dark:text-slate-400">You confirm</dt>
          <dd className="m-0 text-slate-700 dark:text-slate-200" data-inbox-sign-off-what="">
            {r.what}
          </dd>
          <dt className="text-slate-500 dark:text-slate-400">Course</dt>
          <dd className="m-0 text-slate-700 dark:text-slate-200">{r.courseTitle}</dd>
          <dt className="text-slate-500 dark:text-slate-400">In</dt>
          <dd className="m-0 text-slate-700 dark:text-slate-200">{f.item}</dd>
        </dl>
      );
    }
    case 'AutomationNotice':
      return (
        <div className="flex flex-col gap-2" data-inbox-notice="">
          <p className="whitespace-pre-wrap text-sm leading-6 text-slate-700 dark:text-slate-200">
            {entry.row.text}
          </p>
          <p className="text-xs leading-5 text-slate-500 dark:text-slate-400">
            Sent by the rule {entry.row.rule ? `“${entry.row.rule}”` : 'an automation'} on {f.item}.
            Its automations are in the item’s Tools.
          </p>
        </div>
      );
    case 'FormResponses': {
      const r = entry.row;
      return (
        <p className="text-sm leading-6 text-slate-700 dark:text-slate-200">
          {r.unseen} {r.unseen === 1 ? 'response' : 'responses'} to {r.heading || 'this form'} you
          haven’t seen. {r.boardTabId ? 'They land on its board.' : 'They’re on the form.'}
        </p>
      );
    }
  }
}

/** The replies sent from here that a read of the thread lacks: each matched against one of the reader's own comments
 *  in the read with the same text, once, so two identical replies need two in the read. */
export function sentMissingFrom(
  read: readonly InboxComment[],
  sent: InboxComment[],
): InboxComment[] {
  if (sent.length === 0) return sent;
  const held = new Map<string, number>();
  for (const c of read) if (c.mine) held.set(c.text, (held.get(c.text) ?? 0) + 1);
  return sent.filter((c) => {
    const n = held.get(c.text) ?? 0;
    if (n === 0) return true;
    held.set(c.text, n - 1);
    return false;
  });
}

function Comment({ c }: { c: InboxComment }) {
  const now = useNow();
  // An agent's comment is its assistant's, marked AI, never its person's (inbox-reading.md "AI comments").
  const name = commentSigner(
    { agent: c.ai ? c.agent || 'AI' : null, mine: c.mine, name: c.authorName },
    'A teammate',
  );
  return (
    <li className="flex gap-3" data-inbox-comment={c.ai ? 'ai' : 'person'}>
      <Lead
        person={
          c.ai
            ? null
            : {
                id: c.mine ? null : c.authorId,
                name: c.mine ? null : c.authorName,
                color: c.authorColor,
                picture: c.mine ? null : c.authorPicture,
              }
        }
        agent={c.ai}
        compact
      />
      <div className="min-w-0 flex-1">
        <p className="flex flex-wrap items-center gap-x-1.5 text-[13px]">
          <span className="font-semibold text-slate-900 dark:text-slate-50">{name}</span>
          {c.ai ? <AiChip forYou={Boolean(c.mine)} /> : null}
          {c.ai && !c.mine && c.authorName ? (
            <span className="text-slate-500 dark:text-slate-400">for {c.authorName}</span>
          ) : null}
          {c.needsResponse ? <AsksForResponse data-inbox-asks="" /> : null}
          {now && c.at ? (
            <span className="text-slate-500 dark:text-slate-400">{relativeSince(c.at, now)}</span>
          ) : null}
        </p>
        <p className="whitespace-pre-line break-words text-sm leading-6 text-slate-700 dark:text-slate-200">
          <LinkedText text={c.text} />
        </p>
      </div>
    </li>
  );
}

/** A moved card's line, by its states' names: "Moved from Under Review to Doing.", or "This card moved." where the
 *  notice names neither (one from before names; never a state's id). */
export function movedSentence(n: Parameters<typeof movedNames>[0]): string {
  const { from, to } = movedNames(n);
  if (from && to) return `Moved from ${from} to ${to}.`;
  if (to) return `Moved to ${to}.`;
  if (from) return `Moved from ${from}.`;
  return 'This card moved.';
}
