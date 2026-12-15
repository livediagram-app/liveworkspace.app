'use client';

// The Details column's parts every layout shares (docs/specs/026-plan/plan-board.md "The card layouts"): its pull
// requests as small cards with a checks bar, its check runs (else suites) counted and the failing ones named, who
// approved and who requested changes, opener and requested reviewers (a merged or closed one folded to one line), its
// files as chips, who
// made and changed it with the vote button, and the Blocked chip. Each draws nothing when the card has none.
import {
  itemAttachments,
  pullRequestText,
  pullRequestUrl,
  readSentFrom,
  SENT_FROM_FIELD,
  voteTotalOf,
  type Item,
  type ItemTypeDef,
  type PullRequestStatus,
  type PullRequestSuiteCounts,
} from '@liveplanner/items';
import { itemVoteKey } from '@liveplanner/project';
import { Tooltip, lucideGlyph } from '@liveplanner/ui';
import {
  lucideChevronUp,
  lucideCircleAlert,
  lucideCircleCheck,
  lucideExternalLink,
  lucideFileText,
  lucideGitMerge,
  lucideGitPullRequest,
  lucideImage,
  lucideLink,
  lucideTriangleAlert,
} from '@liveworkspace/icons/lucide';
import { relativeSince } from '@liveplanner/ui';
import { useCardVote } from '../CardVoteContext';
import { githubHref } from '../PullRequestField';
import { useCardPullRequests } from '../pull-request-store';
import { PullRequestChip } from '../PullRequestPill';

const PrIcon = lucideGlyph(lucideGitPullRequest, 14);
const MergedIcon = lucideGlyph(lucideGitMerge, 14);
const OpenIcon = lucideGlyph(lucideExternalLink, 13);
const FileIcon = lucideGlyph(lucideFileText, 13);
const PictureIcon = lucideGlyph(lucideImage, 13);
const LinkIcon = lucideGlyph(lucideLink, 13);
const UpIcon = lucideGlyph(lucideChevronUp, 16);
const BlockedIcon = lucideGlyph(lucideTriangleAlert, 13);
const ApprovedIcon = lucideGlyph(lucideCircleCheck, 13);
const ChangesIcon = lucideGlyph(lucideCircleAlert, 13);

const SECTION = 'mt-3 border-t border-slate-200/70 pt-3 dark:border-slate-700/60';
const HEADING = 'mb-1.5 text-[12px] font-medium text-slate-500 dark:text-slate-400';

// The checks bar: its colour and words by what GitHub last said. With the check runs (else the suites) counted, the
// bar is one segment per result, passing then running then failing, and its words count them; else the bar is whole.
const CHECKS: Record<string, { bar: string; words: string }> = {
  passing: { bar: 'bg-emerald-500', words: 'Checks passing' },
  failing: { bar: 'bg-rose-500', words: 'Checks failing' },
  running: {
    bar: 'bg-amber-400 animate-pulse motion-reduce:animate-none',
    words: 'Checks running',
  },
};
const SEGMENTS = ['passing', 'running', 'failing'] as const;

/** What the bar counts: the check runs once any reported (Work Tracker 1844), else the suites. */
const countsOf = (
  status: Pick<PullRequestStatus, 'suites' | 'runs'>,
): PullRequestSuiteCounts | undefined => status.runs ?? status.suites;

const totalOf = (c: PullRequestSuiteCounts | undefined): number =>
  c ? c.passing + c.failing + c.running : 0;

/** The checks bar's words: the runs (else suites) counted when kept ("2 of 3 checks passing, 1 running"), else the
 *  fold. */
export function checksWords(
  status: Pick<PullRequestStatus, 'checks' | 'suites' | 'runs'>,
): string | null {
  if (!status.checks) return null;
  const s = countsOf(status);
  const total = totalOf(s);
  if (!s || total === 0) return CHECKS[status.checks]!.words;
  const parts = [`${s.passing} of ${total} ${total === 1 ? 'check' : 'checks'} passing`];
  if (s.running) parts.push(`${s.running} running`);
  if (s.failing) parts.push(`${s.failing} failing`);
  return parts.join(', ');
}

// Two names, then how many more.
const namesWords = (names: readonly string[]): string =>
  `${names.slice(0, 2).join(', ')}${names.length > 2 ? ` +${names.length - 2}` : ''}`;

/** The failing runs named ("Failing: e2e, lint"), or null for none. */
export function failingRunsWords(status: Pick<PullRequestStatus, 'failingRuns'>): string | null {
  const f = status.failingRuns ?? [];
  return f.length ? `Failing: ${f.join(', ')}` : null;
}

/** Who opened it and who a review is still requested from, leaving out whoever already gave a verdict, in words, or
 *  null when neither is kept. */
