'use client';

// A review being written: its period, what that pulled in, and the words and rating.
import type { ReviewDTO } from '@livemanage/api-schema';
import {
  compareReviews,
  PERIOD_PRESETS,
  RECORD_LIMITS,
  periodOf,
  scaleOf,
  type PeriodPreset,
  type ReviewContent,
  type ReviewStatus,
} from '@livemanage/people';
import { downloadBlob } from '@liveworkspace/ui/download-blob';
import { useLayoutEffect, useState, type ReactNode } from 'react';
import { longDay, plural } from '@/lib/person/dates';
import {
  byEnd,
  periodWords,
  pulledIn,
  reviewBefore,
  REVIEW_PARTS,
  reviewText,
} from '@/lib/person/review';
import { useAutosave, type Autosave, type SaveAnswer } from '@/lib/person/useAutosave';
import { currentIn } from '@/lib/person/useSavedRecord';
import { track } from '@/lib/telemetry';
import { ReviewWithAi } from './AiDraft';
import { Card, CardTitle, GlyphButton, IconBox, NOTE_FIELD, Pill, Press, Quiet } from './bits';
import { useCan, recordOver, usePersonPage } from './context';
import { FieldError, showAlert, told, useProblems, WRONG_BOX } from './field-errors';
import { Field } from './Form';
import * as Icon from './icons';
import { discIcon, discTint, titleOf } from './kinds';
import { PeriodDays } from './PeriodDays';
import { PhoneBar } from './PhoneBar';
import { SaveNote, SaveWords, useSafeToLeave } from './SaveNote';
import { ScaleDialog } from './ScaleDialog';
import { useBand } from './useBand';
import { WriteWithAi } from './WriteWithAi';

const PRESET_WORDS: Readonly<Record<PeriodPreset, string>> = {
  quarter: 'Quarter',
  'half-year': 'Half Year',
  year: 'Year',
};
const presetOf = ({ start, end }: { start: string; end: string }): PeriodPreset | null =>
  PERIOD_PRESETS.find((preset) => periodOf(preset, end).start === start) ?? null;

const STATUS_WORDS: Readonly<Record<ReviewStatus, string>> = {
  draft: 'Draft',
  'in-progress': 'In Progress',
  completed: 'Completed',
};

type Written = { content: ReviewContent; status: ReviewStatus };

function PeriodFields({
  content,
  locked,
  onChange,
}: {
  content: ReviewContent;
  locked: boolean;
  onChange: (next: Partial<ReviewContent>) => void;
}) {
  const preset = presetOf(content);
  const [custom, setCustom] = useState(false);
  const chosen = custom ? null : preset;
  const chip = (label: string, on: boolean, press: () => void) => (
    <button
      key={label}
      type="button"
      aria-pressed={on}
      disabled={locked}
      onClick={press}
      className={`relative h-9 cursor-pointer rounded-full px-3.5 text-[13px] font-semibold touch-target-y focus-visible:outline-2 focus-visible:outline-own-ink disabled:cursor-default ${on ? 'bg-own-tint text-own-ink shadow-[inset_0_0_0_1px_var(--own-ink)]' : 'text-body shadow-[inset_0_0_0_1px_var(--edge)] enabled:hover:bg-inner'}`}
    >
      <span className="text-optical-line">{label}</span>
    </button>
  );
  return (
    <div className="flex flex-col gap-3">
      <PeriodDays period={content} locked={locked} onChange={onChange} />
      <div role="group" aria-label="Period" className="flex flex-wrap gap-2">
        {PERIOD_PRESETS.map((name) =>
          chip(PRESET_WORDS[name], chosen === name, () => {
            setCustom(false);
            onChange(periodOf(name, content.end));
          }),
        )}
        {chip('Custom', chosen === null, () => setCustom(true))}
      </div>
    </div>
  );
}

