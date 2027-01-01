'use client';

import type { RecordDTO, ReviewDTO } from '@livepeople/api-schema';
import {
  compareReviews,
  PERIOD_PRESETS,
  periodOf,
  scaleOf,
  type PeriodPreset,
  type ReviewContent,
  type ReviewStatus,
} from '@livepeople/people';
import { DateInput, EmptyState } from '@liveworkspace/ui';
import { downloadBlob } from '@liveworkspace/ui/download-blob';
import { useState, type ReactNode } from 'react';
import { longDay, plural } from '@/lib/person/dates';
import { performance } from '@/lib/person/reading';
import {
  byEnd,
  newestReview,
  periodWords,
  pulledIn,
  reviewBefore,
  reviewText,
} from '@/lib/person/review';
import { useAutosave, type Autosave, type SaveAnswer } from '@/lib/person/useAutosave';
import { currentIn } from '@/lib/person/useSavedRecord';
import { track } from '@/lib/telemetry';
import { ReviewWithAi } from './AiDraft';
import { SlimBanner, ViewTitle } from './Banner';
import {
  Card,
  CardTitle,
  FEELINGS,
  GlyphButton,
  IconBox,
  LINE_FIELD,
  NOTE_FIELD,
  Pill,
  Press,
  Quiet,
} from './bits';
import { firstName, useCan, recordOver, usePersonPage } from './context';
import { Field } from './Form';
import * as Icon from './icons';
import { discIcon, discTint } from './RecordCard';
import { SaveNote, SaveWords } from './SaveNote';
import { ScaleDialog } from './ScaleDialog';
import { Sample, useSampled } from './Sample';
import { useBand } from './useBand';
import { WriteWithAi } from './WriteWithAi';

export const PRESET_WORDS: Readonly<Record<PeriodPreset, string>> = {
  quarter: 'Quarter',
  'half-year': 'Half Year',
  year: 'Year',
};
export const presetOf = ({ start, end }: { start: string; end: string }): PeriodPreset | null =>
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
      <div className="grid grid-cols-2 gap-2.5">
        {(['start', 'end'] as const).map((key) => (
          <Field key={key} label={key === 'start' ? 'From' : 'To'}>
            {(id) => (
              <DateInput
                id={id}
                unstyled
                clearable={false}
                disabled={locked}
                value={content[key]}
                onCommit={(day) => {
                  if (!day) return;
                  // The other end moves with it where they would cross.
                  if (key === 'start')
                    onChange({ start: day, ...(day > content.end ? { end: day } : {}) });
                  else onChange({ end: day, ...(day < content.start ? { start: day } : {}) });
                }}
                className={`${LINE_FIELD} !px-2.5 !text-sm`}
              />
            )}
          </Field>
        ))}
      </div>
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