export function pullRequestPeopleWords(
  status: Pick<PullRequestStatus, 'author' | 'reviewers' | 'approvedBy' | 'changesRequestedBy'>,
): string | null {
  const parts: string[] = [];
  if (status.author) parts.push(`Opened by ${status.author}`);
  const reviewed = new Set([...(status.approvedBy ?? []), ...(status.changesRequestedBy ?? [])]);
  const r = (status.reviewers ?? []).filter((login) => !reviewed.has(login));
  if (r.length) parts.push(`Review requested from ${namesWords(r)}`);
  return parts.length ? parts.join(' · ') : null;
}

/** Its reviews given: who approved (a circle-check) and who requested changes (a circle-alert), each with up to two
 *  names; nothing before the App hears reviews, or when none was given. */
export function ReviewMarks({
  status,
}: {
  status: Pick<PullRequestStatus, 'approvedBy' | 'changesRequestedBy'>;
}) {
  const approved = status.approvedBy ?? [];
  const changes = status.changesRequestedBy ?? [];
  if (approved.length === 0 && changes.length === 0) return null;
  return (
    <ul
      data-pull-request-reviews=""
      aria-label="Reviews"
      className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-600 dark:text-slate-300"
    >
      {approved.length ? (
        <li data-review="approved" className="flex min-w-0 items-start gap-1">
          <span className="flex h-[1lh] shrink-0 items-center text-emerald-600 dark:text-emerald-400">
            <ApprovedIcon aria-hidden />
          </span>
          <span className="min-w-0 text-optical-line [overflow-wrap:anywhere]">
            Approved by {namesWords(approved)}
          </span>
        </li>
      ) : null}
      {changes.length ? (
        <li data-review="changes_requested" className="flex min-w-0 items-start gap-1">
          <span className="flex h-[1lh] shrink-0 items-center text-rose-600 dark:text-rose-400">
            <ChangesIcon aria-hidden />
          </span>
          <span className="min-w-0 text-optical-line [overflow-wrap:anywhere]">
            Changes requested by {namesWords(changes)}
          </span>
        </li>
      ) : null}
    </ul>
  );
}

/** The card's pull requests no field holds, each a small card; a merged or closed one folds to one line. */
export function PullRequestCards({
  item,
  type,
  now,
}: {
  item: Item;
  type: ItemTypeDef;
  now: number;
}) {
  const prs = useCardPullRequests(item, type).filter((p) => !p.field && p.status);
  if (prs.length === 0) return null;
  return (
    <section data-card-pull-requests="" aria-label="Pull Requests" className={SECTION}>
      <h4 className={HEADING}>Pull Requests</h4>
      <ul className="flex flex-col gap-2">
        {prs.map(({ ref, status }) => (
          <PullRequestCard
            key={pullRequestText(ref)}
            name={pullRequestText(ref)}
            href={githubHref(pullRequestUrl(ref)) ?? null}
            status={status!}
            now={now}
          />
        ))}
      </ul>
    </section>
  );
}

