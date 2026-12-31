'use client';

// A page with no questions yet (docs/specs/030-knowledgebase/courses.md "Writing questions"): two ways in, side by
// side, each a small picture over its words: write one yourself (the gallery), or let the AI read the page and draft
// three to review. Under them, one full-width row: Confirm Reading, when the page needs no questions. While the AI drafts, three quiet cards stand where its questions will land.
import { Spinner } from '@liveworkspace/document-editor/components/palette/template-picker-icons';
import { DraftScene, WriteScene } from './NoQuestionsArt';
import { lucideGlyph } from '@liveknowledge/ui';
import { lucideEye } from '@liveworkspace/icons/lucide';

const ConfirmReadingIcon = lucideGlyph(lucideEye, 16);

export function NoQuestionsYet({
  pageTitle,
  drafting,
  canDraft,
  onWrite,
  onDraft,
  onConfirmReading,
}: {
  pageTitle: string;
  drafting: boolean;
  canDraft: boolean;
  onWrite: () => void;
  /** None with No AI on: writing one is the only way in. */
  onDraft: (() => void) | undefined;
  // A page needs no questions: learners read it and confirm they have.
  onConfirmReading: () => void;
}) {
  if (drafting)
    return (
      <section aria-live="polite" aria-busy className="flex flex-col gap-3">
        <p className="flex items-center gap-2 text-[13px] font-medium text-slate-600 dark:text-slate-300">
          <Spinner />
          Reading {pageTitle} and writing questions…
        </p>
        {[0, 1, 2].map((i) => (
          <div
            key={i}
            className="rounded-2xl border border-dashed border-slate-200 bg-white p-4 dark:border-slate-700/70 dark:bg-slate-900"
            style={{ animationDelay: `${i * 150}ms` }}
          >
            <div className="flex animate-pulse flex-col gap-2.5 motion-reduce:animate-none">
              <span className="h-2 w-24 rounded-full bg-slate-200 dark:bg-slate-700" />
              <span className="h-3 w-3/4 rounded-full bg-slate-200 dark:bg-slate-700" />
              <span className="h-2 w-1/2 rounded-full bg-slate-100 dark:bg-slate-800" />
              <span className="h-2 w-2/5 rounded-full bg-slate-100 dark:bg-slate-800" />
            </div>
          </div>
        ))}
      </section>
    );
  return (
    <section
      aria-label="No questions yet"
      className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 dark:border-slate-700/70 dark:bg-slate-900"
    >
      <h3 className="text-[17px] font-semibold text-slate-900 dark:text-slate-50">
        What should people take from {pageTitle}?
      </h3>
      <p className="mt-1 max-w-xl text-[14px] leading-relaxed text-slate-600 dark:text-slate-300">
        Add a few questions to check it stuck. Learners answer them after reading the page, and see
        why each answer is right.
      </p>
      <div className={`mt-5 grid gap-3 ${onDraft ? 'sm:grid-cols-2' : ''}`}>
        <Choice
          scene={<WriteScene />}
          title="Write a Question"
          line="Pick a style and write it yourself."
          onPress={onWrite}
        />
        {onDraft ? (
          <Choice
            scene={<DraftScene />}
            title="Draft for Me"
            line={
              canDraft
                ? 'AI drafts three for you to review.'
                : 'This page has as many as it can hold.'
            }
            badge="AI"
            disabled={!canDraft}
            onPress={onDraft}
          />
        ) : null}
      </div>
      {/* The third way, quieter: no questions at all, as one full-width row under the two. */}
      <button
        type="button"
        onClick={onConfirmReading}
        className="group mt-3 flex w-full items-center gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 text-left transition-[border-color,box-shadow] duration-micro hover:border-brand-400 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/40 motion-reduce:transition-none dark:border-slate-700 dark:bg-slate-900 dark:hover:border-brand-400/70"
      >
        <span
          aria-hidden
          className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-600 group-hover:bg-brand-50 group-hover:text-brand-700 dark:bg-slate-800 dark:text-slate-300 dark:group-hover:bg-brand-500/15 dark:group-hover:text-brand-200"
        >
          <ConfirmReadingIcon />
        </span>
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="text-[14px] font-semibold text-slate-900 dark:text-slate-50">
            Confirm Reading
          </span>
          <span className="text-[13px] leading-snug text-slate-600 dark:text-slate-300">
            No questions: learners read the page and confirm they have.
          </span>
        </span>
      </button>
    </section>
  );
}

function Choice({
  scene,
  title,
  line,
  badge,
  disabled = false,
  onPress,
}: {
  scene: React.ReactNode;
  title: string;
  line: string;
  badge?: string;
  disabled?: boolean;
  onPress: () => void;
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onPress}
      className="group flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-white text-left transition-[border-color,box-shadow,transform] duration-micro hover:-translate-y-px hover:border-brand-400 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/40 disabled:pointer-events-none disabled:opacity-50 motion-reduce:transition-none motion-reduce:hover:translate-y-0 dark:border-slate-700 dark:bg-slate-900 dark:hover:border-brand-400/70"
    >
      {scene}
      <span className="flex flex-col gap-1 px-4 py-3.5">
        <span className="flex items-center gap-2 text-[14px] font-semibold text-slate-900 dark:text-slate-50">
          {title}
          {badge ? (
            <span className="rounded-full bg-brand-50 px-1.5 py-px text-[10px] font-semibold text-brand-700 dark:bg-brand-500/15 dark:text-brand-200">
              <span className="text-optical-centre">{badge}</span>
            </span>
          ) : null}
        </span>
        <span className="text-[13px] leading-snug text-slate-600 dark:text-slate-300">{line}</span>
      </span>
    </button>
  );
}
