// A person on screen for a test: the real file and the server's own rules (@livemanage/person-file), with only the
// network taken away. What a reader may do is therefore what the API would let them do.
import { newDetails, type Level, type PersonFile } from '@livemanage/people';
import { keptPerson, MemoryPerson, personRequest } from '@livemanage/person-file';
import { act, render } from '@testing-library/react';
import { useState, type ReactNode } from 'react';
import { vi } from 'vitest';
import { ToastProvider } from '@/hooks/ui/useToast';
import { PersonProvider, type Over, type PersonPage, type View } from '@/components/person/context';
import type { Answered } from '@/lib/person/client';

export const TODAY = '2026-10-05';
export const ME = { id: 'user_sam', name: 'Sam Okafor' };

type Shown = {
  file?: Partial<PersonFile>;
  level?: Level;
  offline?: boolean;
  /** Put in an account from this browser or a file. */
  synced?: boolean;
  members?: PersonPage['members'];
  over?: Over | null;
  reviewId?: string | null;
};

const NOBODY_YET: PersonFile = {
  name: 'Priya Nair',
  details: newDetails(),
  records: [],
  reviews: [],
  reminders: [],
  files: [],
};

export function onScreen(children: ReactNode, shown: Shown = {}) {
  const { level = 'owner', offline = false, members = [] } = shown;
  const store = new MemoryPerson(
    keptPerson({ id: 'p1', ownerId: ME.id }, { ...NOBODY_YET, ...shown.file }, 1),
  );
  // The server keeps no account beside what came from a file.
  if (shown.synced) for (const row of store.kept.records) row.addedById = '';
  const asked: { method: string; path: string; body: unknown }[] = [];
  const opened: (Over | null)[] = [];
  const views: View[] = [];
  let ids = 0;
  let change: PersonPage['act'] | null = null;
  let refuse: { status: number; body: { error?: string } } | null = null;

  function Page() {
    const [, redraw] = useState(0);
    const [over, setOver] = useState<Over | null>(shown.over ?? null);
    const [view, setView] = useState<View>('timeline');
    const [reviewId, setReviewId] = useState(shown.reviewId ?? null);
    const ask: PersonPage['act'] = async <T,>(method: string, path: string, body?: unknown) => {
      asked.push({ method, path, body });
      if (refuse) return { ok: false, ...refuse };
      const answer = personRequest(
        store,
        { method, path: path ? path.split('/') : [], body },
        { ...ME, agent: null, level },
        {
          now: Date.parse(`${TODAY}T10:00:00Z`),
          limits: { reviews: null, ownScale: true },
          newId: () => `new${++ids}`,
          keeper: null,
        },
      );
      redraw((n) => n + 1);
      return (
        answer.status < 300
          ? { ok: true, body: answer.body }
          : { ok: false, status: answer.status, body: answer.body }
      ) as Answered<T>;
    };
    change = ask;
    const value: PersonPage = {
      person: store.personFor(ME, level),
      as: { who: ME },
      offline,
      today: TODAY,
      view,
      setView: (next) => {
        views.push(next);
        setView(next);
      },
      reviewId,
      openReview: setReviewId,
      over,
      open: (next) => {
        opened.push(next);
        setOver(next);
      },
      members,
      membersRead: true,
      act: ask,
      change: async <T,>(...given: Parameters<PersonPage['act']>) => {
        const answer = await ask<T>(...given);
        return answer.ok ? answer : null;
      },
    };
    return <PersonProvider value={value}>{children}</PersonProvider>;
  }

  render(
    <ToastProvider>
      <Page />
    </ToastProvider>,
  );
  return {
    asked,
    opened,
    views,
    refuseWith: (next: typeof refuse) => void (refuse = next),
    /** A change from another browser, seen here as the page reads the file again. */
    someoneElse: async (...given: Parameters<PersonPage['act']>) => {
      await act(() => change!(...given));
    },
    file: () => store.file(),
  };
}

/** Sets how wide the window is; without it every test is on a phone. */
export function wide(px: number) {
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: px >= Number(/min-width: (\d+)px/.exec(query)?.[1] ?? Infinity),
    media: query,
    addEventListener: () => {},
    removeEventListener: () => {},
  }));
}

/** A phone's window, `px` wide. `wide` alone says nothing of the shared parts' own phone query. */
export function onPhone(px = 390) {
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: query.split(',').some((part) => {
      const min = /min-width: ([\d.]+)px/.exec(part);
      const max = /max-width: ([\d.]+)px/.exec(part);
      return (min || max) && px >= Number(min?.[1] ?? 0) && px <= Number(max?.[1] ?? Infinity);
    }),
    media: query,
    addEventListener: () => {},
    removeEventListener: () => {},
  }));
}

const BY: PersonFile['records'][number]['addedBy'] = { name: ME.name, agent: null };
type Row = PersonFile['records'][number];
const row = (id: string, record: Row['record'], addedBy = BY): Row => ({
  id,
  addedAt: 1,
  addedBy,
  record,
});

/** Two finished catchups, a draft, and one of everything else. */
export const FULL: Partial<PersonFile> = {
  details: { ...newDetails(), title: 'Senior Engineer', team: 'Storefront', rhythm: 'fortnightly' },
  records: [
    row('c1', {
      kind: 'catchup',
      date: '2026-08-20',
      time: '10:00',
      minutes: 30,
      draft: false,
      sentiment: 'rough',
      headline: 'Tired after the launch',
      parts: [{ id: 'a', heading: 'Rest', text: 'Two weeks away', shared: false }],
      themes: ['Rest'],
      actions: [
        {
          id: 'x1',
          text: 'Book the time off',
          due: '2026-09-01',
          doneOn: '2026-08-30',
          assignee: null,
        },
      ],
    }),
    row('c2', {
      kind: 'catchup',
      date: '2026-09-21',
      time: '10:00',
      minutes: 45,
      draft: false,
      sentiment: 'great',
      headline: 'Ready for more',
      parts: [{ id: 'b', heading: 'Next Role', text: 'Wants to lead', shared: true }],
      themes: ['Rest', 'Growth'],
      actions: [
        { id: 'x2', text: 'Find a project', due: '2026-10-01', doneOn: null, assignee: ME.id },
        { id: 'x3', text: 'Write a plan', due: '2026-10-20', doneOn: null, assignee: null },
      ],
    }),
    row('p1', {
      kind: 'performance',
      date: '2026-09-02',
      title: 'Led the migration',
      good: true,
      text: 'No incidents',
      themes: [],
      catchup: null,
    }),
    row(
      'p2',
      {
        kind: 'performance',
        date: '2026-07-10',
        title: 'Missed a handover',
        good: false,
        text: '',
        themes: [],
        catchup: null,
      },
      { name: ME.name, agent: 'Claude' },
    ),
    row('m1', {
      kind: 'meeting',
      date: '2026-09-10',
      title: 'Planning',
      text: 'Went through the quarter',
    }),
    row('n1', { kind: 'comment', date: '2026-09-15', text: 'Asked a sharp question' }),
  ],
  reminders: [{ id: 'r1', text: 'Ask about the course', doneOn: null, after: 'c2' }],
};

/** What a field says is wrong with it, as a screen reader is told: null unless it is marked and described. */
export function wrongOn(field: HTMLElement): string | null {
  const line = field.getAttribute('aria-describedby');
  const marked = field.getAttribute('aria-invalid') === 'true' || field.hasAttribute('data-wrong');
  return (marked && line && document.getElementById(line)?.textContent) || null;
}