function PullRequestCard({
  name,
  href,
  status,
  now,
}: {
  name: string;
  href: string | null;
  status: PullRequestStatus;
  now: number;
}) {
  const link = href ? (
    <Tooltip label="Open on GitHub">
      <a
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={`Open ${name} on GitHub (opens in a new tab)`}
        className="flex size-7 shrink-0 cursor-pointer items-center justify-center rounded-md text-brand-700 transition hover:bg-brand-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 dark:text-brand-300 dark:hover:bg-brand-500/10"
      >
        <OpenIcon />
      </a>
    </Tooltip>
  ) : null;
  if (status.state === 'merged' || status.state === 'closed')
    return (
      <li data-pull-request-card="folded" className="flex min-w-0 items-center gap-2 text-[12px]">
        <span
          className={
            status.state === 'merged' ? 'text-violet-600 dark:text-violet-300' : 'text-slate-400'
          }
        >
          <MergedIcon aria-hidden />
        </span>
        <PullRequestName name={name} />
        <span className="min-w-0 flex-1 truncate text-slate-500 dark:text-slate-400">
          {status.state === 'merged' ? 'Merged' : 'Closed'} {relativeSince(status.updatedAt, now)}
        </span>
        {link}
      </li>
    );
  const checks = status.checks ? CHECKS[status.checks] : undefined;
  const people = pullRequestPeopleWords(status);
  const counts = countsOf(status);
  const failing = failingRunsWords(status);
  return (
    <li
      data-pull-request-card=""
      className="flex min-w-0 flex-col gap-2 rounded-lg border border-slate-200 bg-white p-2.5 dark:border-slate-700 dark:bg-slate-900"
    >
      {/* In a narrow column the chip wraps under the name; the link stays on the first line. */}
      <div className="flex min-w-0 items-start gap-1.5">
        <div className="flex min-h-7 min-w-0 flex-1 flex-wrap items-center gap-x-1.5 gap-y-1">
          <span className="text-emerald-600 dark:text-emerald-400">
            <PrIcon aria-hidden />
          </span>
          <PullRequestName name={name} />
          <PullRequestChip status={status} />
        </div>
        {link}
      </div>
      {status.title ? (
        <p className="line-clamp-2 text-[12px] text-slate-600 [overflow-wrap:anywhere] dark:text-slate-300">
          {status.title}
        </p>
      ) : null}
      {checks ? (
        <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
          <span
            aria-hidden
            className="flex h-1.5 min-w-12 flex-1 gap-px overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800"
          >
            {counts && totalOf(counts) > 0 ? (
              SEGMENTS.filter((k) => counts[k] > 0).map((k) => (
                <span
                  key={k}
                  data-checks-segment={k}
                  style={{ flexGrow: counts[k] }}
                  className={`block h-full basis-0 ${CHECKS[k]!.bar}`}
                />
              ))
            ) : (
              <span className={`block h-full w-full rounded-full ${checks.bar}`} />
            )}
          </span>
          <span className="min-w-0 text-[11px] text-slate-500 dark:text-slate-400">
            {checksWords(status)}
          </span>
        </div>
      ) : null}
      {checks && failing ? (
        <p
          data-pull-request-failing=""
          className="-mt-1 line-clamp-2 text-[11px] text-rose-700 [overflow-wrap:anywhere] dark:text-rose-300"
        >
          {failing}
        </p>
      ) : null}
      <ReviewMarks status={status} />
      {people ? (
        <p
          data-pull-request-people=""
          className="line-clamp-2 text-[11px] text-slate-500 [overflow-wrap:anywhere] dark:text-slate-400"
        >
          {people}
        </p>
      ) : null}
    </li>
  );
}

/** "owner/repo#42" with the repository cut first, so a narrow column still shows the number. */
export function PullRequestName({ name }: { name: string }) {
  const at = name.lastIndexOf('#');
  const repo = at > 0 ? name.slice(0, at) : '';
  const number = at > 0 ? name.slice(at) : name;
  return (
    <span
      data-pull-request-name=""
      className="flex min-w-0 text-[13px] font-medium text-slate-900 dark:text-slate-50"
    >
      {repo ? <span className="min-w-0 truncate">{repo}</span> : null}
      <span className="shrink-0">{number}</span>
    </span>
  );
}

export type FileChip = {
  key: string;
  name: string;
  kind: 'picture' | 'file' | 'link';
  href?: string;
};

