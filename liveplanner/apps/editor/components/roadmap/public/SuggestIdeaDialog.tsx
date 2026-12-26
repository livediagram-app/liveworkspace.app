'use client';

// Suggest an Idea on the page (docs/specs/026-plan/public-roadmap.md "Suggest an Idea on the page"): a title and
// details, the shown cards that sound alike ("Already on the roadmap?", each with its vote, so a visitor votes rather
// than sending it again), then Send Idea. Sent, it thanks the visitor and says what happens next; refused, it says
// why and keeps what was typed.
import { useId, useMemo, useState } from 'react';
import {
  ROADMAP_IDEA_DETAILS_MAX,
  ROADMAP_IDEA_TITLE_MAX,
  ROADMAP_IDEA_TITLE_MIN,
  type PublicRoadmapColumn,
  type RoadmapIdeaResponse,
} from '@liveplanner/api-schema';
import type { FormLook } from '@liveplanner/project';
import { Callout } from '@liveworkspace/ui/callout';
import { cutText } from '@liveworkspace/model-core/text-cut';
import { sendRoadmapIdea, type IdeaResult } from '@/lib/api/roadmaps-public';
import { RoadmapDialogHeader, RoadmapDialogShell } from './RoadmapDialogShell';
import { similarCards } from './roadmap-view-state';
import { ACCENT_BUTTON, Glyph, QUIET_BUTTON } from './roadmap-ui';
import { VoteButton } from './VoteButton';

const REFUSALS: Record<Exclude<IdeaResult['kind'], 'ok'>, string> = {
  invalid: 'Please give your idea a title.',
  limit: 'Too many ideas from you just now. Try again in a while.',
  busy: 'This roadmap has had a lot of ideas this hour. Try again later.',
  closed: 'This roadmap isn’t taking ideas right now.',
  failed: 'We couldn’t send your idea. Check your connection and try again.',
};

const FIELD =
  'form-box form-ink w-full rounded-lg border border-slate-300 bg-white px-3 text-[15px] text-slate-900 outline-none transition-shadow placeholder:text-slate-400 focus:border-[var(--form-accent)] focus:ring-2 focus:ring-[color-mix(in_srgb,var(--form-accent)_35%,transparent)] dark:border-slate-600 dark:bg-slate-950 dark:text-slate-100';

function Count({ n, max }: { n: number; max: number }) {
  return (
    <span
      className={`text-[12px] tabular-nums ${n > max * 0.9 ? 'text-amber-600 dark:text-amber-400' : 'text-slate-500 dark:text-slate-400'}`}
    >
      {n}/{max}
    </span>
  );
}

