'use client';

// New Course (courses.md "Making a course"): name it and set the basics before it opens in Build. Who it's for
// (Everyone in the Team, Chosen People with the people picker, or The Whole Organisation), when it's due and the pass
// mark can all change later in Learners and Settings.
import { useId, useState } from 'react';
import type { CourseAudience, CourseAudienceChoices } from '@liveknowledge/api-schema';
import { useEditorChrome } from '@/app/document/[id]/EditorContext';
import { audienceNote, canPick } from './audience-choices';
import { CoursePeoplePicker } from './CoursePeoplePicker';
import {
  Button,
  DateInput,
  DialogFooter,
  SegmentedToggle,
  TextArea,
  TextInput,
} from '@liveknowledge/ui';
import { HeroDialogHeader } from '@liveworkspace/ui/dialog-hero';
import { Dialog } from '@liveworkspace/workbench/components/dialogs/Dialog';
import { newCourseHeroArt } from './CourseHeroArt';
import { CoursePagesStep } from './CoursePagesStep';
import { WizardSteps } from '@/components/wizard/WizardSteps';
import { HelpArticleLink } from '@/components/primitives/HelpArticleLink';

export type NewCourse = {
  title: string;
  description?: string;
  /** None from an older api's dialog; Chosen People names `people`. */
  audience?: CourseAudience;
  /** Chosen People's account ids, at least one. */
  people?: string[];
  dueAt?: number;
  passMark: number;
  /** The pages it reads, in order: at least one (a course is never empty). */
  pages: string[];
};

const STEPS = ['Basics', 'Pages'] as const;

const PASS_MARKS = [60, 70, 80, 90, 100] as const;

const AUDIENCES: { value: CourseAudience; label: string }[] = [
  { value: 'everyone', label: 'Everyone in the Team' },
  { value: 'people', label: 'Chosen People' },
  { value: 'organisation', label: 'The Whole Organisation' },
];