function Counts({ content }: { content: ReviewContent }) {
  const { person } = usePersonPage();
  const pulled = pulledIn(person, content);
  const rows: [string, ReactNode, string][] = [
    [
      'Catchups',
      <IconBox key="i" tint="own">
        <Icon.Catchup size={16} />
      </IconBox>,
      `${pulled.catchups}`,
    ],
    [
      'Performance Entries',
      <IconBox key="i" tint="blue">
        <Icon.Trend size={16} />
      </IconBox>,
      `${pulled.performance}`,
    ],
    [
      'Meetings',
      <IconBox key="i" tint="teal">
        <Icon.Meeting size={16} />
      </IconBox>,
      `${pulled.meetings}`,
    ],
    [
      'Comments',
      <IconBox key="i" tint="slate">
        <Icon.Comment size={16} />
      </IconBox>,
      `${pulled.comments}`,
    ],
    [
      'Actions Finished',
      <IconBox key="i" tint="own">
        <Icon.Check />
      </IconBox>,
      `${pulled.actions.done} of ${pulled.actions.all}`,
    ],
  ];
  return (
    <dl className="flex flex-col gap-3">
      {rows.map(([name, icon, count]) => (
        <div key={name} className="flex items-center gap-3 text-sm">
          {icon}
          <dt className="flex-1 font-medium text-ink">{name}</dt>
          <dd className="font-semibold text-ink">{count}</dd>
        </div>
      ))}
    </dl>
  );
}

function Evidence({
  content,
  locked,
  onPin,
}: {
  content: ReviewContent;
  locked: boolean;
  onPin: (pinned: string[]) => void;
}) {
  const { person, open } = usePersonPage();
  const { evidence } = pulledIn(person, content);
  const pinned = new Set(content.pinned);
  const here = evidence.filter((r) => pinned.has(r.id)).length;
  return (
    <Card aria-label="Evidence" className="flex flex-col !py-[18px]">
      <div className="flex items-center justify-between gap-3 pb-3">
        <CardTitle>Evidence</CardTitle>
        {here ? <Pill tint="own">{`${here} Pinned`}</Pill> : null}
      </div>
      {evidence.length === 0 ? (
        <Quiet>Nothing is dated in this period.</Quiet>
      ) : (
        <ul>
          {evidence.map((row) => {
            const { id, record } = row;
            const on = pinned.has(id);
            const title = titleOf(record);
            return (
              <li
                key={id}
                className="flex items-start gap-3 border-t border-edge py-3 [contain-intrinsic-size:auto_64px] [content-visibility:auto]"
              >
                <IconBox tint={discTint(record)}>{discIcon(record, 16)}</IconBox>
                <div className="min-w-0 flex-1">
                  <button
                    type="button"
                    onClick={() => open(recordOver(id, record))}
                    className="line-clamp-2 cursor-pointer text-left text-sm leading-snug font-semibold wrap-anywhere text-ink hover:underline"
                  >
                    {title}
                  </button>
                  <p className="text-[13px] text-muted">{longDay(record.date)}</p>
                  {record.kind === 'performance' ? (
                    <div className="mt-1.5">
                      <Pill tint={record.good ? 'good' : 'bad'}>
                        {record.good ? 'Good' : 'Bad'}
                      </Pill>
                    </div>
                  ) : null}
                </div>
                <GlyphButton
                  label={on ? `Unpin ${title}` : `Pin ${title}`}
                  aria-pressed={on}
                  disabled={locked}
                  className={`-my-1.5 -mr-2 ${on ? '!text-own-ink' : ''}`}
                  onClick={() => {
                    if (!on) track('Review', 'Changed', 'InProgress');
                    onPin(on ? content.pinned.filter((p) => p !== id) : [...content.pinned, id]);
                  }}
                >
                  <Icon.Star size={18} fill={on ? 'currentColor' : 'none'} />
                </GlyphButton>
              </li>
            );
          })}
        </ul>
      )}
    </Card>
  );
}

