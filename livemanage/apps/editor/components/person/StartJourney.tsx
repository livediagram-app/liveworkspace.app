'use client';

// Starting a journey (livemanage/docs/specs/006-person/journeys.md): a ready-made one, a course, or a plan AI writes. Whichever it
// is, its phases and steps are shown before anything is kept.
import type { RecordDTO } from '@livemanage/api-schema';
import { tidyJourney, type Journey, type JourneyDraft, type JourneyStep } from '@livemanage/people';
import {
  JOURNEY_TEMPLATES,
  journeyTemplateOf,
  startedJourney,
  suggestedJourneys,
  type JourneyTemplate,
} from '@livemanage/templates';
import { useAiEnabled } from '@liveworkspace/settings-ui/ai-enabled';
import type { SpaceCourse } from '@liveworkspace/index-client';
import { Dialog } from '@liveworkspace/workbench/components/dialogs/Dialog';
import { DialogTabs } from '@liveworkspace/workbench/components/dialogs/DialogTabs';
import { useId, useState, type ReactNode } from 'react';
import { track } from '@/lib/telemetry';
import { AiDraft } from './AiDraft';
import { IconBox, NOTE_FIELD, Press, Quiet } from './bits';
import { firstName, usePersonPage } from './context';
import { CoursePicker } from './CoursePicker';
import { useProblems } from './field-errors';
import { Choice, DialogFoot, Field, FormHead, InForm } from './Form';
import { JourneyChoice, JourneyRow } from './JourneyChoice';
import { JourneyFields, NO_NAME } from './JourneyFields';
import { journeyHeroArt } from './hero-art';
import * as Icon from './icons';

type Plan = JourneyDraft & { course?: JourneyStep['course'] };
const WAYS = ['ready', 'courses', 'describe'] as const;
type Way = (typeof WAYS)[number];
const WAY_WORDS: Readonly<Record<Way, string>> = {
  ready: 'Ready-Made',
  courses: 'Courses',
  describe: 'Plan With AI',
};

const WAY_ICONS: Readonly<Record<Way, ReactNode>> = {
  ready: <Icon.Journey size={18} />,
  courses: <Icon.Course size={18} />,
  describe: <Icon.Ai size={18} />,
};

const planOf = ({ title, phases }: JourneyTemplate): Plan => ({
  title,
  phases: phases.map((p) => ({ title: p.title, steps: p.steps.map((s) => ({ ...s })) })),
});

const courseLine = ({ item }: SpaceCourse) => `In ${item.title || 'a knowledgebase'}.`;

const planOfCourse = (course: SpaceCourse): Plan => ({
  title: course.title,
  course: { itemId: course.item.id, courseId: course.course },
  phases: [
    { title: 'Take the Course', steps: [{ title: course.title, text: courseLine(course) }] },
    {
      title: 'Use It',
      steps: [
        { title: 'Talk about what they learned', text: 'What will they do differently?' },
        { title: 'Use it on a real piece of work', text: 'Soon, while it is fresh.' },
      ],
    },
  ],
});

/** "Suggested for an Accountant", by how the role's first word sounds: letters read one by one, as in HR, by the first. */
export const suggestedFor = (role: string): string =>
  role
    ? `Suggested for ${/^(?!u[xis]|uni)[aeiou]/i.test(role) || /^[FHLMNRSX][A-Z]{1,3}\b/.test(role) ? 'an' : 'a'} ${role}`
    : 'Suggested';

const Choices = ({
  title,
  templates,
  onPick,
}: {
  title: string;
  templates: readonly JourneyTemplate[];
  onPick: (template: JourneyTemplate) => void;
}) => (
  <section className="flex flex-col gap-3">
    <h3 className="text-base font-bold tracking-tight text-ink">{title}</h3>
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {templates.map((template) => (
        <JourneyRow key={template.id} template={template} onPick={() => onPick(template)} />
      ))}
    </div>
  </section>
);