export function NewCourseDialog({
  busy,
  choices,
  onCreate,
  onClose,
}: {
  busy: boolean;
  /** Which audiences this Editor may pick; a greyed one says why under them. */
  choices?: CourseAudienceChoices;
  onCreate: (course: NewCourse) => void;
  onClose: () => void;
}) {
  const titleId = useId();
  const hintId = useId();
  const dueId = useId();
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const me = useEditorChrome((s) => s.accountUserId ?? null);
  // Everyone in the Team where this Editor may pick it, else The Whole Organisation, else Chosen People with them
  // ticked: who the course would be for anyway (courses.md "Making a course").
  const [audience, setAudience] = useState<CourseAudience>(
    canPick(choices, 'everyone')
      ? 'everyone'
      : canPick(choices, 'organisation')
        ? 'organisation'
        : 'people',
  );
  const [chosen, setChosen] = useState<string[]>(() => (audience === 'people' && me ? [me] : []));
  const needsPeople = audience === 'people' && chosen.length === 0;
  const note = audienceNote(choices);
  const noteId = useId();
  const [due, setDue] = useState<string | undefined>();
  const [passMark, setPassMark] = useState<number>(80);
  const name = title.trim();
  // Two steps: the basics, then its pages, at least one, in the order picked.
  const [step, setStep] = useState<0 | 1>(0);
  // Whether Basics has scrolled under the steps (Pages scrolls inside its own lists).
  const [scrolled, setScrolled] = useState(false);
  const stuck = scrolled && step === 0;
  const [pages, setPages] = useState<string[]>([]);

  const next = () => {
    if (!name || needsPeople) return;
    // Basics comes back unscrolled.
    setScrolled(false);
    setStep(1);
  };
  const submit = () => {
    if (!name || busy || pages.length === 0) return;
    onCreate({
      pages,
      title: name,
      description: description.trim() || undefined,
      audience,
      ...(audience === 'people' ? { people: chosen } : {}),
      // The end of the chosen day where the person is, so "due Friday" means all of Friday.
      dueAt: due ? new Date(`${due}T23:59:59`).getTime() : undefined,
      passMark,
    });
  };

  return (
    <Dialog open onClose={onClose} titleId={titleId} size="lg" phoneSheet>
      <HeroDialogHeader
        art={newCourseHeroArt}
        titleId={titleId}
        title="New Course"
        subtitle={
          step === 0
            ? 'Name it and set the basics, then pick its pages.'
            : 'Pick the pages it reads, in order. Questions come next, in Build.'
        }
        help={<HelpArticleLink article="buildingACourse" variant="header" />}
        onClose={onClose}
      />
      {/* The steps stay put while Basics scrolls under them: once it has, a hairline sets them off from what passes
          beneath, as the editor's other sticky headers do. */}
      <div
        data-steps-edge={stuck ? 'stuck' : undefined}
        className={`border-b px-6 pt-4 pb-3 motion-safe:transition-colors motion-safe:duration-micro ${
          stuck ? 'border-slate-200 dark:border-slate-700/80' : 'border-transparent'
        }`}
      >
        <WizardSteps steps={STEPS} at={step} />
      </div>
      {step === 1 ? (
        <CoursePagesStep picked={pages} onChange={setPages} />
      ) : (
        <form
          onScroll={(e) => setScrolled(e.currentTarget.scrollTop > 0)}
          className="flex h-[31rem] max-h-[calc(100dvh-15rem)] min-h-0 flex-col gap-5 overflow-y-auto px-6 pt-2 pb-5"
          onSubmit={(e) => {
            e.preventDefault();
            next();
          }}
        >
          <label className="flex flex-col gap-1.5">
            <span className="text-[13px] font-medium text-slate-800 dark:text-slate-200">Name</span>
            <TextInput
              autoFocus
              value={title}
              maxLength={120}
              placeholder="Team Policies Check"
              onChange={(e) => setTitle(e.target.value)}
            />
          </label>
          <label className="flex flex-col gap-1.5">
            <span className="text-[13px] font-medium text-slate-800 dark:text-slate-200">
              Description{' '}
              <span className="font-normal text-slate-500 dark:text-slate-400">(optional)</span>
            </span>
            <TextArea
              rows={2}
              value={description}
              maxLength={500}
              placeholder="What learners will know by the end."
              onChange={(e) => setDescription(e.target.value)}
            />
          </label>
          <fieldset className="flex flex-col gap-2">
            <legend className="mb-1.5 text-[13px] font-medium text-slate-800 dark:text-slate-200">
              Who It’s For
            </legend>
            <div
              role="radiogroup"
              aria-label="Who It’s For"
              aria-describedby={note ? noteId : undefined}
              className="grid gap-2 sm:grid-cols-3"
            >
              {AUDIENCES.map(({ value, label }) => {
                const on = audience === value;
                // Greyed, not hidden, so the choice is known; the line under the two says why.
                const open = value === 'people' || canPick(choices, value);
                return (
                  <button
                    key={value}
                    type="button"
                    role="radio"
                    aria-checked={on}
                    aria-disabled={!open || undefined}
                    onClick={() => (open ? setAudience(value) : undefined)}
                    className={`flex rounded-xl border px-3.5 py-3 text-left motion-safe:transition-colors motion-safe:duration-micro focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600 ${
                      !open
                        ? 'cursor-not-allowed border-dashed border-slate-200 opacity-55 dark:border-slate-700'
                        : on
                          ? 'border-brand-500 bg-brand-50/70 dark:border-brand-400 dark:bg-brand-500/10'
                          : 'border-slate-200 hover:border-slate-300 hover:bg-slate-50 dark:border-slate-700 dark:hover:border-slate-600 dark:hover:bg-slate-800/60'
                    }`}
                  >
                    {/* Three to a row from a tablet up, so a longer name takes two lines: the mark stays on the first. */}
                    <span className="flex items-start gap-2 text-[13.5px] leading-snug font-semibold text-slate-900 dark:text-slate-50">
                      <span
                        aria-hidden
                        className={`mt-px grid size-4 shrink-0 place-items-center rounded-full border ${
                          on
                            ? 'border-brand-600 dark:border-brand-400'
                            : 'border-slate-300 dark:border-slate-600'
                        }`}
                      >
                        {on ? (
                          <span className="size-2 rounded-full bg-brand-600 dark:bg-brand-400" />
                        ) : null}
                      </span>
                      {label}
                    </span>
                  </button>
                );
              })}
            </div>
            {note ? (
              <p
                id={noteId}
                className="text-[12.5px] leading-snug text-slate-500 dark:text-slate-400"
              >
                {note}
              </p>
            ) : null}
            {audience === 'people' ? (
              <div className="mt-1">
                <CoursePeoplePicker chosen={chosen} onChange={setChosen} />
              </div>
            ) : null}
          </fieldset>
          <div className="grid gap-5 sm:grid-cols-[minmax(0,1fr)_auto]">
            {/* Its label names the box alone, so the box's Clear is never read as part of its name. */}
            <div className="flex flex-col gap-1.5">
              <label
                htmlFor={dueId}
                className="text-[13px] font-medium text-slate-800 dark:text-slate-200"
              >
                Due{' '}
                <span className="font-normal text-slate-500 dark:text-slate-400">(optional)</span>
              </label>
              <DateInput
                id={dueId}
                clearLabel="Clear Due"
                value={due}
                onCommit={setDue}
                hintId={hintId}
              />
              <span id={hintId} className="text-[12px] text-slate-500 dark:text-slate-400">
                Learners see it, and late ones are flagged.
              </span>
            </div>
            <div className="flex flex-col gap-1.5">
              <span className="text-[13px] font-medium text-slate-800 dark:text-slate-200">
                Pass Mark
              </span>
              <SegmentedToggle<string>
                label="Pass Mark"
                value={String(passMark)}
                onChange={(v) => setPassMark(Number(v))}
                options={PASS_MARKS.map((m) => ({
                  value: String(m),
                  label: `${m}%`,
                  description: `Learners pass with ${m}% of questions right.`,
                }))}
              />
              <span className="text-[12px] text-slate-500 dark:text-slate-400">
                Unlimited tries; their latest answer counts.
              </span>
            </div>
          </div>
          {/* Enter in Name goes on to Pages; the footer's Next does the same. */}
          <button type="submit" hidden aria-hidden tabIndex={-1} />
        </form>
      )}
      <DialogFooter>
        {step === 0 ? (
          <>
            <Button variant="secondary" onClick={onClose}>
              Cancel
            </Button>
            <Button variant="primary" disabled={!name || needsPeople} onClick={next}>
              Next: Pages
            </Button>
          </>
        ) : (
          <>
            <Button variant="secondary" onClick={() => setStep(0)}>
              Back
            </Button>
            <Button variant="primary" disabled={pages.length === 0} busy={busy} onClick={submit}>
              {pages.length > 1 ? `Create Course With ${pages.length} Pages` : 'Create Course'}
            </Button>
          </>
        )}
      </DialogFooter>
    </Dialog>
  );
}