function Rating({
  review,
  written,
  locked,
  wrong,
  onRate,
}: {
  review: ReviewDTO;
  written: Written;
  locked: boolean;
  wrong: string | undefined;
  onRate: (rating: number | null) => void;
}) {
  const { person } = usePersonPage();
  const can = useCan();
  const [scaling, setScaling] = useState(false);
  const scale = scaleOf(review, person.details.scale);
  const { rating } = written.content;
  const before = reviewBefore(person.reviews, review);
  const was = before && {
    rating: before.content.rating,
    scale: scaleOf(before, person.details.scale),
  };
  const moved = was && compareReviews({ rating, scale }, was);
  const id = `rating-${review.id}`;
  return (
    <div data-field="" className="@container flex flex-col gap-2.5">
      <div className="flex min-h-11 items-center justify-between gap-3">
        <h3 className="text-sm font-semibold text-ink">Your Rating</h3>
        {can('review') && !locked && !review.scale ? (
          <Press look="text" onClick={() => setScaling(true)}>
            <Icon.Settings size={16} />
            Customise Scale
          </Press>
        ) : null}
      </div>
      <div
        role="group"
        aria-label="Your rating"
        data-wrong={wrong ? '' : undefined}
        aria-describedby={told(id, wrong)['aria-describedby']}
        className={`grid gap-2 ${wrong ? `${WRONG_BOX} mb-1` : ''}`}
        style={{ gridTemplateColumns: `repeat(${Math.min(scale.length, 5)}, minmax(0, 1fr))` }}
      >
        {scale.map((label, i) => {
          const on = rating === i + 1;
          return (
            <button
              key={label}
              type="button"
              aria-pressed={on}
              aria-label={`${i + 1}, ${label}`}
              disabled={locked}
              onClick={() => onRate(on ? null : i + 1)}
              style={{ background: rateColour(i, scale.length) }}
              className={`flex min-h-16 cursor-pointer flex-col items-center justify-center gap-0.5 rounded-xl px-1.5 py-2 text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-own-ink disabled:cursor-default max-sm:min-h-[52px] ${on ? 'shadow-[inset_0_0_0_3px_var(--own-ink)]' : 'shadow-[inset_0_0_0_1px_var(--edge)] enabled:hover:brightness-95'}`}
            >
              <span className="text-lg leading-tight font-semibold">{i + 1}</span>
              <span className="text-center text-[13px] leading-tight text-balance @max-lg:hidden">
                {label}
              </span>
            </button>
          );
        })}
      </div>
      {rating && rating <= scale.length ? (
        <p className="hidden text-sm text-body @max-lg:block">{scale[rating - 1]}</p>
      ) : null}
      {rating && rating > scale.length ? (
        <Quiet>{`It was rated ${rating}, on a scale with more steps than this one. Choose a rating again.`}</Quiet>
      ) : null}
      <FieldError id={id}>{wrong}</FieldError>
      {was?.rating ? (
        <p className="text-[13px] text-muted">
          {moved && moved.change !== 0
            ? `${moved.change > 0 ? 'Up' : 'Down'} from ${was.rating}, ${was.scale[was.rating - 1]}, last time.`
            : `Last time: ${was.rating}, ${was.scale[was.rating - 1]}.`}
        </p>
      ) : null}
      {scaling ? <ScaleDialog onClose={() => setScaling(false)} /> : null}
    </div>
  );
}

/** Red for the lowest, through amber, to green for the highest, however many there are. */
const rateColour = (i: number, of: number): string => {
  const up = (i / Math.max(of - 1, 1)) * 2;
  return up <= 1
    ? `color-mix(in oklab, var(--rate-mid) ${up * 100}%, var(--rate-low))`
    : `color-mix(in oklab, var(--rate-high) ${(up - 1) * 100}%, var(--rate-mid))`;
};

