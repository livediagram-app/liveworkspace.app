'use client';

// What a journey is made of, to change: its name, start day, phases and steps. The same before it is started and after.
import {
  RECORD_LIMITS,
  stepsOf,
  type Journey,
  type JourneyPhase,
  type JourneyStep,
} from '@livemanage/people';
import { DateInput, GlyphDisc, isComposingKey } from '@liveworkspace/ui';
import { Dialog } from '@liveworkspace/workbench/components/dialogs/Dialog';
import { useId, useState } from 'react';
import { GlyphButton, IconBox, LINE_FIELD, Press } from './bits';
import { CoursePicker } from './CoursePicker';
import { Field, FormHead } from './Form';
import { journeyHeroArt } from './hero-art';
import * as Icon from './icons';
import { journeyLook } from './JourneyChoice';

export const blankStep = (title = '', text = ''): JourneyStep => ({
  id: crypto.randomUUID(),
  title,
  text,
  doneOn: null,
  action: null,
});

/** A courses list over the editor, closed by picking one. */
function AddCourse({
  onPick,
  onClose,
}: {
  onPick: (step: JourneyStep) => void;
  onClose: () => void;
}) {
  const titleId = useId();
  return (
    <Dialog open onClose={onClose} titleId={titleId} size="md" phoneSheet="tall">
      <FormHead
        titleId={titleId}
        title="Add a Course"
        art={journeyHeroArt}
        help="journeys"
        subtitle="From the knowledgebases in this person’s space."
        onClose={onClose}
      />
      <div className="min-h-60 flex-1 overflow-y-auto p-6 max-sm:p-4">
        <CoursePicker
          onPick={(course) =>
            onPick({
              ...blankStep(course.title, `In ${course.item.title || 'a knowledgebase'}.`),
              course: { itemId: course.item.id, courseId: course.course },
            })
          }
        />
      </div>
    </Dialog>
  );
}

export const NO_NAME = 'Name this journey.';