const evidenceTitle = ({ record }: RecordDTO) =>
  record.kind === 'catchup'
    ? record.sentiment
      ? `Catchup, ${FEELINGS[record.sentiment].word}`
      : 'Catchup'
    : record.kind === 'comment'
      ? record.text
      : record.kind === 'action'
        ? record.actions[0].text
        : record.title;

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
            const title = evidenceTitle(row);
            return (
              <li
                key={id}
                className="flex items-start gap-3 border-t border-edge py-3 [contain-intrinsic-size:auto_64px] [content-visibility:auto]"
              >
                <IconBox tint={record.kind === 'performance' ? 'blue' : discTint(record)}>
                  {record.kind === 'performance' ? <Icon.Trend size={16} /> : discIcon(record, 16)}
                </IconBox>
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
  missing,
  onRate,
}: {
  review: ReviewDTO;
  written: Written;
  locked: boolean;
  missing: boolean;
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
  return (
    <div className="@container flex flex-col gap-2.5">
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
        className="grid gap-2"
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
      {rating ? (
        <p className="hidden text-sm text-body @max-lg:block">{scale[rating - 1]}</p>
      ) : null}
      {missing && !rating ? (
        <p role="alert" className="text-sm font-medium text-bad-ink">
          Choose a rating before you complete it.
        </p>
      ) : null}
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

const PARTS = [
  ['strengths', 'Strengths', 'What went well, and what they are known for'],
  ['improve', 'Areas to Improve', 'What would help most to change'],
  ['goals', 'Goals for Next Period', 'What to work towards next'],
  ['summary', 'Summary', 'The period in a few sentences'],
] as const;

function ReviewEditor({ review }: { review: ReviewDTO }) {
  const { person, act } = usePersonPage();
  const can = useCan();
  const band = useBand();
  const phone = band === 'phone';
  const [missing, setMissing] = useState(false);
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
    void saving.flush();
  };
  const complete = () => (content.rating ? move('completed') : setMissing(true));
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
  const period = <PeriodFields content={content} locked={locked} onChange={set} />;
  const pulled = pulledIn(person, content).evidence.length;
  const evidence = (
    <Evidence content={content} locked={locked} onPin={(pinned) => set({ pinned })} />
  );
  return (
    <>
      <div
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
          <div className="flex flex-wrap items-start gap-3">
            <div className="min-w-68 flex-1 max-sm:min-w-0 max-sm:basis-full">
              <div className="flex items-center gap-2.5">
                <input
                  aria-label="Review title"
                  value={content.title}
                  placeholder="Review"
                  maxLength={200}
                  readOnly={locked}
                  onChange={(e) => set({ title: e.target.value })}
                  className="field-sizing-content max-w-full min-w-24 rounded-md bg-transparent text-[22px] leading-tight font-semibold tracking-tight text-ink outline-none focus-visible:outline-2 focus-visible:outline-own-ink"
                />
                {locked ? (
                  <Pill tint={status === 'completed' ? 'good' : 'okay'}>
                    {STATUS_WORDS[status]}
                  </Pill>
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
                )}
              </div>
              <p className="mt-0.5 text-[13px] text-muted">
                <SaveWords state={saving.state} />
              </p>
            </div>
            {/* One group, so a narrow card never drops the last of them alone. */}
            <div className="ml-auto flex shrink-0 items-center gap-2">
              <Press look="plain" onClick={download}>
                <Icon.Export />
                Export
              </Press>
              {phone ? null : completeButton()}
              {can('review') ? <DeleteReview review={review} /> : null}
            </div>
          </div>
          <SaveNote saving={saving} />
          <div className={phone ? 'order-2' : ''}>
            <Rating
              review={review}
              written={written}
              locked={locked}
              missing={missing}
              onRate={(rating) => set({ rating })}
            />
          </div>
          {locked ? null : <ReviewWithAi content={content} onTake={set} />}
          {PARTS.map(([key, label, placeholder]) =>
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
                      about={PARTS.map(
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
                        maxLength={20_000}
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
        <div className="pointer-events-none sticky bottom-0 z-10 -mx-4 mt-auto px-4 pb-3">
          <div className="pointer-events-auto rounded-[18px] border border-edge bg-card p-2 shadow-[0_10px_30px_rgb(15_35_70/0.22)]">
            {completeButton('w-full')}
          </div>
        </div>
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

function NoReviews() {
  const { person, open } = usePersonPage();
  const entries = performance(person);
  const sampled = useSampled(true);
  return (
    <>
      <div className="flex w-full flex-col gap-5 empty:hidden">
        {sampled ? null : (
          <Card className="flex justify-center !py-10">
            <EmptyState
              icon={<Icon.Star size={26} />}
              title="No Reviews Yet"
              description="A review gathers everything from a period. Theirs show here."
            />
          </Card>
        )}
        {entries.length > 0 ? (
          <Card aria-label="Performance entries" className="flex flex-col">
            <CardTitle>Performance Entries</CardTitle>
            <ul className="mt-2">
              {entries.map(({ id, record }) => (
                <li key={id} className="border-t border-edge first:border-t-0">
                  <button
                    type="button"
                    onClick={() => open({ kind: 'record', record: 'performance', id })}
                    className="flex min-h-14 w-full cursor-pointer items-center gap-3 text-left hover:underline"
                  >
                    <IconBox tint={record.good ? 'good' : 'bad'}>
                      {record.good ? <Icon.Award size={16} /> : <Icon.Flag size={16} />}
                    </IconBox>
                    <span className="min-w-0 flex-1 text-[15px] font-medium wrap-anywhere text-ink">
                      <span className="sr-only">{record.good ? 'Good: ' : 'Bad: '}</span>
                      {record.title}
                    </span>
                    <span className="text-sm text-muted">{longDay(record.date)}</span>
                  </button>
                </li>
              ))}
            </ul>
          </Card>
        ) : null}
      </div>
      {sampled ? (
        <Sample until="It goes when you start a review.">
          <SampleReview />
        </Sample>
      ) : null}
    </>
  );
}

function SampleReview() {
  const [review] = usePersonPage().person.reviews;
  return review ? <ReviewEditor review={review} /> : null;
}

export function PerformanceView() {
  const { person, reviewId, open } = usePersonPage();
  const can = useCan();
  const review = person.reviews.find((r) => r.id === reviewId) ?? newestReview(person.reviews);
  return (
    <>
      <SlimBanner />
      <div className="flex flex-1 flex-col gap-4 px-6 pt-4 pb-10 max-sm:p-4 min-[2260px]:px-10">
        <ViewTitle title={`${firstName(person.name)}’s Performance`}>
          {can('review') ? (
            <Press look="own" onClick={() => open({ kind: 'review' })}>
              <Icon.Star />
              Start a Review
            </Press>
          ) : null}
        </ViewTitle>
        {review ? <ReviewEditor key={review.id} review={review} /> : <NoReviews />}
      </div>
    </>
  );
}
