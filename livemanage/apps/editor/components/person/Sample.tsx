'use client';

// What a view looks like with someone in it, until there is something real (livemanage/docs/specs/007-editor/screens.md
// "Before there is anything"). The view's own parts draw an example person, so the example is never a picture to keep up.
import { Pill, Quiet } from './bits';
import { PersonProvider, useCan, usePersonPage, type PersonPage } from './context';
import { samplePerson } from '@/lib/person/sample';
import type { ReactNode } from 'react';

const NOTHING = () => {};

/** Only for whoever can add the real thing: a reader could take an example for the truth. */
export function useSampled(empty: boolean): boolean {
  const can = useCan();
  return empty && can('edit');
}

/** `today` is the day the example is read on, the real one unless a view needs a fuller year. */
export function Sample({
  until,
  today,
  children,
}: {
  until: string;
  today?: string;
  children: ReactNode;
}) {
  const page = usePersonPage();
  const day = today ?? page.today;
  const value: PersonPage = {
    ...page,
    person: samplePerson(day),
    today: day,
    reviewId: null,
    over: null,
    members: [],
    setView: NOTHING,
    openReview: NOTHING,
    open: NOTHING,
    act: () => Promise.resolve({ ok: false, status: 0, body: {} }),
    change: () => Promise.resolve(null),
  };
  return (
    <section
      aria-label="Example"
      className="relative flex flex-col gap-4 overflow-hidden rounded-[22px] border-2 border-dashed border-edge p-4 max-sm:p-3"
    >
      <div aria-hidden className="absolute inset-0 z-10 bg-slate-500/15 dark:bg-slate-950/40" />
      <div className="relative z-20 flex flex-wrap items-center gap-x-3 gap-y-1.5">
        <Pill tint="own">Example of how your data will look</Pill>
        {until ? <Quiet>{until}</Quiet> : null}
      </div>
      <div inert aria-hidden className="flex min-w-0 flex-col gap-5 select-none">
        <PersonProvider value={value}>{children}</PersonProvider>
      </div>
    </section>
  );
}