export function JourneyFields({
  journey,
  wrong,
  onChange,
}: {
  journey: Journey;
  /** What is wrong with its name. */
  wrong: string | undefined;
  onChange: (next: (now: Journey) => Journey) => void;
}) {
  const [added, setAdded] = useState<string | null>(null);
  const [course, setCourse] = useState<string | null>(null);
  const { icon: Mark, tint } = journeyLook(journey.title);
  const phases = (next: (now: readonly JourneyPhase[]) => JourneyPhase[]) =>
    onChange((now) => ({ ...now, phases: next(now.phases) }));
  const phase = (of: string, next: (now: JourneyPhase) => JourneyPhase) =>
    phases((now) => now.map((p) => (p.id === of ? next(p) : p)));
  const addStep = (to: string, step = blankStep()) => {
    setAdded(step.id);
    phase(to, (p) => ({ ...p, steps: [...p.steps, step] }));
  };
  const addPhase = () => {
    const made = { id: crypto.randomUUID(), title: '', steps: [blankStep()] };
    setAdded(made.id);
    phases((now) => [...now, made]);
  };
  const full = stepsOf(journey).length >= RECORD_LIMITS.steps;
  return (
    <>
      <div className="flex items-start gap-4">
        <span className="max-sm:hidden">
          <IconBox tint={tint} size={72}>
            <Mark size={32} />
          </IconBox>
        </span>
        <div className="grid min-w-0 flex-1 gap-4 sm:grid-cols-[minmax(0,1fr)_200px]">
          <Field label="Name" wrong={wrong}>
            {(field, told) => (
              <input
                id={field}
                {...told}
                value={journey.title}
                maxLength={200}
                onChange={(e) => onChange((now) => ({ ...now, title: e.target.value }))}
                className={LINE_FIELD}
              />
            )}
          </Field>
          <Field label="Starts">
            {(field) => (
              <DateInput
                id={field}
                unstyled
                clearable={false}
                value={journey.date}
                onCommit={(date) => {
                  if (date) onChange((now) => ({ ...now, date }));
                }}
                className={LINE_FIELD}
              />
            )}
          </Field>
        </div>
      </div>
      <div className="flex flex-col gap-4">
        {journey.phases.map((p, i) => (
          <fieldset
            key={p.id}
            className="flex min-w-0 flex-col gap-3 rounded-2xl border border-edge bg-inner p-4"
          >
            <legend className="sr-only">{`Phase ${i + 1}`}</legend>
            <div className="flex items-center gap-2.5">
              <GlyphDisc
                size={32}
                aria-hidden
                className="bg-own-tint text-sm font-bold text-own-ink"
              >
                {i + 1}
              </GlyphDisc>
              <input
                aria-label={`Name of phase ${i + 1}`}
                placeholder={`Phase ${i + 1}`}
                value={p.title}
                maxLength={200}
                autoFocus={added === p.id}
                onChange={(e) => phase(p.id, (now) => ({ ...now, title: e.target.value }))}
                className={`${LINE_FIELD} font-semibold`}
              />
              <GlyphButton
                label={`Remove ${p.title || `Phase ${i + 1}`} and its steps`}
                onClick={() => phases((now) => now.filter((other) => other.id !== p.id))}
              >
                <Icon.Trash />
              </GlyphButton>
            </div>
            <ul className="flex flex-col gap-2 empty:hidden">
              {p.steps.map((step) => {
                const set = (next: Partial<JourneyStep>) =>
                  phase(p.id, (now) => ({
                    ...now,
                    steps: now.steps.map((s) => (s.id === step.id ? { ...s, ...next } : s)),
                  }));
                return (
                  <li
                    key={step.id}
                    className="flex items-start gap-1 rounded-xl border border-edge bg-card p-1.5 has-[input:focus]:outline-2 has-[input:focus]:outline-own-ink"
                  >
                    <div className="flex min-w-0 flex-1 flex-col">
                      <input
                        aria-label="Step"
                        placeholder="What to do"
                        value={step.title}
                        maxLength={200}
                        autoFocus={added === step.id}
                        onChange={(e) => set({ title: e.target.value })}
                        onKeyDown={(e) => {
                          if (e.key !== 'Enter' || isComposingKey(e.nativeEvent)) return;
                          e.preventDefault();
                          if (!full) addStep(p.id);
                        }}
                        className={`${LINE_FIELD} !h-9 !border-transparent !text-sm font-semibold !outline-none`}
                      />
                      <input
                        aria-label={`More about ${step.title || 'this step'}`}
                        placeholder="More about it, if it helps"
                        value={step.text}
                        maxLength={2_000}
                        onChange={(e) => set({ text: e.target.value })}
                        className={`${LINE_FIELD} !h-8 !border-transparent !text-[13px] !outline-none`}
                      />
                    </div>
                    <GlyphButton
                      label={`Remove ${step.title || 'this step'}`}
                      onClick={() =>
                        phase(p.id, (now) => ({
                          ...now,
                          steps: now.steps.filter((s) => s.id !== step.id),
                        }))
                      }
                    >
                      <Icon.Close size={16} />
                    </GlyphButton>
                  </li>
                );
              })}
            </ul>
            <div className="flex flex-wrap gap-x-5">
              <Press look="text" disabled={full} onClick={() => addStep(p.id)}>
                <Icon.Plus />
                Add Step
              </Press>
              <Press look="text" disabled={full} onClick={() => setCourse(p.id)}>
                <Icon.Course />
                Add Course
              </Press>
            </div>
          </fieldset>
        ))}
        <Press
          look="plain"
          className="!min-h-14 w-full border-dashed !font-semibold"
          disabled={full || journey.phases.length >= RECORD_LIMITS.phases}
          onClick={addPhase}
        >
          <Icon.Plus />
          Add Phase
        </Press>
      </div>
      {course ? (
        <AddCourse
          onPick={(step) => {
            addStep(course, step);
            setCourse(null);
          }}
          onClose={() => setCourse(null)}
        />
      ) : null}
    </>
  );
}