export function SuggestIdeaDialog({
  look,
  where,
  roadmapTitle,
  columns,
  voting,
  pending,
  onVote,
  onSent,
  onOpenIdea,
  onClose,
}: {
  look: FormLook;
  where: { planId: string; code: string; browser: string };
  roadmapTitle: string;
  columns: readonly PublicRoadmapColumn[];
  voting: boolean;
  pending: ReadonlySet<string>;
  onVote: (cardId: string, up: boolean) => void;
  // The idea was made: the page reads the roadmap and Your Ideas again.
  onSent: (idea: RoadmapIdeaResponse) => void;
  onOpenIdea: (cardId: string) => void;
  onClose: () => void;
}) {
  const titleId = useId();
  const nameId = useId();
  const detailsId = useId();
  const [title, setTitle] = useState('');
  const [details, setDetails] = useState('');
  const [sending, setSending] = useState(false);
  const [refusal, setRefusal] = useState<string | null>(null);
  const [sent, setSent] = useState<RoadmapIdeaResponse | null>(null);

  const trimmed = title.trim();
  const alike = useMemo(
    () => (trimmed.length >= ROADMAP_IDEA_TITLE_MIN ? similarCards(columns, trimmed) : []),
    [columns, trimmed],
  );
  const ready = trimmed.length >= ROADMAP_IDEA_TITLE_MIN && !sending;

  async function send(e: React.FormEvent) {
    e.preventDefault();
    if (!ready) {
      setRefusal(REFUSALS.invalid);
      return;
    }
    setSending(true);
    setRefusal(null);
    const r = await sendRoadmapIdea(where.planId, where.code, {
      title: trimmed,
      details: details.trim(),
      browser: where.browser,
    });
    setSending(false);
    if (r.kind !== 'ok') {
      setRefusal(REFUSALS[r.kind]);
      return;
    }
    setSent(r.idea);
    onSent(r.idea);
  }

  return (
    <RoadmapDialogShell look={look} open onClose={onClose} titleId={titleId}>
      <RoadmapDialogHeader
        titleId={titleId}
        icon={<Glyph.ideaLarge />}
        title={sent ? 'Idea Sent' : 'Suggest an Idea'}
        line={sent ? undefined : `Tell the team behind ${roadmapTitle} what you’d like to see.`}
        onClose={onClose}
      />
      {sent ? (
        <div className="flex flex-col items-center px-6 pb-7 pt-8 text-center" role="status">
          <svg aria-hidden viewBox="0 0 64 64" className="size-16 text-[var(--form-accent)]">
            <circle
              className="form-check-ring"
              cx="32"
              cy="32"
              r="29"
              fill="none"
              stroke="currentColor"
              strokeWidth="3"
            />
            <path
              className="form-check-tick"
              d="M20 33l8 8 16-17"
              fill="none"
              stroke="currentColor"
              strokeWidth="4"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
          <p className="mt-4 text-[18px] font-semibold text-slate-900 dark:text-slate-50">
            Thanks, your idea is in.
          </p>
          <p className="mt-1.5 max-w-sm text-[14px] leading-relaxed text-slate-600 dark:text-slate-300">
            {sent.shown
              ? 'It’s on the roadmap now, with your vote.'
              : 'The team reads every idea before it goes on the roadmap. Follow it under Your Ideas.'}
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-2">
            <button
              type="button"
              onClick={() => {
                setSent(null);
                setTitle('');
                setDetails('');
              }}
              className={`h-10 px-4 text-[14px] ${QUIET_BUTTON}`}
            >
              Suggest Another
            </button>
            {sent.shown ? (
              <button
                type="button"
                onClick={() => onOpenIdea(sent.id)}
                className={`h-10 px-4 text-[14px] ${ACCENT_BUTTON}`}
              >
                View Idea
              </button>
            ) : (
              <button
                type="button"
                onClick={onClose}
                className={`h-10 px-5 text-[14px] ${ACCENT_BUTTON}`}
              >
                Done
              </button>
            )}
          </div>
        </div>
      ) : (
        <form onSubmit={(e) => void send(e)} className="flex min-h-0 flex-1 flex-col" noValidate>
          <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-5 py-5">
            <div>
              <div className="mb-1.5 flex items-baseline justify-between">
                <label
                  htmlFor={nameId}
                  className="text-[14px] font-semibold text-slate-800 dark:text-slate-100"
                >
                  Your Idea
                </label>
                <Count n={title.length} max={ROADMAP_IDEA_TITLE_MAX} />
              </div>
              <input
                id={nameId}
                value={title}
                onChange={(e) => {
                  setTitle(
                    cutText(e.target.value.replace(/[\r\n]+/g, ' '), ROADMAP_IDEA_TITLE_MAX),
                  );
                  setRefusal(null);
                }}
                placeholder="What would you like?"
                autoComplete="off"
                required
                maxLength={ROADMAP_IDEA_TITLE_MAX}
                className={`h-11 ${FIELD}`}
              />
            </div>
            {alike.length > 0 ? (
              <div className="rounded-xl border border-dashed border-[color-mix(in_srgb,var(--form-accent)_45%,transparent)] bg-[color-mix(in_srgb,var(--form-accent)_5%,transparent)] p-3">
                <p className="text-[13px] font-semibold text-slate-700 dark:text-slate-200">
                  Already on the roadmap?
                </p>
                <p className="text-[12px] text-slate-500 dark:text-slate-400">
                  {voting
                    ? 'Vote for it instead, so the team sees how many want it.'
                    : 'It may already be planned.'}
                </p>
                <ul className="mt-2 flex flex-col gap-1.5">
                  {alike.map((card) => (
                    <li key={card.id} className="flex items-center gap-2.5">
                      {voting ? (
                        <VoteButton
                          size="row"
                          title={card.title}
                          votes={card.votes ?? 0}
                          voted={card.voted === true}
                          pending={pending.has(card.id)}
                          onVote={(up) => onVote(card.id, up)}
                        />
                      ) : null}
                      <button
                        type="button"
                        onClick={() => onOpenIdea(card.id)}
                        className="min-w-0 flex-1 cursor-pointer truncate text-left text-[14px] font-medium text-slate-800 underline-offset-2 hover:underline dark:text-slate-100"
                      >
                        {card.title}
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
            <div>
              <div className="mb-1.5 flex items-baseline justify-between">
                <label
                  htmlFor={detailsId}
                  className="text-[14px] font-semibold text-slate-800 dark:text-slate-100"
                >
                  Details <span className="font-normal text-slate-400">(optional)</span>
                </label>
                <Count n={details.length} max={ROADMAP_IDEA_DETAILS_MAX} />
              </div>
              <textarea
                id={detailsId}
                value={details}
                onChange={(e) => setDetails(cutText(e.target.value, ROADMAP_IDEA_DETAILS_MAX))}
                placeholder="Tell us more: what you’re trying to do and why it matters."
                rows={5}
                maxLength={ROADMAP_IDEA_DETAILS_MAX}
                className={`min-h-[7.5rem] resize-y py-2.5 leading-relaxed ${FIELD}`}
              />
            </div>
            <div role="status" aria-live="polite">
              {refusal ? (
                <Callout tone="warning" size="md">
                  {refusal}
                </Callout>
              ) : null}
            </div>
          </div>
          <div className="flex shrink-0 items-center justify-end gap-2 border-t border-slate-200/80 bg-slate-50/80 px-5 py-3 dark:border-slate-700/70 dark:bg-slate-950/40">
            <button
              type="button"
              onClick={onClose}
              className={`h-10 px-4 text-[14px] ${QUIET_BUTTON}`}
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={sending}
              aria-disabled={!ready}
              className={`h-10 px-5 text-[14px] ${ACCENT_BUTTON} aria-disabled:opacity-60`}
            >
              <Glyph.send />
              {sending ? 'Sending…' : 'Send Idea'}
            </button>
          </div>
        </form>
      )}
    </RoadmapDialogShell>
  );
}