export function ReviewEditor({ review }: { review: ReviewDTO }) {
  const { person, act, holdPage } = usePersonPage();
  const can = useCan();
  const band = useBand();
  const phone = band === 'phone';
  const saving: Autosave<Written> = useAutosave<Written>(
    { value: { content: review.content, status: review.status }, version: review.version },
    async (value, version): Promise<SaveAnswer<Written>> => {
      const answer = await act<ReviewDTO>('PUT', `reviews/${review.id}`, { version, ...value });
      if (answer.ok) return { ok: true, saved: { version: answer.body.version, value } };
      const current = currentIn<ReviewDTO>(answer);
      return {
        ok: false,
        refusal: answer,
        ...(current
          ? {
              current: {
                version: current.version,
                value: { content: current.content, status: current.status },
              },
            }
          : {}),
      };
    },
  );
  const mayLeave = useSafeToLeave(saving);
  const unsaved = saving.state !== 'saved';
  // As it's drawn, not after: a view turned in between would go without asking.
  useLayoutEffect(() => {
    holdPage?.({ mayLeave, unsaved });
    return () => holdPage?.(null);
  }, [holdPage, mayLeave, unsaved]);
  const { value: written, change } = saving;
  const { content, status } = written;
  const locked = !can('review') || status === 'completed';
  const set = (next: Partial<ReviewContent>) =>
    change((now) => ({ ...now, content: { ...now.content, ...next } }));
  const move = (to: ReviewStatus) => {
    track(
      'Review',
      'Changed',
      to === 'completed' ? 'Completed' : to === 'draft' ? 'Draft' : 'InProgress',
    );
    change((now) => ({ ...now, status: to }));
    void saving.flush().then((ok) => {
      if (!ok) showAlert(problems.root.current);
    });
  };
  const problems = useProblems<'rating', HTMLDivElement>({
    rating: !content.rating && 'Choose a rating before you complete it.',
  });
  const complete = () => {
    if (!problems.stop()) move('completed');
  };
  const download = () =>
    downloadBlob(
      new Blob([reviewText(person, { ...review, content })], { type: 'text/markdown' }),
      `${person.name}, ${content.title || 'Review'}.md`,
    );
  const completeButton = (className = '') =>
    !can('review') ? null : status === 'completed' ? (
      <Press look="plain" className={className} onClick={() => move('in-progress')}>
        Reopen
      </Press>
    ) : (
      <Press look="own" className={`!min-h-11 ${className}`} onClick={complete}>
        <Icon.Check size={17} />
        Complete Review
      </Press>
    );
  const titleField = (
    <input
      aria-label="Review title"
      value={content.title}
      placeholder="Review"
      maxLength={200}
      readOnly={locked}
      onChange={(e) => set({ title: e.target.value })}
      className="field-sizing-content max-w-full min-w-24 rounded-md bg-transparent text-[22px] leading-tight font-semibold tracking-tight text-ink outline-none focus-visible:outline-2 focus-visible:outline-own-ink"
    />
  );
  const statusField = locked ? (
    <Pill tint={status === 'completed' ? 'good' : 'okay'}>{STATUS_WORDS[status]}</Pill>
  ) : (
    <select
      aria-label="Review status"
      value={status}
      onChange={(e) => move(e.target.value as ReviewStatus)}
      className="field-sizing-content h-7 shrink-0 cursor-pointer appearance-none rounded-full bg-okay px-3 text-[13px] font-semibold text-okay-ink focus-visible:outline-2 focus-visible:outline-own-ink"
    >
      <option value="draft">Draft</option>
      <option value="in-progress">In Progress</option>
    </select>
  );
  const saved = (
    <p className="text-[13px] text-muted">
      <SaveWords state={saving.state} />
    </p>
  );
  const exportButton = (
    <Press look="plain" onClick={download}>
      <Icon.Export />
      Export
    </Press>
  );
  const deleteButton = can('review') ? <DeleteReview review={review} /> : null;
  const period = <PeriodFields content={content} locked={locked} onChange={set} />;
  const pulled = pulledIn(person, content).evidence.length;
  const evidence = (
    <Evidence content={content} locked={locked} onPin={(pinned) => set({ pinned })} />
  );
  return (
    <>
      <div
        ref={problems.root}
        className={
          band === 'desktop' || band === 'wide'
            ? `grid items-start gap-5 ${band === 'wide' ? 'grid-cols-[380px_minmax(0,1fr)_480px] !gap-7' : 'grid-cols-[320px_minmax(0,1fr)_330px]'}`
            : 'flex flex-col gap-4'
        }
      >
        {phone ? (
          <Card className="order-1 !p-0">
            <details className="group">
              <summary className="flex min-h-12 cursor-pointer list-none items-center gap-3 px-4 text-[15px] font-semibold text-ink [&::-webkit-details-marker]:hidden">
                <Icon.Meeting className="text-own-ink" />
                <span className="flex-1">{periodWords(content)}</span>
                <span className="text-[13px] font-normal text-muted">
                  {plural(pulled, 'record')}
                </span>
                <span className="text-muted transition-transform group-open:rotate-90">
                  <Icon.Forward size={16} />
                </span>
              </summary>
              <div className="flex flex-col gap-4 px-4 pb-4">
                {period}
                <Counts content={content} />
              </div>
            </details>
          </Card>
        ) : (
          <div
            className={
              band === 'tablet'
                ? 'order-1 grid grid-cols-2 items-start gap-4'
                : 'flex flex-col gap-4'
            }
          >
            <Card aria-label="Period" className="flex flex-col gap-3.5 !p-[18px]">
              <CardTitle>Period</CardTitle>
              {period}
            </Card>
            <Card aria-label="Pulled in" className="flex flex-col gap-3.5 !p-[18px]">
              <CardTitle>Pulled In From This Period</CardTitle>
              <Counts content={content} />
            </Card>
            {band === 'tablet' ? null : <ReviewList current={review.id} />}
          </div>
        )}
        <Card
          aria-label="Review"
          className={`flex flex-col gap-5 !p-7 max-sm:!border-0 max-sm:!bg-transparent max-sm:!p-0 max-sm:!shadow-none ${phone ? 'contents' : ''}`}
        >
          {phone ? (
            <div className="flex flex-col">
              <div className="flex items-center justify-between gap-2">
                {titleField}
                {deleteButton ? <span className="-mr-2.5">{deleteButton}</span> : null}
              </div>
              <div className="flex items-center gap-2.5">
                {statusField}
                {saved}
                <span className="ml-auto">{exportButton}</span>
              </div>
            </div>
          ) : (
            <div className="flex flex-wrap items-start gap-3">
              <div className="min-w-68 flex-1">
                <div className="flex items-center gap-2.5">
                  {titleField}
                  {statusField}
                </div>
                <div className="mt-0.5">{saved}</div>
              </div>
              {/* One group, so a narrow card never drops the last of them alone. */}
              <div className="ml-auto flex shrink-0 items-center gap-2">
                {exportButton}
                {completeButton()}
                {deleteButton}
              </div>
            </div>
          )}
          <SaveNote saving={saving} />
          <div className={phone ? 'order-2' : ''}>
            <Rating
              review={review}
              written={written}
              locked={locked}
              wrong={problems.of('rating')}
              onRate={(rating) => set({ rating })}
            />
          </div>
          {locked ? null : <ReviewWithAi content={content} onTake={set} />}
          {REVIEW_PARTS.map(([key, label, placeholder]) =>
            locked && !content[key] ? null : (
              <div key={key} className={phone ? 'order-3' : ''}>
                <Field label={label}>
                  {(id) => (
                    <WriteWithAi
                      off={locked}
                      field={key}
                      name={label}
                      text={content[key]}
                      period={{ start: content.start, end: content.end }}
                      about={REVIEW_PARTS.map(
                        ([other, title]) =>
                          other !== key && content[other].trim() && `${title}: ${content[other]}`,
                      )}
                      onText={(text) => set({ [key]: text })}
                    >
                      <textarea
                        id={id}
                        value={content[key]}
                        placeholder={placeholder}
                        readOnly={locked}
                        maxLength={RECORD_LIMITS.text}
                        onChange={(e) => set({ [key]: e.target.value })}
                        className={`${NOTE_FIELD} ${locked ? '' : 'pr-12'}`}
                      />
                    </WriteWithAi>
                  )}
                </Field>
              </div>
            ),
          )}
        </Card>
        <div className={band === 'tablet' || phone ? 'order-4 flex flex-col gap-4' : ''}>
          {evidence}
          {band === 'tablet' || phone ? <ReviewList current={review.id} /> : null}
        </div>
      </div>
      {phone && can('review') ? (
        // Out past the view's own padding, to the edges of the page.
        <PhoneBar
          small={{ icon: <Icon.Check size={17} />, word: 'Review', width: 108 }}
          className="-mx-4 mt-auto -mb-4"
        >
          {completeButton('h-12 flex-1')}
        </PhoneBar>
      ) : null}
    </>
  );
}

