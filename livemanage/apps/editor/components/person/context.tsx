'use client';

// What every part of a person's page is given: the file, what the reader may do, and how to change it.
import type { PersonDTO } from '@livemanage/api-schema';
import { can, type Doing, type PersonRecord, type RecordKind } from '@livemanage/people';
import { createContext, use, type ReactNode } from 'react';
import type { TeamMember } from '@/lib/api/team-people';
import type { Answered, AskAs } from '@/lib/person/client';
import type { Act } from '@/lib/person/usePerson';

/** The tabs, in the groups the bar parts: what has happened, what they are working on, and their files. */
export const VIEW_GROUPS = [
  ['timeline', 'year'],
  ['actions', 'journeys', 'performance'],
  ['files'],
] as const;
export const VIEWS = VIEW_GROUPS.flat();
export type View = (typeof VIEWS)[number];

/** What is open over the page. An `id` of null is a new one. */
export type Over =
  | { kind: 'catchup' | 'action'; id: string | null }
  | {
      kind: 'record';
      record: Exclude<RecordKind, 'catchup' | 'journey' | 'action'>;
      id: string | null;
    }
  | { kind: 'details'; plan?: boolean; tab?: 'actions' }
  | { kind: 'delete-record' | 'delete-review' | 'summary'; id: string }
  /** Shows it on the Journeys tab. */
  | { kind: 'journey' | 'edit-journey'; id: string }
  | { kind: 'start-journey'; template?: string }
  | { kind: 'step-action'; id: string; step: string }
  | { kind: 'review' }
  | {
      kind:
        | 'style'
        | 'share'
        | 'connect'
        | 'create-file'
        | 'reminder'
        | 'history'
        | 'automations'
        | 'export'
        | 'take-offline'
        | 'trash';
    };

/** What opens one record. */
export const recordOver = (id: string, record: Pick<PersonRecord, 'kind'>): Over =>
  record.kind === 'catchup' || record.kind === 'journey' || record.kind === 'action'
    ? { kind: record.kind, id }
    : { kind: 'record', record: record.kind, id };

export type Held = { mayLeave: () => Promise<boolean>; unsaved: boolean };

export type PersonPage = {
  person: PersonDTO;
  as: AskAs;
  /** Kept in this browser alone. */
  offline: boolean;
  /** Not made yet: New Person draws them behind its form, so nothing is asked of the server about them. */
  draft?: boolean;
  today: string;
  view: View;
  setView: (view: View) => void;
  /** The review open on the Performance view. */
  reviewId: string | null;
  openReview: (id: string | null) => void;
  /** The journey a link or a press asked for. */
  journeyId?: string | null;
  over: Over | null;
  open: (over: Over | null) => void;
  /** Everyone an action could be assigned to, when the person is in a team. */
  members: readonly TeamMember[];
  /** Whether `members` has been read, or never will be. */
  membersRead?: boolean;
  /** Something written on the page itself, which the page asks before it turns to another view. */
  holdPage?: (held: Held | null) => void;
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