const IDEAS = [
  {
    icon: Icon.Crown,
    tint: 'own',
    title: 'Lead a Team',
    goal: 'Get ready to lead a team. Start with running one meeting and mentoring one person, and end with looking after the whole team for a fortnight.',
  },
  {
    icon: Icon.People,
    tint: 'teal',
    title: 'Settle Into a New Team',
    goal: 'Settle in after moving to us from another team. They know the company but not our work, our tools or the people we depend on.',
  },
  {
    icon: Icon.Megaphone,
    tint: 'blue',
    title: 'Speak With Confidence',
    goal: 'Learn to present with confidence. Start with a small update to our team and work up to a talk for the whole company.',
  },
  {
    icon: Icon.Shuffle,
    tint: 'slate',
    title: 'Take Over From Someone',
    goal: 'Take over the work of someone who is leaving. Cover what only they know, who they work with, and doing each job once while they are still here.',
  },
] as const;

const SPANS = ['1 month', '3 months', '6 months', '1 year'] as const;
type Span = (typeof SPANS)[number];

function Describe({ onPlan }: { onPlan: (plan: Plan) => void }) {
  const { person } = usePersonPage();
  const on = useAiEnabled();
  const [goal, setGoal] = useState('');
  const [span, setSpan] = useState<Span>('3 months');
  const role = person.details.title.trim();
  const problems = useProblems<'goal', HTMLDivElement>({
    goal: !goal.trim() && 'Say what it should do, or pick an idea.',
  });
  if (!on) return <Quiet className="py-10 text-center">AI is turned off in Settings.</Quiet>;
  return (
    <div ref={problems.root} className="grid flex-1 gap-7 md:grid-cols-[minmax(0,1fr)_20rem]">
      <div className="flex min-w-0 flex-col gap-5">
        <Field
          label={`What Should This Journey Do for ${firstName(person.name)}?`}
          wrong={problems.of('goal')}
        >
          {(id, told) => (
            <textarea
              id={id}
              {...told}
              value={goal}
              maxLength={2_000}
              placeholder="Where they are now, where you want them to get to, and anything it has to include."
              onChange={(e) => setGoal(e.target.value)}
              className={`${NOTE_FIELD} !min-h-44`}
            />
          )}
        </Field>
        <div className="flex flex-col gap-2">
          <p className="text-sm font-semibold text-ink">How Long It Should Take</p>
          <Choice
            label="How long it should take"
            options={SPANS.map((value) => ({ value, label: value }))}
            value={span}
            onChange={setSpan}
          />
        </div>
        <InForm value>
          <AiDraft
            kind="journey"
            label="Plan With AI"
            stay
            stop={problems.stop}
            sends={`Sends what you wrote${role ? ` and their job role, ${role},` : ''} to the AI below. Nothing else about them is added.`}
            ask={{ notes: `${goal.trim()}\n\nIt should take ${span}.`, about: role }}
            onDraft={onPlan}
          >
            {() => null}
          </AiDraft>
        </InForm>
      </div>
      <section className="flex min-w-0 flex-col gap-2.5">
        <h3 className="text-sm font-semibold text-ink">Start From an Idea</h3>
        {IDEAS.map(({ icon: Mark, tint, title, goal: words }) => (
          <button
            key={title}
            type="button"
            aria-pressed={goal === words}
            onClick={() => setGoal(words)}
            className={`flex cursor-pointer items-start gap-3 rounded-[14px] border p-3.5 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-own-ink ${goal === words ? 'border-own-ink bg-own-tint' : 'border-edge bg-card hover:border-own-edge hover:bg-inner'}`}
          >
            <IconBox tint={tint} size={38}>
              <Mark size={19} />
            </IconBox>
            <span className="min-w-0">
              <span className="block text-[15px] leading-snug font-semibold text-ink">{title}</span>
              <span className="line-clamp-2 text-[13px] leading-snug text-body">{words}</span>
            </span>
          </button>
        ))}
      </section>
    </div>
  );
}