function DeleteReview({ review }: { review: ReviewDTO }) {
  const { open } = usePersonPage();
  return (
    <GlyphButton
      label="Delete Review"
      onClick={() => open({ kind: 'delete-review', id: review.id })}
    >
      <Icon.Trash />
    </GlyphButton>
  );
}

/** Every review, with the way to start another. */
function ReviewList({ current }: { current: string }) {
  const { person, openReview } = usePersonPage();
  return (
    <Card aria-label="Reviews" className="flex flex-col gap-3 !p-[18px]">
      <CardTitle>Reviews</CardTitle>
      <ul className="flex flex-col gap-1">
        {byEnd(person.reviews).map((review) => {
          const { title, rating } = review.content;
          return (
            <li key={review.id}>
              <button
                type="button"
                aria-current={review.id === current ? 'true' : undefined}
                onClick={() => openReview(review.id)}
                className={`flex min-h-12 w-full cursor-pointer items-center gap-3 rounded-xl px-3 py-2 text-left focus-visible:outline-2 focus-visible:outline-own-ink ${review.id === current ? 'bg-own-tint' : 'hover:bg-inner'}`}
              >
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-semibold text-ink">
                    {title || 'Review'}
                  </span>
                  <span className="block text-[13px] text-muted">
                    {periodWords(review.content)}
                  </span>
                </span>
                <span className="shrink-0 text-[13px] font-semibold text-own-ink">
                  {review.status === 'completed' && rating ? rating : STATUS_WORDS[review.status]}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </Card>
  );
}