/** The card's files as chips: its attachments, its Link fields' addresses and where Send to Plan sent it from. */
export function fileChipsOf(item: Item, type: ItemTypeDef): FileChip[] {
  const out: FileChip[] = itemAttachments(item).map((a) => ({
    key: a.id,
    name: a.name,
    kind: a.type.startsWith('image/') ? 'picture' : 'file',
  }));
  for (const f of type.custom ?? []) {
    const v = item.fields[f.id];
    if (f.kind === 'link' && typeof v === 'string' && /^https?:\/\//.test(v))
      out.push({ key: f.id, name: f.label, kind: 'link', href: v });
  }
  const sent = readSentFrom(item.fields[SENT_FROM_FIELD]);
  if (sent)
    out.push({ key: 'sent-from', name: sent.title || sent.app, kind: 'link', href: sent.link });
  return out;
}

/** The chips; a chip with an address opens it in a new browser tab, an attachment shows where the card keeps it. */
export function FileChips({
  chips,
  onAttachments,
}: {
  chips: readonly FileChip[];
  onAttachments?: () => void;
}) {
  if (chips.length === 0) return null;
  const chip =
    'inline-flex h-7 min-w-0 max-w-[12rem] items-center gap-1.5 rounded-full border border-slate-200 bg-white px-2.5 text-[12px] font-medium text-slate-700 transition dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200';
  const active =
    'cursor-pointer hover:border-slate-300 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 active:scale-[0.97] motion-reduce:active:scale-100 dark:hover:border-slate-600 dark:hover:bg-slate-800';
  return (
    <section data-card-files="" aria-label="Files" className={SECTION}>
      <h4 className={HEADING}>Files</h4>
      <ul className="flex flex-wrap gap-1.5">
        {chips.map((c) => {
          const glyph =
            c.kind === 'picture' ? (
              <PictureIcon aria-hidden />
            ) : c.kind === 'link' ? (
              <LinkIcon aria-hidden />
            ) : (
              <FileIcon aria-hidden />
            );
          const body = (
            <>
              <span className="shrink-0 text-slate-500 dark:text-slate-400">{glyph}</span>
              <span className="min-w-0 truncate">{c.name}</span>
            </>
          );
          return (
            <li key={c.key} className="min-w-0">
              {c.href ? (
                <a
                  href={c.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={`${chip} ${active}`}
                >
                  {body}
                </a>
              ) : onAttachments ? (
                <button type="button" onClick={onAttachments} className={`${chip} ${active}`}>
                  {body}
                </button>
              ) : (
                <span className={chip}>{body}</span>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/** The vote button: during a session vote on this tab it casts (and takes back) a dot; else the votes it holds. */
export function VoteButton({ item, offersVotes }: { item: Item; offersVotes: boolean }) {
  const cardVote = useCardVote();
  const key = itemVoteKey(item.id);
  const live = cardVote?.vote.active && cardVote.selfId && cardVote.onCast ? cardVote : null;
  if (live) {
    const dots = live.vote.votes[key] ?? [];
    const mine = dots.filter((id) => id === live.selfId).length;
    const shown = live.vote.hideCounts && !live.vote.revealed ? mine : dots.length;
    return (
      <button
        type="button"
        aria-pressed={mine > 0}
        aria-label={
          mine > 0 ? `Take back your vote, ${shown} votes` : `Vote for this card, ${shown} votes`
        }
        onClick={() => (mine > 0 ? live.onRetract?.(key) : live.onCast?.(key))}
        className={`flex size-[42px] shrink-0 cursor-pointer flex-col items-center justify-center rounded-xl border text-[12px] font-semibold tabular-nums transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 active:scale-[0.96] motion-reduce:active:scale-100 ${mine > 0 ? 'border-brand-500 bg-brand-50 text-brand-700 dark:border-brand-400 dark:bg-brand-500/15 dark:text-brand-200' : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:border-slate-600'}`}
      >
        <UpIcon aria-hidden />
        <span className="-mt-1">{shown}</span>
      </button>
    );
  }
  const total = voteTotalOf(item.fields['votes']);
  if (!offersVotes || total === 0) return null;
  return (
    <span
      role="img"
      aria-label={`${total} ${total === 1 ? 'vote' : 'votes'}`}
      className="flex size-[42px] shrink-0 flex-col items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-[12px] font-semibold tabular-nums text-slate-600 dark:border-slate-700 dark:bg-slate-800/60 dark:text-slate-300"
    >
      <UpIcon aria-hidden />
      <span className="-mt-1">{total}</span>
    </span>
  );
}

/** Whether the vote button shows: a session vote this person can cast in, or votes the card holds. */
function showsVote(
  cardVote: ReturnType<typeof useCardVote>,
  item: Item,
  offersVotes: boolean,
): boolean {
  if (cardVote?.vote.active && cardVote.selfId && cardVote.onCast) return true;
  return offersVotes && voteTotalOf(item.fields['votes']) > 0;
}

/** Who made it and who changed it (the footer's lines), with the vote button beside them when it shows. */
export function MadeChanged({
  meta,
  item,
  offersVotes,
}: {
  meta: React.ReactNode;
  item: Item;
  offersVotes: boolean;
}) {
  const cardVote = useCardVote();
  if (!showsVote(cardVote, item, offersVotes)) return <>{meta}</>;
  return (
    <div data-made-changed="" className="mt-auto flex shrink-0 items-end gap-3">
      <div className="min-w-0 flex-1">{meta}</div>
      <div className="pb-1">
        <VoteButton item={item} offersVotes={offersVotes} />
      </div>
    </div>
  );
}

/** "Blocked by WI-131": a chip for each open blocker, a click opening it. */
export function BlockedChips({
  blockers,
  onOpen,
}: {
  blockers: readonly { itemId: string; text: string }[];
  onOpen: (itemId: string) => void;
}) {
  if (blockers.length === 0) return null;
  const first = blockers[0]!;
  return (
    <Tooltip label={blockers.map((b) => b.text).join(', ')}>
      <button
        type="button"
        data-blocked-chip=""
        onClick={() => onOpen(first.itemId)}
        className="flex h-7 max-w-[14rem] shrink-0 cursor-pointer items-center gap-1.5 rounded-full bg-orange-50 px-2.5 text-[12px] font-semibold text-orange-800 ring-1 ring-inset ring-orange-200 transition hover:bg-orange-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-400 active:scale-[0.97] motion-reduce:active:scale-100 dark:bg-orange-500/10 dark:text-orange-200 dark:ring-orange-500/30 dark:hover:bg-orange-500/20"
      >
        <BlockedIcon aria-hidden />
        <span className="min-w-0 truncate text-optical-line">
          Blocked by {first.text.split(' ')[0]}
          {blockers.length > 1 ? ` +${blockers.length - 1}` : ''}
        </span>
      </button>
    </Tooltip>
  );
}
