'use client';

// The idea view (docs/specs/026-plan/public-roadmap.md "The idea view"): one card opened over the page, its column as a
// pill in its colour, its number, title, chips and dates, its whole description (read when the view opens; the page
// holds only summaries), a large vote, Copy Link, and Previous and Next through the cards in the page's order (the
// arrow keys too). It draws at once from the page's card and fills in the description when it lands.
import { useEffect, useId, useState } from 'react';
import type { PublicRoadmapCard } from '@liveplanner/api-schema';
import type { FormLook } from '@liveplanner/project';
import { HeaderCloseWell, Tooltip, useCopiedFlash } from '@liveworkspace/ui';
import { HelpArticleLink } from '@/components/primitives/HelpArticleLink';
import { loadRoadmapCard } from '@/lib/api/roadmaps-public';
import { CardChips, CardDates, cardNumber } from './RoadmapCard';
import { RoadmapDialogShell } from './RoadmapDialogShell';
import { Dot, Glyph, QUIET_BUTTON, dotColor } from './roadmap-ui';
import { VoteButton } from './VoteButton';

type Where = { planId: string; code: string; browser: string };

type Full = { id: string; description: string | null } | { id: string; failed: true };

const STEP =
  'inline-flex size-9 cursor-pointer items-center justify-center rounded-full text-slate-600 transition-colors hover:bg-slate-900/[0.06] hover:text-slate-900 disabled:cursor-default disabled:opacity-35 disabled:hover:bg-transparent dark:text-slate-300 dark:hover:bg-white/10 dark:hover:text-white';

export function IdeaDialog({
  look,
  where,
  card,
  column,
  position,
  voting,
  pending,
  onVote,
  onStep,
  onClose,
}: {
  look: FormLook;
  where: Where;
  card: PublicRoadmapCard;
  column: { name: string; color: string | null };
  // Where the card is in the page's order, for "3 of 9" and the steps.
  position: { at: number; of: number };
  voting: boolean;
  pending: boolean;
  onVote: (up: boolean) => void;
  onStep: (by: -1 | 1) => void;
  onClose: () => void;
}) {
  const titleId = useId();
  const [full, setFull] = useState<Full | null>(null);
  const { copied, flash } = useCopiedFlash();

  // The whole description, once per card opened; the summary shows meanwhile.
  useEffect(() => {
    if (!card.more) return;
    let live = true;
    void loadRoadmapCard(where.planId, where.code, card.id, where.browser).then((r) => {
      if (!live) return;
      setFull(
        r.kind === 'ok'
          ? { id: card.id, description: r.view.card.description ?? null }
          : { id: card.id, failed: true },
      );
    });
    return () => {
      live = false;
    };
  }, [card.id, card.more, where.planId, where.code, where.browser]);

  // The arrow keys step, unless the keyboard is in a field.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.altKey || e.metaKey || e.ctrlKey) return;
      const t = e.target as HTMLElement | null;
      if (t?.closest('input, textarea, select, [contenteditable="true"]')) return;
      if (e.key === 'ArrowLeft' && position.at > 0) onStep(-1);
      else if (e.key === 'ArrowRight' && position.at < position.of - 1) onStep(1);
      else return;
      e.preventDefault();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onStep, position.at, position.of]);

  const mine = full?.id === card.id ? full : null;
  const description =
    mine && !('failed' in mine) ? (mine.description ?? card.summary) : card.summary;
  const reading = card.more === true && mine === null;
  const number = cardNumber(card);

  async function copyLink() {
    try {
      const url = new URL(window.location.href);
      url.search = `?idea=${encodeURIComponent(card.id)}`;
      await navigator.clipboard.writeText(url.toString());
      flash();
    } catch {
      // Clipboard refused (an insecure page, a denied permission): the address bar already holds the link.
    }
  }

  return (
    <RoadmapDialogShell look={look} open onClose={onClose} titleId={titleId} size="2xl">
      <div className="flex shrink-0 items-center gap-2 border-b border-slate-200/80 px-4 py-2.5 sm:px-5 dark:border-slate-700/70">
        <span
          className="inline-flex min-w-0 items-center gap-2 rounded-full px-3 py-1 text-[13px] font-semibold text-slate-800 dark:text-slate-100"
          style={{ background: `color-mix(in srgb, ${dotColor(column.color)} 14%, transparent)` }}
        >
          <Dot color={column.color} />
          <span className="text-optical-line truncate">{column.name}</span>
        </span>
        <span className="ml-auto flex items-center gap-0.5">
          <span className="mr-1 hidden text-[12px] tabular-nums text-slate-500 sm:inline dark:text-slate-400">
            {position.at + 1} of {position.of}
          </span>
          <Tooltip label="Previous Idea">
            <button
              type="button"
              aria-label="Previous Idea"
              disabled={position.at === 0}
              onClick={() => onStep(-1)}
              className={STEP}
            >
              <Glyph.prev />
            </button>
          </Tooltip>
          <Tooltip label="Next Idea">
            <button
              type="button"
              aria-label="Next Idea"
              disabled={position.at >= position.of - 1}
              onClick={() => onStep(1)}
              className={STEP}
            >
              <Glyph.next />
            </button>
          </Tooltip>
          <HeaderCloseWell
            help={<HelpArticleLink article="planPublicRoadmap" variant="header" />}
            onClose={onClose}
          />
        </span>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto px-5 pb-6 pt-5 sm:px-7">
        {number ? (
          <p className="text-[13px] font-semibold tabular-nums text-slate-500 dark:text-slate-400">
            {number}
          </p>
        ) : null}
        <h2
          id={titleId}
          className="mt-1 text-[24px] font-bold leading-tight tracking-tight text-slate-900 [overflow-wrap:anywhere] dark:text-slate-50"
        >
          {card.title}
        </h2>
        <CardChips card={card} className="mt-3" />
        <CardDates card={card} className="mt-3" />
        {description ? (
          <div className="mt-5 whitespace-pre-line text-[15px] leading-relaxed text-slate-700 [overflow-wrap:anywhere] dark:text-slate-200">
            {description}
            {reading ? (
              <span
                className="mt-2 block text-[13px] text-slate-500 dark:text-slate-400"
                role="status"
              >
                Loading the rest…
              </span>
            ) : null}
            {mine && 'failed' in mine ? (
              <span className="mt-2 block text-[13px] text-slate-500" role="status">
                Couldn’t load the rest of this idea.
              </span>
            ) : null}
          </div>
        ) : (
          <p className="mt-5 text-[14px] text-slate-500 dark:text-slate-400">
            The team hasn’t written more about this idea.
          </p>
        )}
      </div>
      <div className="flex shrink-0 flex-wrap items-center gap-2 border-t border-slate-200/80 bg-slate-50/80 px-5 py-3 dark:border-slate-700/70 dark:bg-slate-950/40">
        {voting ? (
          <VoteButton
            size="large"
            title={card.title}
            votes={card.votes ?? 0}
            voted={card.voted === true}
            pending={pending}
            onVote={onVote}
          />
        ) : null}
        <button
          type="button"
          onClick={() => void copyLink()}
          className={`ml-auto h-11 px-4 text-[14px] ${QUIET_BUTTON}`}
        >
          {copied ? <Glyph.check /> : <Glyph.link />}
          {copied ? 'Copied' : 'Copy Link'}
        </button>
      </div>
    </RoadmapDialogShell>
  );
}