export function StartJourney({ template, onClose }: { template?: string; onClose: () => void }) {
  const { person, today, change, open } = usePersonPage();
  const titleId = useId();
  const made = (from: Plan): Journey => {
    const journey = startedJourney(from, today, () => crypto.randomUUID());
    const first = journey.phases[0]?.steps[0];
    if (from.course && first) first.course = from.course;
    return journey;
  };
  const [way, setWay] = useState<Way>('ready');
  const [plan, setPlan] = useState<Journey | null>(() => {
    const picked = template ? journeyTemplateOf(template) : null;
    return picked && made(planOf(picked));
  });
  const [busy, setBusy] = useState(false);
  const role = person.details.title.trim();
  const suggested = suggestedJourneys(role, 3);
  const others = JOURNEY_TEMPLATES.filter((t) => !suggested.includes(t));
  // Made for one line of work, so last for anyone in another.
  const forRole = (t: JourneyTemplate) => t.group === 'Starting' && t.families.length > 0;
  const pick = (next: JourneyTemplate) => setPlan(made(planOf(next)));
  const problems = useProblems<'title', HTMLDivElement>({
    title: !plan?.title.trim() && NO_NAME,
  });
  const start = async () => {
    if (!plan || busy || problems.stop()) return;
    setBusy(true);
    const record = tidyJourney({ ...plan, title: plan.title.trim() });
    const saved = await change<RecordDTO>('POST', 'records', { record });
    setBusy(false);
    if (!saved) return;
    track('Record', 'Created', 'Journey');
    onClose();
    open({ kind: 'journey', id: saved.body.id });
  };
  return (
    <Dialog open onClose={onClose} titleId={titleId} size="3xl" phoneSheet="tall">
      <FormHead
        titleId={titleId}
        title="Start a Journey"
        art={journeyHeroArt}
        help="journeys"
        subtitle={
          plan
            ? 'Change anything you like. Nothing is kept until you start it.'
            : `Phases and steps for ${firstName(person.name)}.`
        }
        onClose={onClose}
      />
      {plan ? null : (
        <DialogTabs
          tabs={WAYS}
          labels={WAY_WORDS}
          icons={WAY_ICONS}
          value={way}
          onChange={setWay}
          idPrefix={titleId}
          ariaLabel="How to start"
        />
      )}
      <div
        ref={problems.root}
        {...(plan
          ? {}
          : {
              role: 'tabpanel',
              id: `${titleId}-panel-${way}`,
              'aria-labelledby': `${titleId}-tab-${way}`,
            })}
        className="flex min-h-[26rem] flex-1 flex-col gap-7 overflow-y-auto p-6 max-sm:p-4"
      >
        {plan ? (
          <JourneyFields
            journey={plan}
            wrong={problems.of('title')}
            onChange={(next) => setPlan((now) => now && next(now))}
          />
        ) : way === 'ready' ? (
          <>
            <section className="flex flex-col gap-3">
              <h3 className="text-base font-bold tracking-tight text-ink">{suggestedFor(role)}</h3>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {suggested.map((next) => (
                  <JourneyChoice key={next.id} template={next} onPick={() => pick(next)} />
                ))}
              </div>
            </section>
            {role ? null : (
              <Quiet className="-mt-3">
                Add their job role in Details and this suggests journeys made for it.
              </Quiet>
            )}
            <Choices
              title="More Journeys"
              templates={others.filter((t) => !forRole(t))}
              onPick={pick}
            />
            <Choices title="For Other Roles" templates={others.filter(forRole)} onPick={pick} />
          </>
        ) : way === 'courses' ? (
          <CoursePicker onPick={(course) => setPlan(made(planOfCourse(course)))} />
        ) : (
          <Describe onPlan={(draft) => setPlan(made(draft))} />
        )}
      </div>
      <DialogFoot
        aside={
          plan ? (
            <Press look="plain" disabled={busy} onClick={() => setPlan(null)}>
              Back
            </Press>
          ) : null
        }
      >
        {plan ? (
          <Press
            look="own"
            className="!min-h-11 !text-sm"
            disabled={busy}
            onClick={() => void start()}
          >
            Start Journey
          </Press>
        ) : (
          <Press look="plain" onClick={onClose}>
            Cancel
          </Press>
        )}
      </DialogFoot>
    </Dialog>
  );
}
