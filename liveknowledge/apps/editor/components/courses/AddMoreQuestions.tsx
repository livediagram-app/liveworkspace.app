'use client';

// Under a page's questions, the ways to add more (docs/specs/030-knowledgebase/courses.md "Writing questions"; owner's
// pick, Option 1 of "Course Add Questions: Design Options"): a header that counts the page against its cap in ten
// pips, then the empty state's two picture tiles, smaller. Draft says how many it will draft (never past the cap);
// while it drafts it spins in its own tile and the pips it will fill go dashed. At the cap both tiles give way to one
// row saying the page is full.
import { STEP_QUESTIONS_MAX } from '@liveknowledge/api-schema';
import { lucideGlyph } from '@liveknowledge/ui';
import { lucideCircleCheck } from '@liveworkspace/icons/lucide';
import { Spinner } from '@liveworkspace/document-editor/components/palette/template-picker-icons';
import { DraftScene, WriteScene } from './NoQuestionsArt';

const FullIcon = lucideGlyph(lucideCircleCheck, 16);
const WORD = ['no', 'one', 'two', 'three'];

/** How many Draft for Me asks for: three, or what room is left. */
export const draftCountFor = (count: number) =>
  Math.max(0, Math.min(3, STEP_QUESTIONS_MAX - count));

export function AddMoreQuestions({
  count,
  pageTitle,
  drafting,
  busy,
  onWrite,
  onDraft,
}: {
  count: number;
  pageTitle: string;
  drafting: boolean;
  busy: boolean;
  onWrite: () => void;
  /** None with No AI on: writing one is the only way in. */
  onDraft: (() => void) | undefined;
}) {
  const full = count >= STEP_QUESTIONS_MAX;
  const draftN = draftCountFor(count);
  return (
    <section aria-label="Add more questions" className="mt-1 flex flex-col gap-2.5">
      <div className="flex items-center gap-2.5">
        <h4 className="text-[13px] font-semibold text-slate-900 dark:text-slate-50">
          Add to This Page
        </h4>
        <span className="ml-auto text-[12px] font-semibold tabular-nums text-slate-500 dark:text-slate-400">
          {count} of {STEP_QUESTIONS_MAX}
        </span>
        <span
          role="img"
          aria-label={`${count} of ${STEP_QUESTIONS_MAX} questions`}
          className="flex gap-[3px]"
        >
          {Array.from({ length: STEP_QUESTIONS_MAX }, (_, i) => (
            <span
              key={i}
              className={`size-2 rounded-[3px] motion-safe:transition-colors motion-safe:duration-200 ${
                i < count
                  ? 'bg-brand-500 dark:bg-brand-400'
                  : drafting && i < count + draftN
                    ? 'bg-brand-100 ring-1 ring-brand-400/60 ring-inset motion-safe:animate-pulse dark:bg-brand-500/15'
                    : 'bg-slate-100 ring-1 ring-slate-200 ring-inset dark:bg-slate-800 dark:ring-slate-700'
              }`}
            />
          ))}
        </span>
      </div>
      {full ? (
        <div
          role="status"
          className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 dark:border-slate-700/70 dark:bg-slate-900"
        >
          <span
            aria-hidden
            className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-brand-700 dark:bg-brand-500/15 dark:text-brand-200"
          >
            <FullIcon />
          </span>
          <span className="flex min-w-0 flex-col">
            <span className="text-[14px] font-semibold text-slate-900 dark:text-slate-50">
              This Page Is Full
            </span>
            <span className="text-[12.5px] leading-snug text-slate-600 dark:text-slate-300">
              Ten questions is the most a page holds. Delete one to add another.
            </span>
          </span>
        </div>
      ) : (
        <div className={`grid grid-cols-1 gap-2.5 ${onDraft ? 'min-[420px]:grid-cols-2' : ''}`}>
          <Tile
            scene={<WriteScene />}
            title="Write a Question"
            line="Pick a style and write it yourself."
            disabled={busy && !drafting}
            onPress={onWrite}
          />
          {onDraft ? (
            <Tile
              scene={
                drafting ? (
                  <span
                    aria-hidden
                    className="flex h-14 items-center justify-center border-b border-slate-100 bg-gradient-to-br from-emerald-50 to-white dark:border-slate-800 dark:from-emerald-500/10 dark:to-slate-900"
                  >
                    <span className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-[12px] font-semibold text-slate-800 shadow-sm dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100">
                      <Spinner />
                      Drafting…
                    </span>
                  </span>
                ) : (
                  <DraftScene />
                )
              }
              title={`Draft ${draftN} More`}
              badge="AI"
              line={
                drafting
                  ? `Reading ${pageTitle}. They land above as suggestions.`
                  : draftN === 1
                    ? 'Room for one more. AI drafts it for you to review.'
                    : `AI drafts ${WORD[draftN]} more for you to review.`
              }
              busy={drafting}
              disabled={busy || drafting}
              onPress={onDraft}
            />
          ) : null}
        </div>
      )}
    </section>
  );
}

function Tile({
  scene,
  title,
  line,
  badge,
  busy = false,
  disabled = false,
  onPress,
}: {
  scene: React.ReactNode;
  title: string;
  line: string;
  badge?: string;
  busy?: boolean;
  disabled?: boolean;
  onPress: () => void;
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      aria-busy={busy || undefined}
      onClick={onPress}
      // The empty state's tile, smaller: its picture cut to 56px (the stage's own 72px, overridden), its words tighter.
      className={`group flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-white text-left transition-[border-color,box-shadow,transform] duration-micro hover:-translate-y-px hover:border-brand-400 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/40 disabled:pointer-events-none motion-reduce:transition-none motion-reduce:hover:translate-y-0 dark:border-slate-700 dark:bg-slate-900 dark:hover:border-brand-400/70 [&>span:first-child]:!h-14 ${
        busy ? 'border-brand-400/60 dark:border-brand-400/50' : 'disabled:opacity-50'
      }`}
    >
      {scene}
      <span className="flex flex-col gap-0.5 px-3 pt-2.5 pb-3">
        <span className="flex items-center gap-1.5 text-[13.5px] font-semibold text-slate-900 dark:text-slate-50">
          {title}
          {badge ? (
            <span className="rounded-full bg-brand-50 px-1.5 py-px text-[10px] font-semibold text-brand-700 dark:bg-brand-500/15 dark:text-brand-200">
              <span className="text-optical-centre">{badge}</span>
            </span>
          ) : null}
        </span>
        <span className="text-[12.5px] leading-snug text-slate-600 dark:text-slate-300">
          {line}
        </span>
      </span>
    </button>
  );
}
