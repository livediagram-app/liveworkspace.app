'use client';

// The open courses of the space this person is in, to start a journey with or add as a step.
import type { SpaceCourse } from '@liveworkspace/index-client';
import { siteOfApp, siteUrlHere } from '@liveworkspace/sites';
import { Spinner } from '@liveworkspace/ui';
import { useState } from 'react';
import { useSpaceCourses } from '@/lib/person/useSpaceCourses';
import { plural } from '@/lib/person/dates';
import { IconBox, Press, Quiet } from './bits';
import { usePersonPage } from './context';
import * as Icon from './icons';
import { Sample } from './Sample';
import { SyncFirst } from './SyncFirst';

const EXAMPLES = [
  { title: 'Giving Good Feedback', from: 'Team Handbook', pages: 6 },
  { title: 'How We Run Incidents', from: 'Engineering', pages: 9 },
  { title: 'Your First Month as a Manager', from: 'People and Hiring', pages: 12 },
];

const POINTS = [
  {
    icon: Icon.Course,
    text: 'Pick any open course from the knowledgebases in this person’s space.',
  },
  { icon: Icon.Link, text: 'It becomes a step, with a link that opens the course.' },
  {
    icon: Icon.Plus,
    text: 'Put your own steps around it, such as talking about what they learned.',
  },
];

const WHY = {
  sync: 'Courses come from your account, and this person is only in this browser for now.',
  theirs: 'Only whoever keeps this person can add a course from their space.',
  team: 'This team’s knowledgebases have no open courses yet. Open one in liveknowledge and it shows here.',
  own: 'Your knowledgebases have no open courses yet. Open one in liveknowledge and it shows here.',
} as const;

/** What a course does for a journey and the way to have one, beside an example. */
function NoCourses({ why }: { why: keyof typeof WHY }) {
  const { as } = usePersonPage();
  const [gate, setGate] = useState(false);
  return (
    <div className="@container">
      <div className="grid items-start gap-7 @min-[640px]:grid-cols-2">
        <section className="flex flex-col gap-5">
          <div className="flex flex-col gap-2">
            <h3 className="text-xl leading-snug font-bold tracking-tight text-ink">
              Learning, as Part of the Plan
            </h3>
            <Quiet>{WHY[why]}</Quiet>
          </div>
          <ul className="flex flex-col gap-3.5">
            {POINTS.map(({ icon: Mark, text }) => (
              <li key={text} className="flex items-center gap-3 text-sm leading-snug text-ink">
                <IconBox tint="own" size={36}>
                  <Mark size={18} />
                </IconBox>
                {text}
              </li>
            ))}
          </ul>
          {why === 'sync' ? (
            <Press look="own" className="self-start" onClick={() => setGate(true)}>
              {as.who.id ? 'Sync This Person' : 'Sign In to Use Courses'}
            </Press>
          ) : why === 'theirs' ? null : (
            <a
              href={siteUrlHere(siteOfApp('liveknowledge'))}
              className="inline-flex min-h-[46px] items-center gap-2 self-start rounded-xl bg-own-fill px-[18px] text-[15px] font-semibold text-own-on hover:brightness-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-own-ink"
            >
              Open liveknowledge
              <Icon.Arrow />
            </a>
          )}
        </section>
        <Sample until="">
          <ul className="flex flex-col gap-3">
            {EXAMPLES.map(({ title, from, pages }) => (
              <li
                key={title}
                className="flex items-start gap-3 rounded-[14px] border border-edge bg-card p-3.5"
              >
                <IconBox tint="blue" size={38}>
                  <Icon.Course />
                </IconBox>
                <span className="min-w-0">
                  <span className="block text-[15px] font-semibold text-ink">{title}</span>
                  <span className="block text-[13px] text-muted">{`${from}, ${plural(pages, 'page')}`}</span>
                </span>
              </li>
            ))}
          </ul>
        </Sample>
      </div>
      {gate ? <SyncFirst tool="Courses" onClose={() => setGate(false)} /> : null}
    </div>
  );
}

export function CoursePicker({ onPick }: { onPick: (course: SpaceCourse) => void }) {
  const { person, as, offline } = usePersonPage();
  // Someone else's own space isn't the reader's to list.
  const space =
    offline || !as.who.id ? null : (person.teamId ?? (person.level === 'owner' ? 'own' : null));
  const { courses, retry } = useSpaceCourses(space);
  if (!space) return <NoCourses why={offline || !as.who.id ? 'sync' : 'theirs'} />;
  if (courses === null)
    return (
      <div className="flex h-40 items-center justify-center">
        <Spinner />
      </div>
    );
  if (courses === 'failed')
    return (
      <div className="flex flex-col items-center gap-3 py-8">
        <Quiet>The courses didn’t load.</Quiet>
        <Press look="plain" onClick={retry}>
          Try Again
        </Press>
      </div>
    );
  if (courses.length === 0) return <NoCourses why={person.teamId ? 'team' : 'own'} />;
  return (
    <div className="@container">
      <ul className="grid gap-3 @min-[560px]:grid-cols-2">
        {courses.map((course) => (
          <li key={`${course.item.id} ${course.course}`}>
            <button
              type="button"
              onClick={() => onPick(course)}
              className="flex h-full w-full cursor-pointer items-start gap-3 rounded-[14px] border border-edge bg-card p-3.5 text-left transition-colors hover:border-own-edge hover:bg-inner focus-visible:outline-2 focus-visible:outline-own-ink"
            >
              <IconBox tint="blue" size={38}>
                <Icon.Course />
              </IconBox>
              <span className="min-w-0 flex-1">
                <span className="block text-[15px] font-semibold wrap-anywhere text-ink">
                  {course.title}
                </span>
                {course.description ? (
                  <span className="line-clamp-2 text-sm text-body">{course.description}</span>
                ) : null}
                <span className="block text-[13px] text-muted">{`${course.item.title || 'Untitled'}, ${plural(course.steps, 'page')}`}</span>
              </span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
