'use client';

// What every part of a person's page is given: the file, what the reader may do, and how to change it.
import type { PersonDTO } from '@livepeople/api-schema';
import { can, type Doing, type RecordKind } from '@livepeople/people';
import { createContext, use, type ReactNode } from 'react';
import type { TeamMember } from '@/lib/api/team-people';
import type { Answered, AskAs } from '@/lib/person/client';
import type { Act } from '@/lib/person/usePerson';

export const VIEWS = ['timeline', 'year', 'dashboard', 'performance'] as const;
export type View = (typeof VIEWS)[number];

/** What is open over the page. An `id` of null is a new one. */
export type Over =
  | { kind: 'catchup'; id: string | null }
  | { kind: 'record'; record: Exclude<RecordKind, 'catchup'>; id: string | null }
  | { kind: 'details'; plan?: boolean }
  | { kind: 'delete-record' | 'delete-review' | 'summary'; id: string }
  | { kind: 'review' }
  | {
      kind:
        | 'style'
        | 'share'
        | 'connect'
        | 'create-file'
        | 'actions'
        | 'reminder'
        | 'history'
        | 'automations'
        | 'export'
        | 'take-offline'
        | 'trash';
    };

export type PersonPage = {
  person: PersonDTO;
  as: AskAs;
  /** Kept in this browser alone. */
  offline: boolean;
  today: string;
  view: View;
  setView: (view: View) => void;
  /** The review open on the Performance view. */
  reviewId: string | null;
  openReview: (id: string | null) => void;
  over: Over | null;
  open: (over: Over | null) => void;
  /** Everyone an action could be assigned to, when the person is in a team. */
  members: readonly TeamMember[];
  act: Act;
  /** The same, saying what went wrong in a toast. Answers what was sent back, or null. */
  change: <T = unknown>(
    ...ask: Parameters<Act>
  ) => Promise<Extract<Answered<T>, { ok: true }> | null>;
};

const PersonContext = createContext<PersonPage | null>(null);

export const PersonProvider = ({ value, children }: { value: PersonPage; children: ReactNode }) => (
  <PersonContext value={value}>{children}</PersonContext>
);

export function usePersonPage(): PersonPage {
  const page = use(PersonContext);
  if (!page) throw new Error('usePersonPage outside a person’s page');
  return page;
}

/** Whether the reader may do something here: the check the server makes too. */
export function useCan(): (doing: Doing, about?: { mine: boolean }) => boolean {
  const { person } = usePersonPage();
  return (doing, about) => can(person.level, doing, about);
}

/** "Priya", for sentences about them. */
export const firstName = (name: string) => name.trim().split(/\s+/)[0] ?? name;
