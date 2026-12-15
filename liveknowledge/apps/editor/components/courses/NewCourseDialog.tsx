'use client';

// New Course (courses.md "Making a course"): name it and set the basics before it opens in Build. Who it's for, when
// it's due and the pass mark can all change later in Learners and Settings; choosing people one by one happens there,
// once there are pages to take.
import { useId, useState } from 'react';
import type { CourseAudience } from '@liveknowledge/api-schema';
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
import { courseQuestionHeroArt } from './AddQuestionHeroArt';

export type NewCourse = {
  title: string;
  description?: string;
  audience: Exclude<CourseAudience, 'people'>;
  dueAt?: number;
  passMark: number;
};

const PASS_MARKS = [60, 70, 80, 90, 100] as const;

const AUDIENCES: { value: NewCourse['audience']; label: string; line: string }[] = [
  {
    value: 'everyone',
    label: 'Everyone in the Team',
    line: 'Each person who can open this knowledgebase. Choose people one by one later, in Learners.',
  },
  {
    value: 'organisation',
    label: 'The Whole Organisation',
    line: 'Every team in your organisation, from their Inbox. Progress shows by team.',
  },
];

export function NewCourseDialog({
  busy,
  onCreate,
  onClose,
}: {
  busy: boolean;
  onCreate: (course: NewCourse) => void;
  onClose: () => void;
}) {
  const titleId = useId();
  const hintId = useId();
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [audience, setAudience] = useState<NewCourse['audience']>('everyone');
  const [due, setDue] = useState<string | undefined>();
  const [passMark, setPassMark] = useState<number>(80);
  const name = title.trim();

  const submit = () => {
    if (!name || busy) return;
    onCreate({
      title: name,
      description: description.trim() || undefined,
      audience,
      // The end of the chosen day where the person is, so "due Friday" means all of Friday.
      dueAt: due ? new Date(`${due}T23:59:59`).getTime() : undefined,
      passMark,
    });
  };

  return (
    <Dialog open onClose={onClose} titleId={titleId} size="lg" phoneSheet>
      <HeroDialogHeader
        art={courseQuestionHeroArt}
        titleId={titleId}
        title="New Course"
        subtitle="Name it and set the basics. Pages and questions come next."
        onClose={onClose}
      />
      <form
        className="flex min-h-0 flex-col gap-5 overflow-y-auto px-6 py-5"
        onSubmit={(e) => {
          e.preventDefault();
          submit();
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
          <div role="radiogroup" aria-label="Who It’s For" className="grid gap-2 sm:grid-cols-2">
            {AUDIENCES.map(({ value, label, line }) => {
              const on = audience === value;
              return (
                <button
                  key={value}
                  type="button"
                  role="radio"
                  aria-checked={on}
                  onClick={() => setAudience(value)}
                  className={`flex flex-col gap-1 rounded-xl border px-4 py-3 text-left motion-safe:transition-colors motion-safe:duration-micro focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600 ${
                    on
                      ? 'border-brand-500 bg-brand-50/70 dark:border-brand-400 dark:bg-brand-500/10'
                      : 'border-slate-200 hover:border-slate-300 hover:bg-slate-50 dark:border-slate-700 dark:hover:border-slate-600 dark:hover:bg-slate-800/60'
                  }`}
                >
                  <span className="flex items-center gap-2 text-[14px] font-semibold text-slate-900 dark:text-slate-50">
                    <span
                      aria-hidden
                      className={`grid size-4 shrink-0 place-items-center rounded-full border ${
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
                  <span className="pl-6 text-[12.5px] leading-snug text-slate-600 dark:text-slate-300">
                    {line}
                  </span>
                </button>
              );
            })}
          </div>
        </fieldset>
        <div className="grid gap-5 sm:grid-cols-[minmax(0,1fr)_auto]">
          <label className="flex flex-col gap-1.5">
            <span className="text-[13px] font-medium text-slate-800 dark:text-slate-200">
              Due <span className="font-normal text-slate-500 dark:text-slate-400">(optional)</span>
            </span>
            <DateInput value={due} onCommit={setDue} hintId={hintId} />
            <span id={hintId} className="text-[12px] text-slate-500 dark:text-slate-400">
              Learners see it, and late ones are flagged.
            </span>
          </label>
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
        {/* Enter in Name submits; the footer's button does the same. */}
        <button type="submit" hidden aria-hidden tabIndex={-1} />
      </form>
      <DialogFooter>
        <Button variant="secondary" onClick={onClose}>
          Cancel
        </Button>
        <Button variant="primary" disabled={!name} busy={busy} onClick={submit}>
          Create Course
        </Button>
      </DialogFooter>
    </Dialog>
  );
}
